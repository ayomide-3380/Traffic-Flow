export const DEMO_USER_EMAIL = 'demo@trafficflow.invalid';
export const DEMO_USER_NAME = 'TrafficFlow Demo';
export const DEMO_FILL_TARGET = 5;
export const DEFAULT_REPORT_TTL_HOURS = 24;
export const DEMO_READONLY_MESSAGE = 'This is a sample report.';

interface EnvReader {
  get<T = string>(key: string): T | undefined;
}

export function getReportTtlHours(config?: EnvReader): number {
  const raw = config?.get<string>('REPORT_TTL_HOURS') ?? process.env.REPORT_TTL_HOURS;
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return DEFAULT_REPORT_TTL_HOURS;
  }

  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_REPORT_TTL_HOURS;
  }

  return parsed;
}

export function getReportCutoffDate(
  now: Date = new Date(),
  ttlHours: number = getReportTtlHours(),
): Date {
  return new Date(now.getTime() - ttlHours * 60 * 60 * 1000);
}

export function isReportExpired(
  report: { isDemo: boolean; createdAt: Date },
  cutoff: Date,
): boolean {
  return !report.isDemo && report.createdAt.getTime() < cutoff.getTime();
}
