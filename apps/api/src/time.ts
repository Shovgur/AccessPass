export function zonedLocalToUtc(date: string, time: string, timeZone: string): Date {
  const target = `${date}T${time}:00`;
  let utc = Date.parse(`${target}Z`);
  for (let i = 0; i < 3; i += 1) {
    const parts = tzParts(new Date(utc), timeZone);
    const asIfUtc = Date.parse(`${parts}Z`);
    utc += Date.parse(`${target}Z`) - asIfUtc;
  }
  return new Date(utc);
}

function tzParts(date: Date, timeZone: string): string {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const map = Object.fromEntries(fmt.formatToParts(date).map((part) => [part.type, part.value]));
  return `${map.year}-${map.month}-${map.day}T${map.hour}:${map.minute}:${map.second}`;
}

export function formatTimeInZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

export function formatDateInZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function todayInZone(timeZone: string, now = new Date()): string {
  return formatDateInZone(now, timeZone);
}

export function addDaysIso(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return next.toISOString().slice(0, 10);
}
