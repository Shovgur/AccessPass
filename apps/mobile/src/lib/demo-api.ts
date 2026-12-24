import {
  canResidentModify,
  canSecurityDecide,
  effectiveStatus,
  passWriteSchema,
  type PassDto,
  type PublicUser,
} from "@accesspass/shared";
import { getItem, setItem } from "@/platform/session-store";

const STORE_KEY = "accesspass.demo.db";

type DemoUser = PublicUser & { password: string };

type DemoPass = PassDto & {
  residentId: string;
  complexId: string;
};

type DemoDb = {
  users: DemoUser[];
  passes: DemoPass[];
};

function httpError(status: number, message: string) {
  const error = new Error(message) as Error & { status: number };
  error.status = status;
  return error;
}

function todayMoscow() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function moscowWindow(date: string, time: string) {
  return new Date(`${date}T${time}:00+03:00`).toISOString();
}

function seed(): DemoDb {
  const today = todayMoscow();
  const north = {
    id: "complex-north",
    name: "ЖК «Северный двор»",
    address: "Москва, ул. Полярная, 12",
    timezone: "Europe/Moscow",
  };
  const south = {
    id: "complex-south",
    name: "ЖК «Южный парк»",
    address: "Москва, ул. Ясеневая, 4",
    timezone: "Europe/Moscow",
  };
  const resident: DemoUser = {
    id: "user-resident-north",
    email: "resident@severny.demo",
    password: "DemoPass123!",
    name: "Анна Соколова",
    role: "RESIDENT",
    apartment: "84",
    complex: north,
  };
  const security: DemoUser = {
    id: "user-security-north",
    email: "security@severny.demo",
    password: "DemoPass123!",
    name: "Игорь Белов",
    role: "SECURITY",
    apartment: null,
    complex: north,
  };
  const otherResident: DemoUser = {
    id: "user-resident-south",
    email: "resident@yuzhny.demo",
    password: "DemoPass123!",
    name: "Павел Орлов",
    role: "RESIDENT",
    apartment: "17",
    complex: south,
  };
  const otherSecurity: DemoUser = {
    id: "user-security-south",
    email: "security@yuzhny.demo",
    password: "DemoPass123!",
    name: "Мария Крылова",
    role: "SECURITY",
    apartment: null,
    complex: south,
  };

  return {
    users: [resident, security, otherResident, otherSecurity],
    passes: [
      {
        id: "pass-demo-1",
        number: "П-100001",
        type: "DELIVERY",
        accessMode: "WALK",
        visitDate: today,
        windowStart: moscowWindow(today, "00:00"),
        windowEnd: moscowWindow(today, "23:59"),
        guestName: "Служба доставки Лавка",
        vehiclePlate: null,
        orderUrl: null,
        comment: "Оставить у консьержа, если никого нет",
        status: "ACTIVE",
        decidedAt: null,
        decisionNote: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        resident: { name: resident.name, apartment: resident.apartment },
        complex: { name: north.name, address: north.address },
        decidedBy: null,
        residentId: resident.id,
        complexId: north.id,
      },
    ],
  };
}

async function loadDb(): Promise<DemoDb> {
  const raw = await getItem(STORE_KEY);
  if (!raw) {
    const db = seed();
    await saveDb(db);
    return db;
  }
  return JSON.parse(raw) as DemoDb;
}

async function saveDb(db: DemoDb) {
  await setItem(STORE_KEY, JSON.stringify(db));
}

function publicUser(user: DemoUser): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    apartment: user.apartment,
    complex: user.complex,
  };
}

function refreshPass(pass: DemoPass): DemoPass {
  return {
    ...pass,
    status: effectiveStatus(
      {
        status: pass.status,
        windowStart: new Date(pass.windowStart),
        windowEnd: new Date(pass.windowEnd),
      },
      new Date(),
    ),
  };
}

async function currentUser(): Promise<DemoUser> {
  const token = await getItem("accesspass.token");
  const db = await loadDb();
  const user = db.users.find((item) => token === `demo:${item.id}`);
  if (!user) throw httpError(401, "Нужна авторизация");
  return user;
}

function toDto(pass: DemoPass): PassDto {
  const fresh = refreshPass(pass);
  const { residentId: _residentId, complexId: _complexId, ...dto } = fresh;
  return dto;
}

function matchesQuery(pass: DemoPass, q?: string) {
  if (!q?.trim()) return true;
  const needle = q.trim().toLowerCase();
  return [pass.guestName, pass.vehiclePlate ?? "", pass.number].some((value) =>
    value.toLowerCase().includes(needle),
  );
}

export const demoApi = {
  async login(email: string, password: string) {
    const db = await loadDb();
    const user = db.users.find((item) => item.email === email.toLowerCase() && item.password === password);
    if (!user) throw httpError(401, "Неверный email или пароль");
    return { token: `demo:${user.id}`, user: publicUser(user) };
  },

  async logout() {
    return { ok: true };
  },

  async me() {
    return { user: publicUser(await currentUser()) };
  },

  async residentPasses(scope: "upcoming" | "history") {
    const user = await currentUser();
    const db = await loadDb();
    const now = Date.now();
    const passes = db.passes
      .filter((pass) => pass.residentId === user.id)
      .map(refreshPass)
      .filter((pass) =>
        scope === "upcoming"
          ? pass.status === "ACTIVE" && new Date(pass.windowEnd).getTime() >= now
          : pass.status !== "ACTIVE" || new Date(pass.windowEnd).getTime() < now,
      )
      .sort((a, b) =>
        scope === "upcoming"
          ? a.windowStart.localeCompare(b.windowStart)
          : b.windowStart.localeCompare(a.windowStart),
      )
      .map(toDto);
    return { passes };
  },

  async residentPass(id: string) {
    const user = await currentUser();
    const db = await loadDb();
    const pass = db.passes.find((item) => item.id === id && item.residentId === user.id);
    if (!pass) throw httpError(404, "Пропуск не найден");
    return { pass: toDto(pass) };
  },

  async createPass(body: unknown) {
    const user = await currentUser();
    if (user.role !== "RESIDENT") throw httpError(403, "Недостаточно прав");
    const input = passWriteSchema.parse(body);
    const db = await loadDb();
    const pass: DemoPass = {
      id: `pass-${Date.now()}`,
      number: `П-${Math.floor(100000 + Math.random() * 900000)}`,
      type: input.type,
      accessMode: input.accessMode,
      visitDate: input.visitDate,
      windowStart: moscowWindow(input.visitDate, input.startTime),
      windowEnd: moscowWindow(input.visitDate, input.endTime),
      guestName: input.guestName,
      vehiclePlate: input.accessMode === "CAR" ? input.vehiclePlate?.toUpperCase() ?? null : null,
      orderUrl: input.orderUrl || null,
      comment: input.comment || null,
      status: "ACTIVE",
      decidedAt: null,
      decisionNote: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      resident: { name: user.name, apartment: user.apartment },
      complex: { name: user.complex.name, address: user.complex.address },
      decidedBy: null,
      residentId: user.id,
      complexId: user.complex.id,
    };
    db.passes.unshift(pass);
    await saveDb(db);
    return { pass: toDto(pass) };
  },

  async updatePass(id: string, body: unknown) {
    const user = await currentUser();
    const input = passWriteSchema.parse(body);
    const db = await loadDb();
    const pass = db.passes.find((item) => item.id === id && item.residentId === user.id);
    if (!pass) throw httpError(404, "Пропуск не найден");
    if (!canResidentModify({ status: pass.status, windowStart: new Date(pass.windowStart), windowEnd: new Date(pass.windowEnd) }, new Date())) {
      throw httpError(409, "Изменить можно только неиспользованный активный пропуск");
    }
    pass.type = input.type;
    pass.accessMode = input.accessMode;
    pass.visitDate = input.visitDate;
    pass.windowStart = moscowWindow(input.visitDate, input.startTime);
    pass.windowEnd = moscowWindow(input.visitDate, input.endTime);
    pass.guestName = input.guestName;
    pass.vehiclePlate = input.accessMode === "CAR" ? input.vehiclePlate?.toUpperCase() ?? null : null;
    pass.orderUrl = input.orderUrl || null;
    pass.comment = input.comment || null;
    pass.updatedAt = new Date().toISOString();
    await saveDb(db);
    return { pass: toDto(pass) };
  },

  async cancelPass(id: string) {
    const user = await currentUser();
    const db = await loadDb();
    const pass = db.passes.find((item) => item.id === id && item.residentId === user.id);
    if (!pass) throw httpError(404, "Пропуск не найден");
    if (!canResidentModify({ status: pass.status, windowStart: new Date(pass.windowStart), windowEnd: new Date(pass.windowEnd) }, new Date())) {
      throw httpError(409, "Отменить можно только неиспользованный активный пропуск");
    }
    pass.status = "CANCELLED";
    pass.updatedAt = new Date().toISOString();
    await saveDb(db);
    return { pass: toDto(pass) };
  },

  async securityPasses(scope: "today" | "upcoming" | "history", q?: string) {
    const user = await currentUser();
    if (user.role !== "SECURITY") throw httpError(403, "Недостаточно прав");
    const db = await loadDb();
    const today = todayMoscow();
    const now = Date.now();
    const passes = db.passes
      .filter((pass) => pass.complexId === user.complex.id)
      .map(refreshPass)
      .filter((pass) => matchesQuery(pass, q))
      .filter((pass) => {
        if (scope === "today") return pass.visitDate === today && pass.status === "ACTIVE";
        if (scope === "upcoming") return pass.status === "ACTIVE" && new Date(pass.windowEnd).getTime() >= now;
        return pass.status !== "ACTIVE" || new Date(pass.windowEnd).getTime() < now;
      })
      .sort((a, b) =>
        scope === "history" ? b.windowStart.localeCompare(a.windowStart) : a.windowStart.localeCompare(b.windowStart),
      )
      .map(toDto);
    return { passes };
  },

  async securityPass(id: string) {
    const user = await currentUser();
    const db = await loadDb();
    const pass = db.passes.find((item) => item.id === id && item.complexId === user.complex.id);
    if (!pass) throw httpError(404, "Пропуск не найден");
    return { pass: toDto(pass) };
  },

  async decide(id: string, decision: "USED" | "REJECTED") {
    const user = await currentUser();
    if (user.role !== "SECURITY") throw httpError(403, "Недостаточно прав");
    const db = await loadDb();
    const pass = db.passes.find((item) => item.id === id && item.complexId === user.complex.id);
    if (!pass) throw httpError(404, "Пропуск не найден");
    const check = canSecurityDecide(
      { status: pass.status, windowStart: new Date(pass.windowStart), windowEnd: new Date(pass.windowEnd) },
      new Date(),
    );
    if (!check.ok) throw httpError(409, check.reason ?? "Пропуск нельзя использовать");
    pass.status = decision;
    pass.decidedAt = new Date().toISOString();
    pass.decidedBy = { name: user.name };
    pass.updatedAt = new Date().toISOString();
    await saveDb(db);
    return { pass: toDto(pass) };
  },
};
