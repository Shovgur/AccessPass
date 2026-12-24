import { hashPassword } from "../auth.js";
import { prisma } from "../db.js";

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

function usage() {
  console.log(`Выдача учётной записи для пилота.

Создать ЖК:
  npm run issue-account -- --complex-name "ЖК Пример" --complex-address "Город, улица, дом"

Создать пользователя:
  npm run issue-account -- --email user@example.com --password '********' --name "Имя" --role RESIDENT --complex-name "ЖК Пример" --apartment 12
  npm run issue-account -- --email guard@example.com --password '********' --name "Имя" --role SECURITY --complex-name "ЖК Пример"

Роль SECURITY нельзя получить через приложение. Её выдаёт только этот скрипт.
`);
}

async function main() {
  if (process.argv.includes("--help") || process.argv.length <= 2) {
    usage();
    return;
  }

  const complexName = arg("complex-name");
  const complexAddress = arg("complex-address");
  const email = arg("email")?.toLowerCase();
  const password = arg("password");
  const name = arg("name");
  const role = arg("role");
  const apartment = arg("apartment");

  if (!complexName) {
    throw new Error("Укажите --complex-name");
  }

  let complex = await prisma.residentialComplex.findFirst({ where: { name: complexName } });
  if (!complex) {
    if (!complexAddress) {
      throw new Error("Для нового ЖК укажите --complex-address");
    }
    complex = await prisma.residentialComplex.create({
      data: { name: complexName, address: complexAddress, timezone: "Europe/Moscow" },
    });
    console.log(`Создан ЖК: ${complex.name}`);
  }

  if (!email) {
    return;
  }
  if (!password || password.length < 8 || !name || (role !== "RESIDENT" && role !== "SECURITY")) {
    throw new Error("Для пользователя нужны --email, --password, --name и --role RESIDENT|SECURITY");
  }
  if (role === "RESIDENT" && !apartment) {
    throw new Error("Для жителя укажите --apartment");
  }

  const passwordHash = await hashPassword(password);
  const user = await prisma.user.upsert({
    where: { email },
    update: {
      passwordHash,
      name,
      role,
      apartment: apartment ?? null,
      complexId: complex.id,
      isActive: true,
    },
    create: {
      email,
      passwordHash,
      name,
      role,
      apartment: apartment ?? null,
      complexId: complex.id,
    },
  });
  console.log(`Учётная запись готова: ${user.email} (${user.role})`);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error instanceof Error ? error.message : "issue_failed");
    await prisma.$disconnect();
    process.exit(1);
  });
