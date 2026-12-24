import type { Pass, ResidentialComplex, User } from "@prisma/client";
import { effectiveStatus, type PassDto } from "@accesspass/shared";

type PassRecord = Pass & {
  resident: Pick<User, "name" | "apartment">;
  complex: Pick<ResidentialComplex, "name" | "address">;
  decidedBy: Pick<User, "name"> | null;
};

export function toPassDto(pass: PassRecord, now = new Date()): PassDto {
  return {
    id: pass.id,
    number: pass.number,
    type: pass.type,
    accessMode: pass.accessMode,
    visitDate: pass.visitDate,
    windowStart: pass.windowStart.toISOString(),
    windowEnd: pass.windowEnd.toISOString(),
    guestName: pass.guestName,
    vehiclePlate: pass.vehiclePlate,
    orderUrl: pass.orderUrl,
    comment: pass.comment,
    status: effectiveStatus(
      { status: pass.status, windowStart: pass.windowStart, windowEnd: pass.windowEnd },
      now,
    ),
    decidedAt: pass.decidedAt?.toISOString() ?? null,
    decisionNote: pass.decisionNote,
    createdAt: pass.createdAt.toISOString(),
    updatedAt: pass.updatedAt.toISOString(),
    resident: {
      name: pass.resident.name,
      apartment: pass.resident.apartment,
    },
    complex: {
      name: pass.complex.name,
      address: pass.complex.address,
    },
    decidedBy: pass.decidedBy ? { name: pass.decidedBy.name } : null,
  };
}

export const passInclude = {
  resident: { select: { name: true, apartment: true } },
  complex: { select: { name: true, address: true } },
  decidedBy: { select: { name: true } },
} as const;
