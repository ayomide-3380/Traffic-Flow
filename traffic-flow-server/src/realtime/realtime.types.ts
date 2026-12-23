import type { ReportStatus } from '@prisma/client';
import type { CommentResponse } from '../comments/types/comment.types';
import type { ReportResponse } from '../reports/types/report.types';

export const REALTIME_EVENTS = {
  REPORT_CREATED: 'report:created',
  REPORT_UPDATED: 'report:updated',
  REPORT_DELETED: 'report:deleted',
  COMMENT_CREATED: 'comment:created',
  PRESENCE_COUNT: 'presence:count',
} as const;

export interface ReportDeletedPayload {
  ids: string[];
}

export type ReportCreatedPayload = ReportResponse;

export interface ReportUpdatedPayload {
  id: string;
  upvotes: number;
  status: ReportStatus;
  delay: string;
  verified: number;
}

export interface CommentCreatedPayload extends CommentResponse {
  reportId: string;
  commentCount: number;
}

export interface PresenceCountPayload {
  count: number;
}
