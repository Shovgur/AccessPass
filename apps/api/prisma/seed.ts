import { hashPassword } from "../src/auth.js";
import { prisma } from "../src/db.js";
import { env } from "../src/env.js";
import { piiPurgeDate } from "../src/retention.js";
import { todayInZone, zonedLocalToUtc } from "../src/time.js";

async function upsertComplex(name: string, address: string) {
  const existing = await prisma.residentialComplex.findFirst({ where: { name } });
  if (existing) return existing;
  return prisma.residentialComplex.create({
    data: { name, address, timezone: "Europe/Moscow" },
  });
}

async function upsertUser(input: {
  email: string;
  password: string;
  name: string;
  role: "RESIDENT" | "SECURITY";
  apartment?: string;
  complexId: string;
}) {
  const passwordHash = await hashPassword(input.password);
  return prisma.user.upsert({
    where: { email: input.email },
    update: {
      passwordHash,
      name: input.name,
      role: input.role,
      apartment: input.apartment ?? null,
      complexId: input.complexId,
      isActive: true,
    },
    create: {
      email: input.email,
      passwordHash,
      name: input.name,
      role: input.role,
      apartment: input.apartment ?? null,
      complexId: input.complexId,
    },
  });
}

async function main() {
  const north = await upsertComplex("ЖК «Северный двор»", "Москва, ул. Полярная, 12");
  const south = await upsertComplex("ЖК «Южный парк»", "Москва, ул. Ясеневая, 4");

  const resident = await upsertUser({
    email: "resident@severny.demo",
    password: env.demoResidentPassword,
    name: "Анна Соколова",
    role: "RESIDENT",
    apartment: "84",
    complexId: north.id,
  });
  await upsertUser({
    email: "security@severny.demo",
    password: env.demoSecurityPassword,
    name: "Игорь Белов",
    role: "SECURITY",
    complexId: north.id,
  });
  await upsertUser({
    email: "resident@yuzhny.demo",
    password: env.demoResidentPassword,
    name: "Павел Орлов",
    role: "RESIDENT",
    apartment: "17",
    complexId: south.id,
  });
  await upsertUser({
    email: "security@yuzhny.demo",
    password: env.demoSecurityPassword,
    name: "Мария Крылова",
    role: "SECURITY",
    complexId: south.id,
  });

  const today = todayInZone("Europe/Moscow");
  const existing = await prisma.pass.findFirst({
    where: { residentId: resident.id, guestName: "Служба доставки Лавка" },
  });
  if (!existing) {
    const windowStart = zonedLocalToUtc(today, "15:00", "Europe/Moscow");
    const windowEnd = zonedLocalToUtc(today, "16:00", "Europe/Moscow");
    await prisma.pass.create({
      data: {
        number: "П-100001",
        complexId: north.id,
        residentId: resident.id,
        type: "DELIVERY",
        accessMode: "WALK",
        visitDate: today,
        windowStart,
        windowEnd,
        guestName: "Служба доставки Лавка",
        comment: "Оставить у консьержа, если никого нет",
        piiPurgeAt: piiPurgeDate(windowEnd),
      },
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error instanceof Error ? error.message : "seed_failed");
    await prisma.$disconnect();
    process.exit(1);
  });
