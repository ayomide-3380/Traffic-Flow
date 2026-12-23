import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { IncidentType, ReportStatus, Severity } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { REALTIME_EVENTS } from '../realtime/realtime.types';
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

  const baseReportRecord = {
    id: 'rep-1',
    type: IncidentType.Accident,
    title: 'I-95 Northbound, Exit 42',
    location: 'I-95 Northbound, Exit 42',
    desc: 'Two lanes blocked.',
    latitude: 40.758,
    longitude: -73.9855,
    affectedRoutes: ['I-95 Northbound'],
    severity: Severity.SEVERE,
    status: ReportStatus.Active,
    duration: 'Ongoing',
    delay: '+35 min',
    verified: 1,
    upvotes: 1,
    authorId: 'user-1',
    author: {
      id: 'user-1',
      name: 'Alex Mercer',
      avatar: 'https://i.pravatar.cc/120?img=8',
    },
    _count: {
      comments: 2,
    },
    createdAt: new Date('2026-12-09T10:00:00Z'),
    updatedAt: new Date('2026-12-09T10:00:00Z'),
  };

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

  it('lists reports for anonymous visitors with userVote=0 and userSubmitted=false', async () => {
    prisma.report.findMany.mockResolvedValue([baseReportRecord]);

    const results = await service.findAll({});

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      id: 'rep-1',
      userVote: 0,
      userSubmitted: false,
      commentCount: 2,
    });
    expect(prisma.reportVote.findMany).not.toHaveBeenCalled();
  });

  it('includes userVote and userSubmitted for authenticated users', async () => {
    prisma.report.findMany.mockResolvedValue([baseReportRecord]);
    prisma.reportVote.findMany.mockResolvedValue([
      { reportId: 'rep-1', value: 1 },
    ]);

    const results = await service.findAll({}, 'user-1');

    expect(results[0]).toMatchObject({
      userVote: 1,
      userSubmitted: true,
    });
  });

  it('creates a report with initial author upvote inside a transaction', async () => {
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
        location: 'I-95 Northbound, Exit 42',
        desc: 'Two lanes blocked.',
        severity: Severity.SEVERE,
      },
      'user-1',
    );

    expect(prisma.report.create).toHaveBeenCalledTimes(1);
    expect(prisma.reportVote.create).toHaveBeenCalledWith({
      data: { reportId: 'rep-1', userId: 'user-1', value: 1 },
    });
    expect(created.userVote).toBe(1);
    expect(created.userSubmitted).toBe(true);
    expect(realtimeService.emit).toHaveBeenCalledWith(
      REALTIME_EVENTS.REPORT_CREATED,
      expect.objectContaining({
        id: 'rep-1',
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
          location: 'Third Mainland Bridge',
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
    expect(prisma.report.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { upvotes: 9, verified: 4 },
      }),
    );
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
    const emittedPayload = realtimeService.emit.mock.calls[0][1] as Record<
      string,
      unknown
    >;
    expect(emittedPayload).not.toHaveProperty('userVote');
    expect(emittedPayload).not.toHaveProperty('userSubmitted');
  });

  it('updates status to Resolved and marks delay as Cleared for the author', async () => {
    prisma.report.findUnique.mockResolvedValue({
      id: 'rep-1',
      authorId: 'user-1',
      delay: '+35 min',
      severity: Severity.SEVERE,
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

    expect(prisma.report.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: ReportStatus.Resolved, delay: 'Cleared' },
      }),
    );
    expect(updated.status).toBe(ReportStatus.Resolved);
    expect(updated.delay).toBe('Cleared');
    expect(realtimeService.emit).toHaveBeenCalledWith(
      REALTIME_EVENTS.REPORT_UPDATED,
      {
        id: 'rep-1',
        upvotes: 1,
        status: ReportStatus.Resolved,
        delay: 'Cleared',
        verified: 1,
      },
    );
  });

  it('allows an ADMIN user to update another user report status', async () => {
    prisma.report.findUnique.mockResolvedValue({
      id: 'rep-1',
      authorId: 'user-1',
      delay: '+35 min',
      severity: Severity.SEVERE,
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
    expect(realtimeService.emit).toHaveBeenCalledWith(
      REALTIME_EVENTS.REPORT_UPDATED,
      expect.objectContaining({
        id: 'rep-1',
        status: ReportStatus.Monitoring,
      }),
    );
  });

  it('throws ForbiddenException when a non-author non-ADMIN tries to update status', async () => {
    prisma.report.findUnique.mockResolvedValue({
      id: 'rep-1',
      authorId: 'user-1',
      delay: '+35 min',
      severity: Severity.SEVERE,
    });

    await expect(
      service.updateStatus(
        'rep-1',
        { status: ReportStatus.Resolved },
        { id: 'other-user', role: 'Urban Intelligence Operator' },
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(prisma.report.update).not.toHaveBeenCalled();
    expect(realtimeService.emit).not.toHaveBeenCalled();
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
