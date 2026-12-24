import { SecurityList } from "@/components/security-list";

export default function SecurityToday() {
  return (
    <SecurityList
      scope="today"
      title="Сегодня"
      empty="На сегодня ожидаемых посетителей нет. Список обновится, когда житель создаст пропуск."
    />
  );
}
