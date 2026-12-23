import type { IncidentType, ReportStatus, Severity } from '@prisma/client';

export interface ReportAuthor {
  id: string;
  name: string;
  avatar: string;
}

export interface ReportResponse {
  id: string;
  type: IncidentType;
  title: string;
  location: string;
  desc: string;
  latitude: number | null;
  longitude: number | null;
  affectedRoutes: string[];
  severity: Severity;
  status: ReportStatus;
  duration: string;
  delay: string;
  verified: number;
  upvotes: number;
  isDemo: boolean;
  userVote: 1 | -1 | 0;
  userSubmitted: boolean;
  commentCount: number;
  author: ReportAuthor | null;
  createdAt: Date;
  updatedAt: Date;
}
