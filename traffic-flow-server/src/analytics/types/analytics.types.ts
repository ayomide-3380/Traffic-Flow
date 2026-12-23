import type { IncidentType, ReportStatus, Severity } from '@prisma/client';

export interface AnalyticsSummary {
  totalReports: number;
  activeIncidents: number;
  monitoringIncidents: number;
  resolvedIncidents: number;
  severeCount: number;
  totalUsers: number;
  totalComments: number;
  resolutionRate: number;
}

export interface TypeBreakdownItem {
  type: IncidentType;
  count: number;
  percentage: number;
}

export interface SeverityBreakdownItem {
  severity: Severity;
  count: number;
  percentage: number;
}

export interface StatusBreakdownItem {
  status: ReportStatus;
  count: number;
  percentage: number;
}

export interface DailyReportPoint {
  date: string;
  day: string;
  count: number;
}

export interface HourlyReportPoint {
  hour: string;
  hour24: number;
  count: number;
}

export interface TopLocationItem {
  location: string;
  count: number;
}

export interface LiveIncidentFocusItem {
  id: string;
  type: IncidentType;
  severity: Severity;
  status: ReportStatus;
  title: string;
  location: string;
  delay: string;
  latitude: number | null;
  longitude: number | null;
  createdAt: Date;
}

export interface AnalyticsResponse {
  summary: AnalyticsSummary;
  byType: TypeBreakdownItem[];
  bySeverity: SeverityBreakdownItem[];
  byStatus: StatusBreakdownItem[];
  reportsPerDay: DailyReportPoint[];
  peakHours: HourlyReportPoint[];
  topDay: string | null;
  topLocations: TopLocationItem[];
  recentActiveIncidents: LiveIncidentFocusItem[];
}
