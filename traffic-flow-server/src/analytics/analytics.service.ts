import { Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IncidentType, ReportStatus, Severity } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  DEMO_USER_EMAIL,
  getReportCutoffDate,
  getReportTtlHours,
} from '../reports/report-expiry';
import type {
  AnalyticsResponse,
  DailyReportPoint,
  HourlyReportPoint,
} from './types/analytics.types';

const ALL_TYPES: IncidentType[] = [
  IncidentType.Accident,
  IncidentType.Congestion,
  IncidentType.Construction,
  IncidentType.Breakdown,
];

const ALL_SEVERITIES: Severity[] = [
  Severity.SEVERE,
  Severity.MODERATE,
  Severity.LOW,
];

const ALL_STATUSES: ReportStatus[] = [
  ReportStatus.Active,
  ReportStatus.Monitoring,
  ReportStatus.Resolved,
];

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const FULL_WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

interface DailyQueryRow {
  day: Date | string;
  count: number | bigint;
}

interface HourlyQueryRow {
  hour: number | bigint;
  count: number | bigint;
}

function toPercentage(count: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((count / total) * 100);
}

function toUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function formatHourLabel(hour24: number): string {
  if (hour24 === 0) return '12AM';
  if (hour24 < 12) return `${hour24}AM`;
  if (hour24 === 12) return '12PM';
  return `${hour24 - 12}PM`;
}

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly configService?: ConfigService,
  ) {}

  async getAnalytics(
    referenceDate: Date = new Date(),
  ): Promise<AnalyticsResponse> {
    const ttlHours = getReportTtlHours(this.configService);
    const cutoff = getReportCutoffDate(referenceDate, ttlHours);
    const activeRealWhere = {
      isDemo: false,
      createdAt: { gte: cutoff },
    };

    const startOfTodayUtc = new Date(
      Date.UTC(
        referenceDate.getUTCFullYear(),
        referenceDate.getUTCMonth(),
        referenceDate.getUTCDate(),
      ),
    );
    const sevenDaysStart = new Date(startOfTodayUtc);
    sevenDaysStart.setUTCDate(sevenDaysStart.getUTCDate() - 6);

    const endOfTodayUtc = new Date(startOfTodayUtc);
    endOfTodayUtc.setUTCDate(endOfTodayUtc.getUTCDate() + 1);

    const dailyFloor = cutoff > sevenDaysStart ? cutoff : sevenDaysStart;

    const [
      totalReports,
      totalUsers,
      totalComments,
      typeGroups,
      severityGroups,
      statusGroups,
      locationGroups,
      dailyRows,
      hourlyRows,
      recentActiveIncidents,
    ] = await Promise.all([
      this.prisma.report.count({ where: activeRealWhere }),
      this.prisma.user.count({
        where: {
          email: { not: DEMO_USER_EMAIL },
        },
      }),
      this.prisma.comment.count({
        where: {
          report: activeRealWhere,
        },
      }),
      this.prisma.report.groupBy({
        by: ['type'],
        where: activeRealWhere,
        _count: { _all: true },
      }),
      this.prisma.report.groupBy({
        by: ['severity'],
        where: activeRealWhere,
        _count: { _all: true },
      }),
      this.prisma.report.groupBy({
        by: ['status'],
        where: activeRealWhere,
        _count: { _all: true },
      }),
      this.prisma.report.groupBy({
        by: ['location'],
        where: activeRealWhere,
        _count: { location: true },
        orderBy: { _count: { location: 'desc' } },
        take: 5,
      }),
      this.prisma.$queryRaw<DailyQueryRow[]>`
        SELECT TO_CHAR(DATE_TRUNC('day', "createdAt"), 'YYYY-MM-DD') AS day,
               COUNT(*)::int AS count
        FROM "Report"
        WHERE "isDemo" = false
          AND "createdAt" >= ${dailyFloor}
          AND "createdAt" < ${endOfTodayUtc}
        GROUP BY 1
        ORDER BY 1 ASC
      `,
      this.prisma.$queryRaw<HourlyQueryRow[]>`
        SELECT EXTRACT(HOUR FROM "createdAt")::int AS hour,
               COUNT(*)::int AS count
        FROM "Report"
        WHERE "isDemo" = false
          AND "createdAt" >= ${cutoff}
        GROUP BY 1
        ORDER BY 1 ASC
      `,
      this.prisma.report.findMany({
        where: {
          ...activeRealWhere,
          status: { in: [ReportStatus.Active, ReportStatus.Monitoring] },
        },
        select: {
          id: true,
          type: true,
          severity: true,
          status: true,
          title: true,
          location: true,
          delay: true,
          latitude: true,
          longitude: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
    ]);

    const typeCountMap = new Map<IncidentType, number>(
      typeGroups.map((g) => [g.type, g._count._all]),
    );
    const severityCountMap = new Map<Severity, number>(
      severityGroups.map((g) => [g.severity, g._count._all]),
    );
    const statusCountMap = new Map<ReportStatus, number>(
      statusGroups.map((g) => [g.status, g._count._all]),
    );

    const activeIncidents = statusCountMap.get(ReportStatus.Active) ?? 0;
    const monitoringIncidents =
      statusCountMap.get(ReportStatus.Monitoring) ?? 0;
    const resolvedIncidents = statusCountMap.get(ReportStatus.Resolved) ?? 0;
    const severeCount = severityCountMap.get(Severity.SEVERE) ?? 0;

    const byType = ALL_TYPES.map((type) => {
      const count = typeCountMap.get(type) ?? 0;
      return {
        type,
        count,
        percentage: toPercentage(count, totalReports),
      };
    });

    const bySeverity = ALL_SEVERITIES.map((severity) => {
      const count = severityCountMap.get(severity) ?? 0;
      return {
        severity,
        count,
        percentage: toPercentage(count, totalReports),
      };
    });

    const byStatus = ALL_STATUSES.map((status) => {
      const count = statusCountMap.get(status) ?? 0;
      return {
        status,
        count,
        percentage: toPercentage(count, totalReports),
      };
    });

    const dailyCountMap = new Map<string, number>();
    for (const row of dailyRows) {
      if (typeof row.day === 'string') {
        dailyCountMap.set(row.day.slice(0, 10), Number(row.count));
      } else if (row.day instanceof Date && !Number.isNaN(row.day.getTime())) {
        dailyCountMap.set(toUtcDateKey(row.day), Number(row.count));
      }
    }

    const reportsPerDay: DailyReportPoint[] = [];
    let bestDayIndex = -1;
    let bestDayCount = 0;

    for (let i = 0; i < 7; i += 1) {
      const dayDate = new Date(sevenDaysStart);
      dayDate.setUTCDate(sevenDaysStart.getUTCDate() + i);
      const dateKey = toUtcDateKey(dayDate);
      const weekdayIdx = dayDate.getUTCDay();
      const count = dailyCountMap.get(dateKey) ?? 0;

      reportsPerDay.push({
        date: dateKey,
        day: SHORT_WEEKDAYS[weekdayIdx],
        count,
      });

      if (count > bestDayCount) {
        bestDayCount = count;
        bestDayIndex = weekdayIdx;
      }
    }

    const hourlyCountMap = new Map<number, number>(
      hourlyRows.map((row) => [Number(row.hour), Number(row.count)]),
    );

    const peakHours: HourlyReportPoint[] = Array.from(
      { length: 24 },
      (_, hour24) => ({
        hour: formatHourLabel(hour24),
        hour24,
        count: hourlyCountMap.get(hour24) ?? 0,
      }),
    );

    const topLocations = locationGroups.map((group) => ({
      location: group.location,
      count: group._count.location,
    }));

    return {
      summary: {
        totalReports,
        activeIncidents,
        monitoringIncidents,
        resolvedIncidents,
        severeCount,
        totalUsers,
        totalComments,
        resolutionRate: toPercentage(resolvedIncidents, totalReports),
      },
      byType,
      bySeverity,
      byStatus,
      reportsPerDay,
      peakHours,
      topDay: bestDayIndex >= 0 ? FULL_WEEKDAYS[bestDayIndex] : null,
      topLocations,
      recentActiveIncidents,
    };
  }
}
