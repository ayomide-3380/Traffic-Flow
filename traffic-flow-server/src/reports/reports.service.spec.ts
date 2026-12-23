import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { IncidentType, ReportStatus, Severity } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { REALTIME_EVENTS } from '../realtime/realtime.types';
import { DEMO_READONLY_MESSAGE } from './report-expiry';
import { ReportsService } from './reports.service';

describe('ReportsService', () => {
  let service: ReportsService;
  let realtimeService: { emit: jest.Mock };
  let prisma: {
    report: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    reportVote: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  const recentDate = new Date();
  const expiredDate = new Date(Date.now() - 48 * 60 * 60 * 1000);

  const baseReportRecord = {
    id: 'rep-1',
    type: IncidentType.Accident,
    title: 'Ring Road, Ibadan',
    location: 'Ring Road, Ibadan',
    desc: 'Two lanes blocked.',
    latitude: 7.3626,
    longitude: 3.8689,
    affectedRoutes: ['Ring Road'],
    severity: Severity.SEVERE,
    status: ReportStatus.Active,
    duration: 'Ongoing',
    delay: '+35 min',
    verified: 1,
    upvotes: 1,
    isDemo: false,
    authorId: 'user-1',
    author: {
      id: 'user-1',
      name: 'Alex Mercer',
      avatar: 'https://i.pravatar.cc/120?img=8',
    },
    _count: {
      comments: 2,
    },
    createdAt: recentDate,
    updatedAt: recentDate,
  };

  const makeReport = (id: string, isDemo: boolean) => ({
    ...baseReportRecord,
    id,
    isDemo,
    title: `${isDemo ? 'Demo' : 'Real'} ${id}`,
    authorId: isDemo ? 'demo-user' : 'user-1',
  });

  beforeEach(async () => {
    prisma = {
      report: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      reportVote: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      $transaction: jest.fn((cb: (tx: typeof prisma) => unknown) => cb(prisma)),
    };
    realtimeService = {
      emit: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportsService,
        { provide: PrismaService, useValue: prisma },
        { provide: RealtimeService, useValue: realtimeService },
      ],
    }).compile();

    service = module.get<ReportsService>(ReportsService);
  });

  it('fills 5 demo reports when there are 0 real reports', async () => {
    const demos = ['d1', 'd2', 'd3', 'd4', 'd5'].map((id) =>
      makeReport(id, true),
    );
    prisma.report.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce(demos);

    const results = await service.findAll({});

    expect(results).toHaveLength(5);
    expect(results.every((r) => r.isDemo)).toBe(true);
    expect(prisma.report.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.objectContaining({ isDemo: true }),
        take: 5,
      }),
    );
  });

  it('appends 2 demo reports after 3 real reports', async () => {
    const reals = ['r1', 'r2', 'r3'].map((id) => makeReport(id, false));
    const demos = ['d1', 'd2'].map((id) => makeReport(id, true));
    prisma.report.findMany
      .mockResolvedValueOnce(reals)
      .mockResolvedValueOnce(demos);

    const results = await service.findAll({});

    expect(results.map((r) => r.id)).toEqual(['r1', 'r2', 'r3', 'd1', 'd2']);
    expect(prisma.report.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.objectContaining({ isDemo: true }),
        take: 2,
      }),
    );
  });

  it('includes NO demo reports when there are 5 or more real reports', async () => {
    const reals = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'].map((id) =>
      makeReport(id, false),
    );
    prisma.report.findMany.mockResolvedValueOnce(reals);

    const results = await service.findAll({});

    expect(results).toHaveLength(6);
    expect(results.every((r) => !r.isDemo)).toBe(true);
    expect(prisma.report.findMany).toHaveBeenCalledTimes(1);
  });

  it('lists reports for anonymous visitors with userVote=0 and userSubmitted=false', async () => {
    prisma.report.findMany
      .mockResolvedValueOnce([baseReportRecord])
      .mockResolvedValueOnce([]);

    const results = await service.findAll({});

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      id: 'rep-1',
      isDemo: false,
      userVote: 0,
      userSubmitted: false,
      commentCount: 2,
    });
    expect(prisma.reportVote.findMany).not.toHaveBeenCalled();
  });

  it('includes userVote and userSubmitted for authenticated users', async () => {
    prisma.report.findMany
      .mockResolvedValueOnce([baseReportRecord])
      .mockResolvedValueOnce([]);
    prisma.reportVote.findMany.mockResolvedValue([
      { reportId: 'rep-1', value: 1 },
    ]);

    const results = await service.findAll({}, 'user-1');

    expect(results[0]).toMatchObject({
      userVote: 1,
      userSubmitted: true,
    });
  });

  it('hides expired non-demo reports on findOne (404) while keeping demo reports readable', async () => {
    prisma.report.findUnique.mockResolvedValueOnce({
      ...baseReportRecord,
      isDemo: false,
      createdAt: expiredDate,
    });
    await expect(service.findOne('expired-1')).rejects.toThrow(
      NotFoundException,
    );

    prisma.report.findUnique.mockResolvedValueOnce({
      ...baseReportRecord,
      id: 'demo-1',
      isDemo: true,
      createdAt: expiredDate,
    });
    prisma.reportVote.findMany.mockResolvedValue([]);
    const demo = await service.findOne('demo-1');
    expect(demo.id).toBe('demo-1');
    expect(demo.isDemo).toBe(true);
  });

  it('creates a non-demo report with initial author upvote inside a transaction', async () => {
    prisma.report.create.mockResolvedValue(baseReportRecord);
    prisma.reportVote.create.mockResolvedValue({
      id: 'vote-1',
      reportId: 'rep-1',
      userId: 'user-1',
      value: 1,
    });

    const created = await service.create(
      {
        type: IncidentType.Accident,
        location: 'Ring Road, Ibadan',
        desc: 'Two lanes blocked.',
        severity: Severity.SEVERE,
      },
      'user-1',
    );

    expect(prisma.report.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ isDemo: false }),
      }),
    );
    expect(created.isDemo).toBe(false);
    expect(created.userVote).toBe(1);
    expect(created.userSubmitted).toBe(true);
    expect(realtimeService.emit).toHaveBeenCalledWith(
      REALTIME_EVENTS.REPORT_CREATED,
      expect.objectContaining({
        id: 'rep-1',
        isDemo: false,
        userVote: 0,
        userSubmitted: false,
      }),
    );
  });

  it('does not emit report:created when the database write fails', async () => {
    prisma.report.create.mockRejectedValue(new Error('DB write error'));

    await expect(
      service.create(
        {
          type: IncidentType.Accident,
          location: 'Ring Road',
          desc: 'Blocked lane',
          severity: Severity.SEVERE,
        },
        'user-1',
      ),
    ).rejects.toThrow('DB write error');

    expect(realtimeService.emit).not.toHaveBeenCalled();
  });

  it('toggles an existing upvote off and decrements upvotes', async () => {
    prisma.report.findUnique.mockResolvedValue({
      id: 'rep-1',
      upvotes: 10,
      verified: 5,
      isDemo: false,
      createdAt: recentDate,
    });
    prisma.reportVote.findUnique.mockResolvedValue({
      id: 'vote-1',
      reportId: 'rep-1',
      userId: 'user-1',
      value: 1,
    });
    prisma.report.update.mockResolvedValue({
      ...baseReportRecord,
      upvotes: 9,
      verified: 4,
    });

    const updated = await service.vote('rep-1', { direction: 1 }, 'user-1');

    expect(prisma.reportVote.delete).toHaveBeenCalledWith({
      where: { id: 'vote-1' },
    });
    expect(updated.userVote).toBe(0);
    expect(updated.upvotes).toBe(9);
    expect(realtimeService.emit).toHaveBeenCalledWith(
      REALTIME_EVENTS.REPORT_UPDATED,
      {
        id: 'rep-1',
        upvotes: 9,
        status: ReportStatus.Active,
        delay: '+35 min',
        verified: 4,
      },
    );
  });

  it('blocks voting and status updates on demo reports with 403 "This is a sample report."', async () => {
    prisma.report.findUnique.mockResolvedValue({
      id: 'demo-1',
      authorId: 'demo-user',
      delay: '+30 min',
      severity: Severity.SEVERE,
      upvotes: 10,
      verified: 5,
      isDemo: true,
      createdAt: expiredDate,
    });

    await expect(
      service.vote('demo-1', { direction: 1 }, 'user-1'),
    ).rejects.toThrow(new ForbiddenException(DEMO_READONLY_MESSAGE));

    await expect(
      service.updateStatus(
        'demo-1',
        { status: ReportStatus.Resolved },
        { id: 'admin-1', role: 'ADMIN' },
      ),
    ).rejects.toThrow(new ForbiddenException(DEMO_READONLY_MESSAGE));

    expect(realtimeService.emit).not.toHaveBeenCalled();
  });

  it('returns 404 when voting or updating status on an expired non-demo report', async () => {
    prisma.report.findUnique.mockResolvedValue({
      id: 'expired-1',
      authorId: 'user-1',
      delay: '+30 min',
      severity: Severity.SEVERE,
      upvotes: 10,
      verified: 5,
      isDemo: false,
      createdAt: expiredDate,
    });

    await expect(
      service.vote('expired-1', { direction: 1 }, 'user-1'),
    ).rejects.toThrow(NotFoundException);

    await expect(
      service.updateStatus(
        'expired-1',
        { status: ReportStatus.Resolved },
        { id: 'user-1', role: 'ADMIN' },
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('updates status to Resolved and marks delay as Cleared for the author', async () => {
    prisma.report.findUnique.mockResolvedValue({
      id: 'rep-1',
      authorId: 'user-1',
      delay: '+35 min',
      severity: Severity.SEVERE,
      isDemo: false,
      createdAt: recentDate,
    });
    prisma.report.update.mockResolvedValue({
      ...baseReportRecord,
      status: ReportStatus.Resolved,
      delay: 'Cleared',
    });
    prisma.reportVote.findMany.mockResolvedValue([]);

    const updated = await service.updateStatus(
      'rep-1',
      { status: ReportStatus.Resolved },
      { id: 'user-1', role: 'Urban Intelligence Operator' },
    );

    expect(updated.status).toBe(ReportStatus.Resolved);
    expect(updated.delay).toBe('Cleared');
  });

  it('allows an ADMIN user to update another user report status', async () => {
    prisma.report.findUnique.mockResolvedValue({
      id: 'rep-1',
      authorId: 'user-1',
      delay: '+35 min',
      severity: Severity.SEVERE,
      isDemo: false,
      createdAt: recentDate,
    });
    prisma.report.update.mockResolvedValue({
      ...baseReportRecord,
      status: ReportStatus.Monitoring,
      delay: '+35 min',
    });
    prisma.reportVote.findMany.mockResolvedValue([]);

    const updated = await service.updateStatus(
      'rep-1',
      { status: ReportStatus.Monitoring },
      { id: 'admin-99', role: 'ADMIN' },
    );

    expect(updated.status).toBe(ReportStatus.Monitoring);
  });

  it('throws ForbiddenException when a non-author non-ADMIN tries to update status', async () => {
    prisma.report.findUnique.mockResolvedValue({
      id: 'rep-1',
      authorId: 'user-1',
      delay: '+35 min',
      severity: Severity.SEVERE,
      isDemo: false,
      createdAt: recentDate,
    });

    await expect(
      service.updateStatus(
        'rep-1',
        { status: ReportStatus.Resolved },
        { id: 'other-user', role: 'Urban Intelligence Operator' },
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(prisma.report.update).not.toHaveBeenCalled();
  });

  it('throws NotFoundException and does not emit when report does not exist', async () => {
    prisma.report.findUnique.mockResolvedValue(null);

    await expect(service.findOne('missing-id')).rejects.toThrow(
      NotFoundException,
    );
    await expect(
      service.updateStatus(
        'missing-id',
        { status: ReportStatus.Resolved },
        { id: 'user-1', role: 'ADMIN' },
      ),
    ).rejects.toThrow(NotFoundException);
    expect(realtimeService.emit).not.toHaveBeenCalled();
  });
});
