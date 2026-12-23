export function validateEnv(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const required = ['DATABASE_URL', 'JWT_SECRET'] as const;
  const missing = required.filter((key) => {
    const value = config[key];
    return typeof value !== 'string' || value.trim().length === 0;
  });

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(', ')}. Check your .env or host environment settings.`,
    );
  }

  if (
    typeof config.DIRECT_URL !== 'string' ||
    config.DIRECT_URL.trim().length === 0
  ) {
    const dbUrl = config.DATABASE_URL as string;
    config.DIRECT_URL = dbUrl;
    process.env.DIRECT_URL = dbUrl;
  }

  return config;
}
