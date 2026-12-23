import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';

export const DEFAULT_CORS_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:4173',
];

export function getCorsOrigins(): string[] {
  const raw = process.env.CORS_ORIGIN;
  const configured = raw
    ? raw
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
    : [];

  if (configured.length === 0) {
    return DEFAULT_CORS_ORIGINS;
  }

  if (process.env.NODE_ENV !== 'production') {
    return Array.from(new Set([...configured, ...DEFAULT_CORS_ORIGINS]));
  }

  return configured;
}

export function getCorsOptions(): CorsOptions {
  return {
    origin: (requestOrigin, callback) => {
      if (!requestOrigin) {
        callback(null, true);
        return;
      }

      const allowed = getCorsOrigins();
      callback(null, allowed.includes(requestOrigin));
    },
    credentials: true,
  };
}
