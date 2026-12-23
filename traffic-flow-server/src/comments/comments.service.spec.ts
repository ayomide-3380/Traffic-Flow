import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { REALTIME_EVENTS } from '../realtime/realtime.types';
import { DEMO_READONLY_MESSAGE } from '../reports/report-expiry';
import { CommentsService } from './comments.service';

describe('CommentsService', () => {
  let service: CommentsService;
  let realtimeService: { emit: jest.Mock };
  let prisma: {
    report: {
      findUnique: jest.Mock;
    };
    comment: {
      findMany: jest.Mock;
      create: jest.Mock;
    };
  };

  const recentDate = new Date();
  const expiredDate = new Date(Date.now() - 48 * 60 * 60 * 1000);

  beforeEach(async () => {
    prisma = {
      report: {
        findUnique: jest.fn(),
      },
      comment: {
        findMany: jest.fn(),
        create: jest.fn(),
      },
    };
    realtimeService = {
      emit: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommentsService,
        { provide: PrismaService, useValue: prisma },
        { provide: RealtimeService, useValue: realtimeService },
      ],
    }).compile();

    service = module.get<CommentsService>(CommentsService);
  });

  it('lists comments publicly for an active or demo report', async () => {
    const createdAt = new Date('2026-12-09T10:05:00Z');
    prisma.report.findUnique.mockResolvedValue({
      id: 'demo-1',
      isDemo: true,
      createdAt: expiredDate,
    });
    prisma.comment.findMany.mockResolvedValue([
      {
        id: 'cmt-1',
        reportId: 'demo-1',
        userId: 'demo-user',
        text: 'Sample update.',
        createdAt,
        user: {
          id: 'demo-user',
          name: 'TrafficFlow Demo',
          avatar: '',
        },
      },
    ]);

    const comments = await service.findByReport('demo-1');

    expect(comments).toEqual([
      {
        id: 'cmt-1',
        reportId: 'demo-1',
        userId: 'demo-user',
        author: 'TrafficFlow Demo',
        avatar: '',
        text: 'Sample update.',
        createdAt,
      },
    ]);
  });

  it('returns 404 when reading or posting comments on an expired non-demo report', async () => {
    prisma.report.findUnique.mockResolvedValue({
      id: 'exp-1',
      isDemo: false,
      createdAt: expiredDate,
    });

    await expect(service.findByReport('exp-1')).rejects.toThrow(
      NotFoundException,
    );
    await expect(
      service.create('exp-1', { text: 'Hello' }, 'user-1'),
    ).rejects.toThrow(NotFoundException);
  });

  it('blocks posting comments on a demo report with 403 "This is a sample report."', async () => {
    prisma.report.findUnique.mockResolvedValue({
      id: 'demo-1',
      isDemo: true,
      createdAt: expiredDate,
    });

    await expect(
      service.create('demo-1', { text: 'Hello' }, 'user-1'),
    ).rejects.toThrow(new ForbiddenException(DEMO_READONLY_MESSAGE));
    expect(prisma.comment.create).not.toHaveBeenCalled();
    expect(realtimeService.emit).not.toHaveBeenCalled();
  });

  it('creates a comment for an authenticated user on an active non-demo report', async () => {
    const createdAt = new Date('2026-12-09T10:10:00Z');
    prisma.report.findUnique.mockResolvedValue({
      id: 'rep-1',
      isDemo: false,
      createdAt: recentDate,
    });
    prisma.comment.create.mockResolvedValue({
      id: 'cmt-2',
      reportId: 'rep-1',
      userId: 'user-2',
      text: 'Expect 15m delay.',
      createdAt,
      user: {
        id: 'user-2',
        name: 'Alex Mercer',
        avatar: '',
      },
      report: {
        _count: {
          comments: 3,
        },
      },
    });

    const created = await service.create(
      'rep-1',
      { text: 'Expect 15m delay.' },
      'user-2',
    );

    expect(created).toEqual({
      id: 'cmt-2',
      reportId: 'rep-1',
      userId: 'user-2',
      author: 'Alex Mercer',
      avatar: '',
      text: 'Expect 15m delay.',
      createdAt,
    });
    expect(realtimeService.emit).toHaveBeenCalledWith(
      REALTIME_EVENTS.COMMENT_CREATED,
      {
        ...created,
        reportId: 'rep-1',
        commentCount: 3,
      },
    );
  });

  it('does not emit comment:created when DB write fails', async () => {
    prisma.report.findUnique.mockResolvedValue({
      id: 'rep-1',
      isDemo: false,
      createdAt: recentDate,
    });
    prisma.comment.create.mockRejectedValue(new Error('DB write error'));

    await expect(
      service.create('rep-1', { text: 'Test' }, 'user-2'),
    ).rejects.toThrow('DB write error');

    expect(realtimeService.emit).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when report does not exist', async () => {
    prisma.report.findUnique.mockResolvedValue(null);

    await expect(service.findByReport('missing')).rejects.toThrow(
      NotFoundException,
    );
    await expect(
      service.create('missing', { text: 'Test' }, 'user-2'),
    ).rejects.toThrow(NotFoundException);
    expect(realtimeService.emit).not.toHaveBeenCalled();
  });
});
