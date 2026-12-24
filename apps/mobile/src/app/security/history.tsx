import { SecurityList } from "@/components/security-list";

export default function SecurityHistory() {
  return <SecurityList scope="history" title="История" empty="Пока нет обработанных пропусков." />;
}
