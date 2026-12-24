import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, "../.env") });
dotenv.config({ path: path.resolve(here, "../../../.env") });

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing environment variable ${name}`);
  }
  return value;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: Number(process.env.PORT ?? 4310),
  databaseUrl: required("DATABASE_URL", "postgresql://accesspass:accesspass_dev@127.0.0.1:5432/accesspass"),
  appOrigin: process.env.APP_ORIGIN ?? "http://127.0.0.1:4311",
  sessionTtlHours: Number(process.env.SESSION_TTL_HOURS ?? 168),
  piiRetentionDays: Number(process.env.PII_RETENTION_DAYS ?? 90),
  loginWindowMs: Number(process.env.LOGIN_RATE_LIMIT_WINDOW_MS ?? 900000),
  loginMax: Number(process.env.LOGIN_RATE_LIMIT_MAX ?? 10),
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY ?? "",
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY ?? "",
  vapidSubject: process.env.VAPID_SUBJECT ?? "mailto:admin@example.com",
  demoResidentPassword: process.env.DEMO_RESIDENT_PASSWORD ?? "DemoPass123!",
  demoSecurityPassword: process.env.DEMO_SECURITY_PASSWORD ?? "DemoPass123!",
};

export const isProd = env.nodeEnv === "production";
