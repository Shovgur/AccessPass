import { describe, expect, it } from "vitest";
import { canResidentModify, canSecurityDecide, effectiveStatus } from "./pass-rules.js";
import { passWriteSchema } from "./schemas.js";
import { buildPushCopy } from "./push-copy.js";

const start = new Date("2026-12-24T12:00:00.000Z");
const end = new Date("2026-12-24T13:00:00.000Z");

describe("pass rules", () => {
  it("marks an active pass as expired after the window", () => {
    expect(
      effectiveStatus(
        { status: "ACTIVE", windowStart: start, windowEnd: end },
        new Date("2026-12-24T13:00:01.000Z"),
      ),
    ).toBe("EXPIRED");
  });

  it("lets a resident edit only an unused active pass", () => {
    expect(
      canResidentModify(
        { status: "ACTIVE", windowStart: start, windowEnd: end },
        new Date("2026-12-24T12:10:00.000Z"),
      ),
    ).toBe(true);
    expect(
      canResidentModify(
        { status: "USED", windowStart: start, windowEnd: end },
        new Date("2026-12-24T12:10:00.000Z"),
      ),
    ).toBe(false);
  });

  it("blocks reuse, cancelled, rejected and out-of-window decisions", () => {
    const now = new Date("2026-12-24T12:30:00.000Z");
    expect(canSecurityDecide({ status: "USED", windowStart: start, windowEnd: end }, now).ok).toBe(false);
    expect(canSecurityDecide({ status: "CANCELLED", windowStart: start, windowEnd: end }, now).ok).toBe(false);
    expect(canSecurityDecide({ status: "REJECTED", windowStart: start, windowEnd: end }, now).ok).toBe(false);
    expect(
      canSecurityDecide(
        { status: "ACTIVE", windowStart: start, windowEnd: end },
        new Date("2026-12-24T11:00:00.000Z"),
      ).ok,
    ).toBe(false);
    expect(canSecurityDecide({ status: "ACTIVE", windowStart: start, windowEnd: end }, now).ok).toBe(true);
  });
});

describe("pass form", () => {
  it("requires a plate for car access", () => {
    const result = passWriteSchema.safeParse({
      type: "COURIER",
      accessMode: "CAR",
      visitDate: "2026-12-24",
      startTime: "15:00",
      endTime: "16:00",
      guestName: "Курьер",
    });
    expect(result.success).toBe(false);
  });

  it("rejects javascript URLs", () => {
    const result = passWriteSchema.safeParse({
      type: "DELIVERY",
      accessMode: "WALK",
      visitDate: "2026-12-24",
      startTime: "15:00",
      endTime: "16:00",
      guestName: "Ozon",
      orderUrl: "javascript:alert(1)",
    });
    expect(result.success).toBe(false);
  });
});

describe("push copy", () => {
  it("does not include personal data", () => {
    const copy = buildPushCopy({
      kind: "PASS_CREATED",
      type: "DELIVERY",
      startLabel: "15:00",
      endLabel: "16:00",
      isToday: true,
    });
    expect(copy.body).toContain("Сегодня с 15:00 до 16:00 ожидается доставка");
    expect(copy.body.toLowerCase()).not.toContain("иван");
    expect(copy.body).not.toMatch(/[АВЕКМНОРСТУХ]\d{3}/);
  });
});
