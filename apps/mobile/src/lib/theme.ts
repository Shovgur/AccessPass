export const colors = {
  bg: "#F4F7F6",
  card: "#FFFFFF",
  text: "#17302E",
  muted: "#5E7471",
  line: "#D7E3E1",
  primary: "#0F5C56",
  primarySoft: "#E5F2F0",
  accent: "#C9842A",
  danger: "#B42318",
  dangerSoft: "#FDECEC",
  success: "#1F7A4D",
  successSoft: "#E5F6ED",
  warning: "#9A6700",
  warningSoft: "#FFF4D6",
};

export const statusTone: Record<string, { bg: string; fg: string }> = {
  ACTIVE: { bg: "#E5F2F0", fg: "#0F5C56" },
  USED: { bg: "#E5F6ED", fg: "#1F7A4D" },
  CANCELLED: { bg: "#EEF1F1", fg: "#5E7471" },
  REJECTED: { bg: "#FDECEC", fg: "#B42318" },
  EXPIRED: { bg: "#FFF4D6", fg: "#9A6700" },
};
