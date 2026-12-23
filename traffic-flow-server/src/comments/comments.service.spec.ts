import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { REALTIME_EVENTS } from '../realtime/realtime.types';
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

  it('lists comments publicly for an existing report', async () => {
    const createdAt = new Date('2026-12-09T10:05:00Z');
    prisma.report.findUnique.mockResolvedValue({ id: 'rep-1' });
    prisma.comment.findMany.mockResolvedValue([
      {
        id: 'cmt-1',
        reportId: 'rep-1',
        userId: 'user-1',
        text: 'Right lane is clear now.',
        createdAt,
        user: {
          id: 'user-1',
          name: 'Sarah K.',
          avatar: 'https://i.pravatar.cc/40?img=47',
        },
      },
    ]);

    const comments = await service.findByReport('rep-1');

    expect(comments).toEqual([
      {
        id: 'cmt-1',
        reportId: 'rep-1',
        userId: 'user-1',
        author: 'Sarah K.',
        avatar: 'https://i.pravatar.cc/40?img=47',
        text: 'Right lane is clear now.',
        createdAt,
      },
    ]);
  });

  it('creates a comment for an authenticated user', async () => {
    const createdAt = new Date('2026-12-09T10:10:00Z');
    prisma.report.findUnique.mockResolvedValue({ id: 'rep-1' });
    prisma.comment.create.mockResolvedValue({
      id: 'cmt-2',
      reportId: 'rep-1',
      userId: 'user-2',
      text: 'Expect 15m delay.',
      createdAt,
      user: {
        id: 'user-2',
        name: 'Alex Mercer',
        avatar: 'https://i.pravatar.cc/120?img=8',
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
      avatar: 'https://i.pravatar.cc/120?img=8',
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
    prisma.report.findUnique.mockResolvedValue({ id: 'rep-1' });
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
