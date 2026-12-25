import { titled } from "@/lib/metadata";
import { LegalPage } from "@/app/ui/LegalPage";
import { textFor } from "@/lib/legal/changes";
import { RULES } from "@/lib/legal/rules";

export const metadata = titled("Community rules", "How we treat each other in MIMO's community.");

// An announced change takes over by itself on its day.
export const revalidate = 3600;

export default function RulesPage() {
  return <LegalPage {...textFor("/rules", RULES, Date.now())} path="/rules" />;
}
