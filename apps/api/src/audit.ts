import { prisma } from "./db.js";

export async function writeAudit(input: {
  complexId: string;
  actorId?: string | null;
  action: string;
  entity: string;
  entityId: string;
}) {
  await prisma.auditLog.create({
    data: {
      complexId: input.complexId,
      actorId: input.actorId ?? null,
      action: input.action,
      entity: input.entity,
      entityId: input.entityId,
    },
  });
}
