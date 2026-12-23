import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { SafeUser } from '../auth/types/auth.types';
import { CommentsService } from './comments.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import type { CommentResponse } from './types/comment.types';

@Controller('reports/:reportId/comments')
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Get()
  findByReport(
    @Param('reportId') reportId: string,
  ): Promise<CommentResponse[]> {
    return this.commentsService.findByReport(reportId);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  create(
    @Param('reportId') reportId: string,
    @Body() dto: CreateCommentDto,
    @CurrentUser() user: SafeUser,
  ): Promise<CommentResponse> {
    return this.commentsService.create(reportId, dto, user.id);
  }
}
