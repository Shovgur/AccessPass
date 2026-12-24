import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import type { Request, Response, NextFunction } from "express";
import type { Role, User } from "@prisma/client";
import { prisma } from "./db.js";
import { env } from "./env.js";

export type AuthedUser = User & {
  complex: { id: string; name: string; address: string; timezone: string };
};

declare global {
  namespace Express {
    interface Request {
      user?: AuthedUser;
      sessionId?: string;
    }
  }
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string): Promise<string> {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + env.sessionTtlHours * 60 * 60 * 1000);
  await prisma.session.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt,
    },
  });
  return token;
}

export async function destroySession(token: string | undefined): Promise<void> {
  if (!token) return;
  await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}

function readToken(req: Request): string | undefined {
  const header = req.header("authorization");
  if (header?.startsWith("Bearer ")) {
    return header.slice(7).trim();
  }
  return undefined;
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const token = readToken(req);
    if (!token) {
      res.status(401).json({ error: "Нужна авторизация" });
      return;
    }
    const session = await prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: { include: { complex: true } } },
    });
    if (!session || session.expiresAt.getTime() < Date.now() || !session.user.isActive) {
      res.status(401).json({ error: "Сессия недействительна" });
      return;
    }
    req.user = session.user;
    req.sessionId = session.id;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(role: Role) {
  return (req: Request, res: Response, NextFunction: NextFunction) => {
    if (!req.user || req.user.role !== role) {
      res.status(403).json({ error: "Недостаточно прав" });
      return;
    }
    NextFunction();
  };
}

export function currentToken(req: Request): string | undefined {
  return readToken(req);
}
