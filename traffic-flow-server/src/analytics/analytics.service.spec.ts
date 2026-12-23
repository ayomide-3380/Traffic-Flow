import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { IncidentType, ReportStatus, Severity } from '@prisma/client';
import request from 'supertest';
import type { App } from 'supertest/types';
import { PrismaService } from '../prisma/prisma.service';
import { DEMO_USER_EMAIL } from '../reports/report-expiry';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';

describe('AnalyticsService', () => {
  let service: AnalyticsService;
  let prisma: {
    report: {
      count: jest.Mock;
      groupBy: jest.Mock;
      findMany: jest.Mock;
    };
    user: {
      count: jest.Mock;
    };
    comment: {
      count: jest.Mock;
    };
    $queryRaw: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      report: {
        count: jest.fn(),
        groupBy: jest.fn(),
        findMany: jest.fn(),
      },
      user: {
        count: jest.fn(),
      },
      comment: {
        count: jest.fn(),
      },
      $queryRaw: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnalyticsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<AnalyticsService>(AnalyticsService);
  });

  it('returns zeroed metrics and 7 zero-filled days when database is empty', async () => {
    prisma.report.count.mockResolvedValue(0);
    prisma.user.count.mockResolvedValue(0);
    prisma.comment.count.mockResolvedValue(0);
    prisma.report.groupBy.mockResolvedValue([]);
    prisma.$queryRaw.mockResolvedValue([]);
    prisma.report.findMany.mockResolvedValue([]);

    const refDate = new Date('2026-12-12T12:00:00.000Z');
    const result = await service.getAnalytics(refDate);

    expect(result.summary).toEqual({
      totalReports: 0,
      activeIncidents: 0,
      monitoringIncidents: 0,
      resolvedIncidents: 0,
      severeCount: 0,
      totalUsers: 0,
      totalComments: 0,
      resolutionRate: 0,
    });

    expect(result.byType).toHaveLength(4);
    expect(result.byType.every((t) => t.count === 0 && t.percentage === 0)).toBe(
      true,
    );
    expect(result.bySeverity).toHaveLength(3);
    expect(
      result.bySeverity.every((s) => s.count === 0 && s.percentage === 0),
    ).toBe(true);
    expect(result.byStatus).toHaveLength(3);
    expect(result.reportsPerDay).toEqual([
      { date: '2026-12-06', day: 'Sun', count: 0 },
      { date: '2026-12-07', day: 'Mon', count: 0 },
      { date: '2026-12-08', day: 'Tue', count: 0 },
      { date: '2026-12-09', day: 'Wed', count: 0 },
      { date: '2026-12-10', day: 'Thu', count: 0 },
      { date: '2026-12-11', day: 'Fri', count: 0 },
      { date: '2026-12-12', day: 'Sat', count: 0 },
    ]);
    expect(result.peakHours).toHaveLength(24);
    expect(result.peakHours.every((h) => h.count === 0)).toBe(true);
    expect(result.topDay).toBeNull();
    expect(result.topLocations).toEqual([]);
    expect(result.recentActiveIncidents).toEqual([]);
  });

  it('aggregates mixed database counts, percentages, top locations, and active incidents', async () => {
    prisma.report.count.mockResolvedValue(10);
    prisma.user.count.mockResolvedValue(6);
    prisma.comment.count.mockResolvedValue(14);
    prisma.report.groupBy
      .mockResolvedValueOnce([
        { type: IncidentType.Accident, _count: { _all: 4 } },
        { type: IncidentType.Congestion, _count: { _all: 3 } },
        { type: IncidentType.Construction, _count: { _all: 2 } },
        { type: IncidentType.Breakdown, _count: { _all: 1 } },
      ])
      .mockResolvedValueOnce([
        { severity: Severity.SEVERE, _count: { _all: 5 } },
        { severity: Severity.MODERATE, _count: { _all: 3 } },
        { severity: Severity.LOW, _count: { _all: 2 } },
      ])
      .mockResolvedValueOnce([
        { status: ReportStatus.Active, _count: { _all: 6 } },
        { status: ReportStatus.Monitoring, _count: { _all: 2 } },
        { status: ReportStatus.Resolved, _count: { _all: 2 } },
      ])
      .mockResolvedValueOnce([
        { location: 'Lekki-Epe Expressway, km 14', _count: { location: 4 } },
        { location: 'I-95 Northbound, Exit 42', _count: { location: 3 } },
      ]);
    prisma.$queryRaw
      .mockResolvedValueOnce([
        { day: '2026-12-09', count: 5 },
        { day: '2026-12-12', count: 5 },
      ])
      .mockResolvedValueOnce([
        { hour: 8, count: 6 },
        { hour: 17, count: 4 },
      ]);
    const recentItem = {
      id: 'rep-1',
      type: IncidentType.Accident,
      severity: Severity.SEVERE,
      status: ReportStatus.Active,
      title: 'Multi-vehicle collision on I-95 North',
      location: 'I-95 Northbound, Exit 42',
      delay: '+45 min',
      latitude: 40.758,
      longitude: -73.9855,
      createdAt: new Date('2026-12-12T08:00:00.000Z'),
    };
    prisma.report.findMany.mockResolvedValue([recentItem]);

    const refDate = new Date('2026-12-12T12:00:00.000Z');
    const result = await service.getAnalytics(refDate);

    expect(result.summary).toEqual({
      totalReports: 10,
      activeIncidents: 6,
      monitoringIncidents: 2,
      resolvedIncidents: 2,
      severeCount: 5,
      totalUsers: 6,
      totalComments: 14,
      resolutionRate: 20,
    });

    expect(result.byType).toEqual([
      { type: IncidentType.Accident, count: 4, percentage: 40 },
      { type: IncidentType.Congestion, count: 3, percentage: 30 },
      { type: IncidentType.Construction, count: 2, percentage: 20 },
      { type: IncidentType.Breakdown, count: 1, percentage: 10 },
    ]);
    expect(result.bySeverity).toEqual([
      { severity: Severity.SEVERE, count: 5, percentage: 50 },
      { severity: Severity.MODERATE, count: 3, percentage: 30 },
      { severity: Severity.LOW, count: 2, percentage: 20 },
    ]);
    expect(result.topLocations).toEqual([
      { location: 'Lekki-Epe Expressway, km 14', count: 4 },
      { location: 'I-95 Northbound, Exit 42', count: 3 },
    ]);
    expect(result.peakHours[8]).toEqual({ hour: '8AM', hour24: 8, count: 6 });
    expect(result.peakHours[17]).toEqual({ hour: '5PM', hour24: 17, count: 4 });
    expect(result.recentActiveIncidents).toEqual([recentItem]);
    expect(prisma.report.count).toHaveBeenCalledWith({
      where: expect.objectContaining({ isDemo: false }),
    });
    expect(prisma.user.count).toHaveBeenCalledWith({
      where: { email: { not: DEMO_USER_EMAIL } },
    });
    expect(prisma.comment.count).toHaveBeenCalledWith({
      where: {
        report: expect.objectContaining({ isDemo: false }),
      },
    });
  });

  it('fills missing days with zero across the trailing 7-day window and picks topDay', async () => {
    prisma.report.count.mockResolvedValue(4);
    prisma.user.count.mockResolvedValue(2);
    prisma.comment.count.mockResolvedValue(1);
    prisma.report.groupBy.mockResolvedValue([]);
    prisma.$queryRaw
      .mockResolvedValueOnce([
        { day: '2026-12-07', count: 1 },
        { day: new Date('2026-12-10T00:00:00.000Z'), count: 3 },
      ])
      .mockResolvedValueOnce([]);
    prisma.report.findMany.mockResolvedValue([]);

    const refDate = new Date('2026-12-12T12:00:00.000Z');
    const result = await service.getAnalytics(refDate);

    expect(result.reportsPerDay).toEqual([
      { date: '2026-12-06', day: 'Sun', count: 0 },
      { date: '2026-12-07', day: 'Mon', count: 1 },
      { date: '2026-12-08', day: 'Tue', count: 0 },
      { date: '2026-12-09', day: 'Wed', count: 0 },
      { date: '2026-12-10', day: 'Thu', count: 3 },
      { date: '2026-12-11', day: 'Fri', count: 0 },
      { date: '2026-12-12', day: 'Sat', count: 0 },
    ]);
    expect(result.topDay).toBe('Thursday');
  });
});

describe('GET /analytics (public access)', () => {
  let app: INestApplication<App>;

  const prismaMock = {
    report: {
      count: jest.fn().mockResolvedValue(0),
      groupBy: jest.fn().mockResolvedValue([]),
      findMany: jest.fn().mockResolvedValue([]),
    },
    user: { count: jest.fn().mockResolvedValue(0) },
    comment: { count: jest.fn().mockResolvedValue(0) },
    $queryRaw: jest.fn().mockResolvedValue([]),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AnalyticsController],
      providers: [
        AnalyticsService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('serves GET /analytics without authentication', async () => {
    const res = await request(app.getHttpServer()).get('/analytics').expect(200);
    expect(res.body).toHaveProperty('summary');
    expect(res.body).toHaveProperty('reportsPerDay');
    expect((res.body as { reportsPerDay: unknown[] }).reportsPerDay).toHaveLength(
      7,
    );
  });
});
