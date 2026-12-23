import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { ReportsCleanupService } from './reports-cleanup.service';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({
  imports: [AuthModule, RealtimeModule],
  controllers: [ReportsController],
  providers: [ReportsService, ReportsCleanupService],
  exports: [ReportsService],
})
export class ReportsModule {}
