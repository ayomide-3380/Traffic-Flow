import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, ReportStatus, Severity } from '@prisma/client';
import type { SafeUser } from '../auth/types/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import {
  REALTIME_EVENTS,
  type ReportCreatedPayload,
  type ReportUpdatedPayload,
} from '../realtime/realtime.types';
import { CreateReportDto } from './dto/create-report.dto';
import { QueryReportsDto } from './dto/query-reports.dto';
import { UpdateReportStatusDto } from './dto/update-report-status.dto';
import { VoteReportDto } from './dto/vote-report.dto';
import {
  DEMO_FILL_TARGET,
  DEMO_READONLY_MESSAGE,
  getReportCutoffDate,
  getReportTtlHours,
  isReportExpired,
} from './report-expiry';
import type { ReportResponse } from './types/report.types';

const DELAY_BY_SEVERITY: Record<Severity, string> = {
  SEVERE: '+35 min',
  MODERATE: '+15 min',
  LOW: '+5 min',
};

const reportWithRelations = Prisma.validator<Prisma.ReportDefaultArgs>()({
  include: {
    author: {
      select: {
        id: true,
        name: true,
        avatar: true,
      },
    },
    _count: {
      select: {
        comments: true,
      },
    },
  },
});

type ReportWithRelations = Prisma.ReportGetPayload<typeof reportWithRelations>;

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtimeService: RealtimeService,
    @Optional() private readonly configService?: ConfigService,
  ) {}

  async findAll(
    query: QueryReportsDto,
    userId?: string,
  ): Promise<ReportResponse[]> {
    const cutoff = getReportCutoffDate(
      new Date(),
      getReportTtlHours(this.configService),
    );
    const baseWhere: Prisma.ReportWhereInput = {};

    if (query.type) {
      baseWhere.type = query.type;
    }
    if (query.status) {
      baseWhere.status = query.status;
    }
    if (query.severity) {
      baseWhere.severity = query.severity;
    }
    if (query.search) {
      baseWhere.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { location: { contains: query.search, mode: 'insensitive' } },
        { desc: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const realReports = await this.prisma.report.findMany({
      where: {
        ...baseWhere,
        isDemo: false,
        createdAt: { gte: cutoff },
      },
      ...reportWithRelations,
      orderBy: { createdAt: 'desc' },
    });

    let combined = realReports;
    if (realReports.length < DEMO_FILL_TARGET) {
      const demoNeeded = DEMO_FILL_TARGET - realReports.length;
      const demoReports = await this.prisma.report.findMany({
        where: {
          ...baseWhere,
          isDemo: true,
        },
        ...reportWithRelations,
        orderBy: { createdAt: 'desc' },
        take: demoNeeded,
      });
      combined = [...realReports, ...demoReports];
    }

    const votesByReport = await this.getUserVotesMap(
      combined.map((report) => report.id),
      userId,
    );

    return combined.map((report) =>
      this.toResponse(report, votesByReport.get(report.id) ?? 0, userId),
    );
  }

  async findOne(id: string, userId?: string): Promise<ReportResponse> {
    const cutoff = getReportCutoffDate(
      new Date(),
      getReportTtlHours(this.configService),
    );
    const report = await this.prisma.report.findUnique({
      where: { id },
      ...reportWithRelations,
    });

    if (!report || isReportExpired(report, cutoff)) {
      throw new NotFoundException(`Report with id "${id}" not found.`);
    }

    const votesByReport = await this.getUserVotesMap([id], userId);
    return this.toResponse(report, votesByReport.get(id) ?? 0, userId);
  }

  async create(dto: CreateReportDto, userId: string): Promise<ReportResponse> {
    const location = dto.location.trim();
    const title = dto.title?.trim() || location;
    const affectedRoutes =
      dto.affectedRoutes && dto.affectedRoutes.length > 0
        ? dto.affectedRoutes.map((route) => route.trim()).filter(Boolean)
        : [location.split(',')[0]?.trim() || 'Local Corridor'];
    const delay = dto.delay?.trim() || DELAY_BY_SEVERITY[dto.severity];
    const duration = dto.duration?.trim() || 'Ongoing';

    const created = await this.prisma.$transaction(async (tx) => {
      const report = await tx.report.create({
        data: {
          type: dto.type,
          title,
          location,
          desc: dto.desc.trim(),
          latitude: dto.latitude ?? null,
          longitude: dto.longitude ?? null,
          affectedRoutes,
          severity: dto.severity,
          status: ReportStatus.Active,
          duration,
          delay,
          verified: 1,
          upvotes: 1,
          isDemo: false,
          authorId: userId,
        },
        ...reportWithRelations,
      });

      await tx.reportVote.create({
        data: {
          reportId: report.id,
          userId,
          value: 1,
        },
      });

      return report;
    });

    const response = this.toResponse(created, 1, userId);
    this.realtimeService.emit<ReportCreatedPayload>(
      REALTIME_EVENTS.REPORT_CREATED,
      {
        ...response,
        userVote: 0,
        userSubmitted: false,
      },
    );
    return response;
  }

  async updateStatus(
    id: string,
    dto: UpdateReportStatusDto,
    user: Pick<SafeUser, 'id' | 'role'>,
  ): Promise<ReportResponse> {
    const cutoff = getReportCutoffDate(
      new Date(),
      getReportTtlHours(this.configService),
    );
    const existing = await this.prisma.report.findUnique({
      where: { id },
      select: {
        id: true,
        authorId: true,
        delay: true,
        severity: true,
        isDemo: true,
        createdAt: true,
      },
    });

    if (!existing || isReportExpired(existing, cutoff)) {
      throw new NotFoundException(`Report with id "${id}" not found.`);
    }

    if (existing.isDemo) {
      throw new ForbiddenException(DEMO_READONLY_MESSAGE);
    }

    if (existing.authorId !== user.id && user.role !== 'ADMIN') {
      throw new ForbiddenException(
        'Only the report author or an ADMIN can update this report status.',
      );
    }

    let nextDelay = existing.delay;
    if (dto.status === ReportStatus.Resolved) {
      nextDelay = 'Cleared';
    } else if (existing.delay === 'Cleared') {
      nextDelay = DELAY_BY_SEVERITY[existing.severity];
    }

    const updated = await this.prisma.report.update({
      where: { id },
      data: {
        status: dto.status,
        delay: nextDelay,
      },
      ...reportWithRelations,
    });

    const votesByReport = await this.getUserVotesMap([id], user.id);
    const response = this.toResponse(
      updated,
      votesByReport.get(id) ?? 0,
      user.id,
    );
    this.realtimeService.emit<ReportUpdatedPayload>(
      REALTIME_EVENTS.REPORT_UPDATED,
      {
        id: response.id,
        upvotes: response.upvotes,
        status: response.status,
        delay: response.delay,
        verified: response.verified,
      },
    );
    return response;
  }

  async vote(
    id: string,
    dto: VoteReportDto,
    userId: string,
  ): Promise<ReportResponse> {
    const cutoff = getReportCutoffDate(
      new Date(),
      getReportTtlHours(this.configService),
    );
    const { updated, nextVote } = await this.prisma.$transaction(async (tx) => {
      const report = await tx.report.findUnique({
        where: { id },
        select: {
          id: true,
          upvotes: true,
          verified: true,
          isDemo: true,
          createdAt: true,
        },
      });

      if (!report || isReportExpired(report, cutoff)) {
        throw new NotFoundException(`Report with id "${id}" not found.`);
      }

      if (report.isDemo) {
        throw new ForbiddenException(DEMO_READONLY_MESSAGE);
      }

      const existingVote = await tx.reportVote.findUnique({
        where: {
          reportId_userId: {
            reportId: id,
            userId,
          },
        },
      });

      const currentVote =
        existingVote?.value === 1 ? 1 : existingVote?.value === -1 ? -1 : 0;
      const computedNextVote: 1 | -1 | 0 =
        currentVote === dto.direction ? 0 : dto.direction;

      if (computedNextVote === 0 && existingVote) {
        await tx.reportVote.delete({
          where: { id: existingVote.id },
        });
      } else if (existingVote) {
        await tx.reportVote.update({
          where: { id: existingVote.id },
          data: { value: computedNextVote },
        });
      } else if (computedNextVote !== 0) {
        await tx.reportVote.create({
          data: {
            reportId: id,
            userId,
            value: computedNextVote,
          },
        });
      }

      const delta = computedNextVote - currentVote;
      const verifiedDelta =
        (computedNextVote === 1 ? 1 : 0) - (currentVote === 1 ? 1 : 0);

      const saved = await tx.report.update({
        where: { id },
        data: {
          upvotes: Math.max(0, report.upvotes + delta),
          verified: Math.max(0, report.verified + verifiedDelta),
        },
        ...reportWithRelations,
      });

      return { updated: saved, nextVote: computedNextVote };
    });

    const response = this.toResponse(updated, nextVote, userId);
    this.realtimeService.emit<ReportUpdatedPayload>(
      REALTIME_EVENTS.REPORT_UPDATED,
      {
        id: response.id,
        upvotes: response.upvotes,
        status: response.status,
        delay: response.delay,
        verified: response.verified,
      },
    );
    return response;
  }

  private async getUserVotesMap(
    reportIds: string[],
    userId?: string,
  ): Promise<Map<string, 1 | -1 | 0>> {
    const map = new Map<string, 1 | -1 | 0>();
    if (!userId || reportIds.length === 0) {
      return map;
    }

    const votes = await this.prisma.reportVote.findMany({
      where: {
        userId,
        reportId: { in: reportIds },
      },
      select: {
        reportId: true,
        value: true,
      },
    });

    for (const vote of votes) {
      if (vote.value === 1 || vote.value === -1) {
        map.set(vote.reportId, vote.value);
      }
    }

    return map;
  }

  private toResponse(
    report: ReportWithRelations,
    userVote: 1 | -1 | 0,
    userId?: string,
  ): ReportResponse {
    return {
      id: report.id,
      type: report.type,
      title: report.title,
      location: report.location,
      desc: report.desc,
      latitude: report.latitude,
      longitude: report.longitude,
      affectedRoutes: report.affectedRoutes,
      severity: report.severity,
      status: report.status,
      duration: report.duration,
      delay: report.delay,
      verified: report.verified,
      upvotes: report.upvotes,
      isDemo: report.isDemo,
      userVote,
      userSubmitted: Boolean(userId && report.authorId === userId),
      commentCount: report._count.comments,
      author: report.author,
      createdAt: report.createdAt,
      updatedAt: report.updatedAt,
    };
  }
}
