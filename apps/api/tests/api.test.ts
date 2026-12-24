import "./setup";
import { execSync } from "node:child_process";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { hashPassword } from "../src/auth.js";
import { prisma } from "../src/db.js";
import { todayInZone, zonedLocalToUtc } from "../src/time.js";

const app = createApp();

async function resetDb() {
  await prisma.notificationDelivery.deleteMany();
  await prisma.notificationEvent.deleteMany();
  await prisma.pushSubscription.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.pass.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();
  await prisma.residentialComplex.deleteMany();
}

async function seedUsers() {
  const north = await prisma.residentialComplex.create({
    data: { name: "Север", address: "Адрес 1", timezone: "Europe/Moscow" },
  });
  const south = await prisma.residentialComplex.create({
    data: { name: "Юг", address: "Адрес 2", timezone: "Europe/Moscow" },
  });
  const passwordHash = await hashPassword("DemoPass123!");
  const resident = await prisma.user.create({
    data: {
      email: "resident@north.test",
      passwordHash,
      name: "Житель Север",
      role: "RESIDENT",
      apartment: "10",
      complexId: north.id,
    },
  });
  const security = await prisma.user.create({
    data: {
      email: "security@north.test",
      passwordHash,
      name: "Охрана Север",
      role: "SECURITY",
      complexId: north.id,
    },
  });
  const otherResident = await prisma.user.create({
    data: {
      email: "resident@south.test",
      passwordHash,
      name: "Житель Юг",
      role: "RESIDENT",
      apartment: "3",
      complexId: south.id,
    },
  });
  const otherSecurity = await prisma.user.create({
    data: {
      email: "security@south.test",
      passwordHash,
      name: "Охрана Юг",
      role: "SECURITY",
      complexId: south.id,
    },
  });
  return { north, south, resident, security, otherResident, otherSecurity };
}

async function login(email: string) {
  const response = await request(app).post("/api/auth/login").send({
    email,
    password: "DemoPass123!",
  });
  expect(response.status).toBe(200);
  return response.body.token as string;
}

function passPayload(overrides: Record<string, unknown> = {}) {
  const today = todayInZone("Europe/Moscow");
  return {
    type: "DELIVERY",
    accessMode: "WALK",
    visitDate: today,
    startTime: "00:00",
    endTime: "23:59",
    guestName: "Служба доставки",
    ...overrides,
  };
}

beforeAll(() => {
  execSync("npx prisma migrate deploy", {
    cwd: new URL("..", import.meta.url).pathname,
    env: process.env,
    stdio: "inherit",
  });
});

beforeEach(async () => {
  await resetDb();
  await seedUsers();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("auth and isolation", () => {
  it("rejects a resident from security endpoints", async () => {
    const token = await login("resident@north.test");
    const response = await request(app)
      .get("/api/security/passes")
      .set("Authorization", `Bearer ${token}`);
    expect(response.status).toBe(403);
  });

  it("hides another complex pass from security", async () => {
    const residentToken = await login("resident@north.test");
    const created = await request(app)
      .post("/api/passes")
      .set("Authorization", `Bearer ${residentToken}`)
      .send(passPayload());
    expect(created.status).toBe(201);

    const otherToken = await login("security@south.test");
    const list = await request(app)
      .get("/api/security/passes?scope=today")
      .set("Authorization", `Bearer ${otherToken}`);
    expect(list.status).toBe(200);
    expect(list.body.passes).toHaveLength(0);

    const detail = await request(app)
      .get(`/api/security/passes/${created.body.pass.id}`)
      .set("Authorization", `Bearer ${otherToken}`);
    expect(detail.status).toBe(404);
  });
});

describe("pass lifecycle", () => {
  it("lets a resident create a pass that security can see and admit once", async () => {
    const residentToken = await login("resident@north.test");
    const created = await request(app)
      .post("/api/passes")
      .set("Authorization", `Bearer ${residentToken}`)
      .send(passPayload({ guestName: "Курьер Яндекс", type: "COURIER" }));
    expect(created.status).toBe(201);

    const securityToken = await login("security@north.test");
    const list = await request(app)
      .get("/api/security/passes?scope=today")
      .set("Authorization", `Bearer ${securityToken}`);
    expect(list.body.passes.some((pass: { id: string }) => pass.id === created.body.pass.id)).toBe(true);

    const admitted = await request(app)
      .post(`/api/security/passes/${created.body.pass.id}/admit`)
      .set("Authorization", `Bearer ${securityToken}`)
      .send({});
    expect(admitted.status).toBe(200);
    expect(admitted.body.pass.status).toBe("USED");
    expect(admitted.body.pass.decidedAt).toBeTruthy();

    const again = await request(app)
      .post(`/api/security/passes/${created.body.pass.id}/admit`)
      .set("Authorization", `Bearer ${securityToken}`)
      .send({});
    expect(again.status).toBe(409);
  });

  it("reflects updates and cancellation for security", async () => {
    const residentToken = await login("resident@north.test");
    const created = await request(app)
      .post("/api/passes")
      .set("Authorization", `Bearer ${residentToken}`)
      .send(passPayload());
    const passId = created.body.pass.id as string;

    const updated = await request(app)
      .patch(`/api/passes/${passId}`)
      .set("Authorization", `Bearer ${residentToken}`)
      .send(passPayload({ guestName: "Новая служба", startTime: "00:00", endTime: "23:50" }));
    expect(updated.status).toBe(200);
    expect(updated.body.pass.guestName).toBe("Новая служба");

    const cancelled = await request(app)
      .post(`/api/passes/${passId}/cancel`)
      .set("Authorization", `Bearer ${residentToken}`)
      .send({});
    expect(cancelled.body.pass.status).toBe("CANCELLED");

    const securityToken = await login("security@north.test");
    const admit = await request(app)
      .post(`/api/security/passes/${passId}/admit`)
      .set("Authorization", `Bearer ${securityToken}`)
      .send({});
    expect(admit.status).toBe(409);

    const history = await request(app)
      .get("/api/security/passes?scope=history")
      .set("Authorization", `Bearer ${securityToken}`);
    expect(history.body.passes[0].status).toBe("CANCELLED");
  });

  it("does not admit an expired pass", async () => {
    const resident = await prisma.user.findUniqueOrThrow({ where: { email: "resident@north.test" } });
    const today = todayInZone("Europe/Moscow");
    const windowStart = zonedLocalToUtc(today, "00:00", "Europe/Moscow");
    const windowEnd = new Date(Date.now() - 60_000);
    const pass = await prisma.pass.create({
      data: {
        number: "П-EXPIRED",
        complexId: resident.complexId,
        residentId: resident.id,
        type: "GUEST",
        accessMode: "WALK",
        visitDate: today,
        windowStart,
        windowEnd,
        guestName: "Гость",
        piiPurgeAt: new Date(Date.now() + 86400000),
      },
    });

    const securityToken = await login("security@north.test");
    const admit = await request(app)
      .post(`/api/security/passes/${pass.id}/admit`)
      .set("Authorization", `Bearer ${securityToken}`)
      .send({});
    expect(admit.status).toBe(409);

    const detail = await request(app)
      .get(`/api/security/passes/${pass.id}`)
      .set("Authorization", `Bearer ${securityToken}`);
    expect(detail.body.pass.status).toBe("EXPIRED");
  });

  it("stores notification events without treating them as read", async () => {
    const residentToken = await login("resident@north.test");
    const created = await request(app)
      .post("/api/passes")
      .set("Authorization", `Bearer ${residentToken}`)
      .send(passPayload());
    expect(created.status).toBe(201);
    const events = await prisma.notificationEvent.findMany();
    expect(events).toHaveLength(1);
    expect(events[0].title).toBe("Новый пропуск");
    expect(events[0].body).not.toContain("Служба доставки");
  });
});
