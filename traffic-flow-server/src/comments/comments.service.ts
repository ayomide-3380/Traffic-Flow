import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import {
  REALTIME_EVENTS,
  type CommentCreatedPayload,
} from '../realtime/realtime.types';
import {
  DEMO_READONLY_MESSAGE,
  getReportCutoffDate,
  getReportTtlHours,
  isReportExpired,
} from '../reports/report-expiry';
import { CreateCommentDto } from './dto/create-comment.dto';
import type { CommentResponse } from './types/comment.types';

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtimeService: RealtimeService,
    @Optional() private readonly configService?: ConfigService,
  ) {}

  async findByReport(reportId: string): Promise<CommentResponse[]> {
    const cutoff = getReportCutoffDate(
      new Date(),
      getReportTtlHours(this.configService),
    );
    const report = await this.prisma.report.findUnique({
      where: { id: reportId },
      select: { id: true, isDemo: true, createdAt: true },
    });

    if (!report || isReportExpired(report, cutoff)) {
      throw new NotFoundException(`Report with id "${reportId}" not found.`);
    }

    const comments = await this.prisma.comment.findMany({
      where: { reportId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return comments.map((comment) => ({
      id: comment.id,
      reportId: comment.reportId,
      userId: comment.userId,
      author: comment.user.name,
      avatar: comment.user.avatar,
      text: comment.text,
      createdAt: comment.createdAt,
    }));
  }

  async create(
    reportId: string,
    dto: CreateCommentDto,
    userId: string,
  ): Promise<CommentResponse> {
    const cutoff = getReportCutoffDate(
      new Date(),
      getReportTtlHours(this.configService),
    );
    const report = await this.prisma.report.findUnique({
      where: { id: reportId },
      select: { id: true, isDemo: true, createdAt: true },
    });

    if (!report || isReportExpired(report, cutoff)) {
      throw new NotFoundException(`Report with id "${reportId}" not found.`);
    }

    if (report.isDemo) {
      throw new ForbiddenException(DEMO_READONLY_MESSAGE);
    }

    const comment = await this.prisma.comment.create({
      data: {
        reportId,
        userId,
        text: dto.text.trim(),
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
        report: {
          select: {
            _count: {
              select: {
                comments: true,
              },
            },
          },
        },
      },
    });

    const response: CommentResponse = {
      id: comment.id,
      reportId: comment.reportId,
      userId: comment.userId,
      author: comment.user.name,
      avatar: comment.user.avatar,
      text: comment.text,
      createdAt: comment.createdAt,
    };

    const commentCount = comment.report?._count?.comments ?? 1;
    this.realtimeService.emit<CommentCreatedPayload>(
      REALTIME_EVENTS.COMMENT_CREATED,
      {
        ...response,
        reportId: comment.reportId,
        commentCount,
      },
    );

    return response;
  }
}
