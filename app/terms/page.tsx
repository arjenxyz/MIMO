import { LegalPage } from "@/app/ui/LegalPage";
import { textFor } from "@/lib/legal/changes";
import { TERMS } from "@/lib/legal/terms";

export const metadata = { title: "Terms of use · MIMO", description: "The rules for using MIMO." };

// An announced change takes over by itself on its day.
export const revalidate = 3600;

export default function TermsPage() {
  return <LegalPage {...textFor("/terms", TERMS, Date.now())} path="/terms" />;
}
