import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import type { SafeUser } from '../auth/types/auth.types';
import { CreateReportDto } from './dto/create-report.dto';
import { QueryReportsDto } from './dto/query-reports.dto';
import { UpdateReportStatusDto } from './dto/update-report-status.dto';
import { VoteReportDto } from './dto/vote-report.dto';
import { ReportsService } from './reports.service';
import type { ReportResponse } from './types/report.types';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  findAll(
    @Query() query: QueryReportsDto,
    @CurrentUser() user?: SafeUser,
  ): Promise<ReportResponse[]> {
    return this.reportsService.findAll(query, user?.id);
  }

  @Get(':id')
  @UseGuards(OptionalJwtAuthGuard)
  findOne(
    @Param('id') id: string,
    @CurrentUser() user?: SafeUser,
  ): Promise<ReportResponse> {
    return this.reportsService.findOne(id, user?.id);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  create(
    @Body() dto: CreateReportDto,
    @CurrentUser() user: SafeUser,
  ): Promise<ReportResponse> {
    return this.reportsService.create(dto, user.id);
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard)
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateReportStatusDto,
    @CurrentUser() user: SafeUser,
  ): Promise<ReportResponse> {
    return this.reportsService.updateStatus(id, dto, user);
  }

  @Post(':id/vote')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  vote(
    @Param('id') id: string,
    @Body() dto: VoteReportDto,
    @CurrentUser() user: SafeUser,
  ): Promise<ReportResponse> {
    return this.reportsService.vote(id, dto, user.id);
  }
}
