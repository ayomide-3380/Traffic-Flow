import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { REALTIME_EVENTS } from '../realtime/realtime.types';
import { ReportsCleanupService } from './reports-cleanup.service';

describe('ReportsCleanupService', () => {
  let service: ReportsCleanupService;
  let prisma: {
    report: {
      findMany: jest.Mock;
      deleteMany: jest.Mock;
    };
  };
  let realtimeService: { emit: jest.Mock };

  beforeEach(async () => {
    prisma = {
      report: {
        findMany: jest.fn(),
        deleteMany: jest.fn(),
      },
    };
    realtimeService = {
      emit: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportsCleanupService,
        { provide: PrismaService, useValue: prisma },
        { provide: RealtimeService, useValue: realtimeService },
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) =>
              key === 'REPORT_TTL_HOURS' ? '24' : undefined,
          },
        },
      ],
    }).compile();

    service = module.get<ReportsCleanupService>(ReportsCleanupService);
  });

  it('deletes expired non-demo reports and emits report:deleted with their ids', async () => {
    prisma.report.findMany.mockResolvedValue([
      { id: 'exp-1' },
      { id: 'exp-2' },
    ]);
    prisma.report.deleteMany.mockResolvedValue({ count: 2 });

    const now = new Date('2026-12-23T12:00:00.000Z');
    const deletedIds = await service.deleteExpiredReports(now);

    expect(deletedIds).toEqual(['exp-1', 'exp-2']);
    expect(prisma.report.findMany).toHaveBeenCalledWith({
      where: {
        isDemo: false,
        createdAt: { lt: new Date('2026-12-22T12:00:00.000Z') },
      },
      select: { id: true },
    });
    expect(prisma.report.deleteMany).toHaveBeenCalledWith({
      where: {
        id: { in: ['exp-1', 'exp-2'] },
        isDemo: false,
      },
    });
    expect(realtimeService.emit).toHaveBeenCalledWith(
      REALTIME_EVENTS.REPORT_DELETED,
      { ids: ['exp-1', 'exp-2'] },
    );
  });

  it('does nothing and skips emit when there are no expired reports', async () => {
    prisma.report.findMany.mockResolvedValue([]);

    const deletedIds = await service.deleteExpiredReports();

    expect(deletedIds).toEqual([]);
    expect(prisma.report.deleteMany).not.toHaveBeenCalled();
    expect(realtimeService.emit).not.toHaveBeenCalled();
  });

  it('configures onDelete: Cascade for Comment and ReportVote on Report in schema.prisma', () => {
    const schema = readFileSync(
      join(__dirname, '..', '..', 'prisma', 'schema.prisma'),
      'utf8',
    );
    const voteBlock = schema.match(/model ReportVote \{[\s\S]*?\}/)?.[0] ?? '';
    const commentBlock = schema.match(/model Comment \{[\s\S]*?\}/)?.[0] ?? '';

    expect(voteBlock).toContain('onDelete: Cascade');
    expect(commentBlock).toContain('onDelete: Cascade');
  });
});
