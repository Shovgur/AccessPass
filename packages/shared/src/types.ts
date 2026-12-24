export const ROLES = ["RESIDENT", "SECURITY"] as const;
export type Role = (typeof ROLES)[number];

export const PASS_TYPES = ["DELIVERY", "GUEST", "COURIER"] as const;
export type PassType = (typeof PASS_TYPES)[number];

export const ACCESS_MODES = ["WALK", "CAR"] as const;
export type AccessMode = (typeof ACCESS_MODES)[number];

export const PASS_STATUSES = [
  "ACTIVE",
  "USED",
  "CANCELLED",
  "REJECTED",
  "EXPIRED",
] as const;
export type PassStatus = (typeof PASS_STATUSES)[number];

export const PASS_TYPE_LABELS: Record<PassType, string> = {
  DELIVERY: "Доставка",
  GUEST: "Гость",
  COURIER: "Курьер",
};

export const ACCESS_MODE_LABELS: Record<AccessMode, string> = {
  WALK: "Пешком",
  CAR: "На автомобиле",
};

export const PASS_STATUS_LABELS: Record<PassStatus, string> = {
  ACTIVE: "Активен",
  USED: "Использован",
  CANCELLED: "Отменён",
  REJECTED: "Отклонён",
  EXPIRED: "Истёк",
};

export type PublicUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  apartment: string | null;
  complex: {
    id: string;
    name: string;
    address: string;
    timezone: string;
  };
};

export type PassDto = {
  id: string;
  number: string;
  type: PassType;
  accessMode: AccessMode;
  visitDate: string;
  windowStart: string;
  windowEnd: string;
  guestName: string;
  vehiclePlate: string | null;
  orderUrl: string | null;
  comment: string | null;
  status: PassStatus;
  decidedAt: string | null;
  decisionNote: string | null;
  createdAt: string;
  updatedAt: string;
  resident: {
    name: string;
    apartment: string | null;
  };
  complex: {
    name: string;
    address: string;
  };
  decidedBy: {
    name: string;
  } | null;
};

export type NotificationKind = "PASS_CREATED" | "PASS_UPDATED" | "PASS_CANCELLED";
