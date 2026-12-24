import { z } from "zod";
import { ACCESS_MODES, PASS_TYPES } from "./types.js";

const timeHm = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Укажите время в формате ЧЧ:ММ");

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Укажите дату в формате ГГГГ-ММ-ДД");

export const loginSchema = z.object({
  email: z.string().trim().email("Укажите корректный email").max(200),
  password: z.string().min(8, "Пароль должен быть не короче 8 символов").max(200),
});

export const passWriteSchema = z
  .object({
    type: z.enum(PASS_TYPES),
    accessMode: z.enum(ACCESS_MODES),
    visitDate: isoDate,
    startTime: timeHm,
    endTime: timeHm,
    guestName: z
      .string()
      .trim()
      .min(2, "Укажите имя гостя или службу доставки")
      .max(120),
    vehiclePlate: z
      .string()
      .trim()
      .max(20)
      .optional()
      .or(z.literal("")),
    orderUrl: z
      .string()
      .trim()
      .max(500)
      .optional()
      .or(z.literal("")),
    comment: z.string().trim().max(500).optional().or(z.literal("")),
  })
  .superRefine((value, ctx) => {
    if (value.endTime <= value.startTime) {
      ctx.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "Время окончания должно быть позже времени начала",
      });
    }
    if (value.accessMode === "CAR") {
      const plate = (value.vehiclePlate ?? "").replace(/\s+/g, "");
      if (plate.length < 4) {
        ctx.addIssue({
          code: "custom",
          path: ["vehiclePlate"],
          message: "Укажите госномер автомобиля",
        });
      }
    }
    if (value.orderUrl) {
      try {
        const url = new URL(value.orderUrl);
        if (url.protocol !== "http:" && url.protocol !== "https:") {
          throw new Error("bad protocol");
        }
      } catch {
        ctx.addIssue({
          code: "custom",
          path: ["orderUrl"],
          message: "Ссылка должна начинаться с http:// или https://",
        });
      }
    }
  });

export const passDecisionSchema = z.object({
  note: z.string().trim().max(300).optional().or(z.literal("")),
});

export const pushSubscribeSchema = z.object({
  endpoint: z.string().url().max(2000),
  keys: z.object({
    p256dh: z.string().min(10).max(500),
    auth: z.string().min(8).max(500),
  }),
});

export const pushUnsubscribeSchema = z.object({
  endpoint: z.string().url().max(2000),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type PassWriteInput = z.infer<typeof passWriteSchema>;
