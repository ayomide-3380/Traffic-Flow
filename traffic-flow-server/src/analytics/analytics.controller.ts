import { Controller, Get } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import type { AnalyticsResponse } from './types/analytics.types';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get()
  getAnalytics(): Promise<AnalyticsResponse> {
    return this.analyticsService.getAnalytics();
  }
}
