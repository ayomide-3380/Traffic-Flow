import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import {
  REALTIME_EVENTS,
  type CommentCreatedPayload,
} from '../realtime/realtime.types';
import { CreateCommentDto } from './dto/create-comment.dto';
import type { CommentResponse } from './types/comment.types';

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtimeService: RealtimeService,
  ) {}

  async findByReport(reportId: string): Promise<CommentResponse[]> {
    const report = await this.prisma.report.findUnique({
      where: { id: reportId },
      select: { id: true },
    });

    if (!report) {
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
    const report = await this.prisma.report.findUnique({
      where: { id: reportId },
      select: { id: true },
    });

    if (!report) {
      throw new NotFoundException(`Report with id "${reportId}" not found.`);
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
