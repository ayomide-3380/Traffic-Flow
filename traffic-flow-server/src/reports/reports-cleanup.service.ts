import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import {
  REALTIME_EVENTS,
  type ReportDeletedPayload,
} from '../realtime/realtime.types';
import { getReportCutoffDate, getReportTtlHours } from './report-expiry';

@Injectable()
export class ReportsCleanupService implements OnModuleInit {
  private readonly logger = new Logger(ReportsCleanupService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtimeService: RealtimeService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.deleteExpiredReports();
    } catch (error) {
      this.logger.warn(
        `Initial expired report cleanup skipped: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  @Cron(CronExpression.EVERY_HOUR)
  async handleHourlyCleanup(): Promise<void> {
    try {
      await this.deleteExpiredReports();
    } catch (error) {
      this.logger.warn(
        `Scheduled expired report cleanup failed: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  async deleteExpiredReports(now: Date = new Date()): Promise<string[]> {
    const ttlHours = getReportTtlHours(this.configService);
    const cutoff = getReportCutoffDate(now, ttlHours);

    const expired = await this.prisma.report.findMany({
      where: {
        isDemo: false,
        createdAt: { lt: cutoff },
      },
      select: { id: true },
    });

    if (expired.length === 0) {
      return [];
    }

    const ids = expired.map((item) => item.id);

    await this.prisma.report.deleteMany({
      where: {
        id: { in: ids },
        isDemo: false,
      },
    });

    this.logger.log(`Deleted ${ids.length} expired non-demo report(s).`);

    // RealtimeService.emit catches and logs any transport error so cleanup never fails.
    this.realtimeService.emit<ReportDeletedPayload>(
      REALTIME_EVENTS.REPORT_DELETED,
      { ids },
    );

    return ids;
  }
}
