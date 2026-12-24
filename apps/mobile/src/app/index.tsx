import { Redirect } from "expo-router";
import { LoadingState, Screen } from "@/components/ui";
import { useAuth } from "@/lib/auth";

export default function Index() {
  const { ready, user } = useAuth();
  if (!ready) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }
  if (!user) return <Redirect href="/login" />;
  if (user.role === "SECURITY") return <Redirect href="/security" />;
  return <Redirect href="/resident" />;
}
