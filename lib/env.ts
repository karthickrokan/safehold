/** Server configuration. Secrets come only from environment variables (.env.local or Vercel). */

export class ConfigError extends Error {}

export function requireEnv(name: string, minLength = 1): string {
  const v = process.env[name];
  if (!v || v.length < minLength) throw new ConfigError(`Server is not configured yet: ${name} is missing.`);
  return v;
}

export const demoMode = (): boolean => process.env.DEMO_MODE === "true";
export const isProduction = (): boolean => process.env.NODE_ENV === "production";
export const telegramConfigured = (): boolean => !!process.env.TELEGRAM_BOT_TOKEN && !!process.env.TELEGRAM_WEBHOOK_SECRET;
