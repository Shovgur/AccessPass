import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { loginSchema, pushSubscribeSchema, pushUnsubscribeSchema, passDecisionSchema } from "@accesspass/shared";
import { ZodError } from "zod";
import {
  createSession,
  currentToken,
  destroySession,
  requireAuth,
  requireRole,
  verifyPassword,
} from "./auth.js";
import { writeAudit } from "./audit.js";
import { prisma } from "./db.js";
import { env } from "./env.js";
import { logger } from "./logger.js";
import {
  cancelResidentPass,
  createResidentPass,
  decidePass,
  getResidentPass,
  getSecurityPass,
  listResidentPasses,
  listSecurityPasses,
  updateResidentPass,
} from "./pass-service.js";
import { vapidConfigured } from "./notifications/web-push-channel.js";

function publicUser(user: NonNullable<express.Request["user"]>) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    apartment: user.apartment,
    complex: {
      id: user.complex.id,
      name: user.complex.name,
      address: user.complex.address,
      timezone: user.complex.timezone,
    },
  };
}

function asyncHandler(
  handler: (req: express.Request, res: express.Response) => Promise<void>,
) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    handler(req, res).catch(next);
  };
}

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: [env.appOrigin, "http://localhost:4311", "http://127.0.0.1:4311"],
      credentials: false,
    }),
  );
  app.use(express.json({ limit: "32kb" }));

  app.use((req, res, next) => {
    const site = req.header("sec-fetch-site");
    if (req.method !== "GET" && req.method !== "HEAD" && req.method !== "OPTIONS") {
      // The PWA and API can run on different local ports, so browsers send
      // same-site rather than same-origin. Cross-site writes stay blocked.
      if (site && site !== "same-origin" && site !== "same-site" && site !== "none") {
        res.status(403).json({ error: "Запрос отклонён" });
        return;
      }
    }
    next();
  });

  const loginLimiter = rateLimit({
    windowMs: env.loginWindowMs,
    max: env.loginMax,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Слишком много попыток входа. Попробуйте позже." },
  });

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, pushConfigured: vapidConfigured() });
  });

  app.post(
    "/api/auth/login",
    loginLimiter,
    asyncHandler(async (req, res) => {
      const input = loginSchema.parse(req.body);
      const user = await prisma.user.findUnique({
        where: { email: input.email.toLowerCase() },
        include: { complex: true },
      });
      const dummy = "$2a$12$abcdefghijklmnopqrstuuJ8kFqKqKqKqKqKqKqKqKqKqKqKqKqKqK";
      const ok = user
        ? await verifyPassword(input.password, user.passwordHash)
        : await verifyPassword(input.password, dummy);
      if (!user || !ok || !user.isActive) {
        res.status(401).json({ error: "Неверный email или пароль" });
        return;
      }
      const token = await createSession(user.id);
      await writeAudit({
        complexId: user.complexId,
        actorId: user.id,
        action: "LOGIN",
        entity: "User",
        entityId: user.id,
      });
      res.json({ token, user: publicUser(user) });
    }),
  );

  app.post(
    "/api/auth/logout",
    requireAuth,
    asyncHandler(async (req, res) => {
      const endpoint = typeof req.body?.endpoint === "string" ? req.body.endpoint : undefined;
      if (endpoint && req.user) {
        await prisma.pushSubscription.deleteMany({
          where: { userId: req.user.id, endpoint },
        });
      } else if (req.user) {
        await prisma.pushSubscription.deleteMany({ where: { userId: req.user.id } });
      }
      await destroySession(currentToken(req));
      if (req.user) {
        await writeAudit({
          complexId: req.user.complexId,
          actorId: req.user.id,
          action: "LOGOUT",
          entity: "User",
          entityId: req.user.id,
        });
      }
      res.json({ ok: true });
    }),
  );

  app.get(
    "/api/auth/me",
    requireAuth,
    asyncHandler(async (req, res) => {
      res.json({ user: publicUser(req.user!) });
    }),
  );

  app.get(
    "/api/passes",
    requireAuth,
    requireRole("RESIDENT"),
    asyncHandler(async (req, res) => {
      const scope = req.query.scope === "history" ? "history" : "upcoming";
      res.json({ passes: await listResidentPasses(req.user!, scope) });
    }),
  );

  app.post(
    "/api/passes",
    requireAuth,
    requireRole("RESIDENT"),
    asyncHandler(async (req, res) => {
      const pass = await createResidentPass(req.user!, req.body);
      res.status(201).json({ pass });
    }),
  );

  app.get(
    "/api/passes/:id",
    requireAuth,
    requireRole("RESIDENT"),
    asyncHandler(async (req, res) => {
      res.json({ pass: await getResidentPass(req.user!, req.params.id) });
    }),
  );

  app.patch(
    "/api/passes/:id",
    requireAuth,
    requireRole("RESIDENT"),
    asyncHandler(async (req, res) => {
      res.json({ pass: await updateResidentPass(req.user!, req.params.id, req.body) });
    }),
  );

  app.post(
    "/api/passes/:id/cancel",
    requireAuth,
    requireRole("RESIDENT"),
    asyncHandler(async (req, res) => {
      res.json({ pass: await cancelResidentPass(req.user!, req.params.id) });
    }),
  );

  app.get(
    "/api/security/passes",
    requireAuth,
    requireRole("SECURITY"),
    asyncHandler(async (req, res) => {
      const scope =
        req.query.scope === "upcoming" || req.query.scope === "history" ? req.query.scope : "today";
      const q = typeof req.query.q === "string" ? req.query.q : undefined;
      res.json({ passes: await listSecurityPasses(req.user!, scope, q) });
    }),
  );

  app.get(
    "/api/security/passes/:id",
    requireAuth,
    requireRole("SECURITY"),
    asyncHandler(async (req, res) => {
      res.json({ pass: await getSecurityPass(req.user!, req.params.id) });
    }),
  );

  app.post(
    "/api/security/passes/:id/admit",
    requireAuth,
    requireRole("SECURITY"),
    asyncHandler(async (req, res) => {
      const input = passDecisionSchema.parse(req.body ?? {});
      res.json({ pass: await decidePass(req.user!, req.params.id, "USED", input.note) });
    }),
  );

  app.post(
    "/api/security/passes/:id/reject",
    requireAuth,
    requireRole("SECURITY"),
    asyncHandler(async (req, res) => {
      const input = passDecisionSchema.parse(req.body ?? {});
      res.json({ pass: await decidePass(req.user!, req.params.id, "REJECTED", input.note) });
    }),
  );

  app.get("/api/push/vapid-public-key", (_req, res) => {
    res.json({ publicKey: env.vapidPublicKey || null, configured: vapidConfigured() });
  });

  app.post(
    "/api/push/subscribe",
    requireAuth,
    requireRole("SECURITY"),
    asyncHandler(async (req, res) => {
      const input = pushSubscribeSchema.parse(req.body);
      await prisma.pushSubscription.upsert({
        where: { endpoint: input.endpoint },
        update: {
          userId: req.user!.id,
          p256dh: input.keys.p256dh,
          auth: input.keys.auth,
          lastSeenAt: new Date(),
          userAgent: req.header("user-agent")?.slice(0, 200),
        },
        create: {
          userId: req.user!.id,
          endpoint: input.endpoint,
          p256dh: input.keys.p256dh,
          auth: input.keys.auth,
          userAgent: req.header("user-agent")?.slice(0, 200),
        },
      });
      res.json({ ok: true });
    }),
  );

  app.delete(
    "/api/push/subscribe",
    requireAuth,
    asyncHandler(async (req, res) => {
      const input = pushUnsubscribeSchema.parse(req.body);
      await prisma.pushSubscription.deleteMany({
        where: { userId: req.user!.id, endpoint: input.endpoint },
      });
      res.json({ ok: true });
    }),
  );

  app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (error instanceof ZodError) {
      res.status(400).json({
        error: error.issues[0]?.message ?? "Проверьте заполнение формы",
        issues: error.issues.map((issue) => ({ path: issue.path, message: issue.message })),
      });
      return;
    }
    const status = typeof error === "object" && error && "status" in error ? Number((error as { status: number }).status) : 500;
    const message =
      status >= 400 && status < 500 && error instanceof Error ? error.message : "Внутренняя ошибка сервера";
    if (status >= 500) {
      logger.error("request_failed", { reason: error instanceof Error ? error.name : "unknown" });
    }
    res.status(status || 500).json({ error: message });
  });

  return app;
}
