import { SecurityList } from "@/components/security-list";

export default function SecurityUpcoming() {
  return <SecurityList scope="upcoming" title="Предстоящие" empty="Предстоящих пропусков нет." />;
}
