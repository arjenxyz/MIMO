import { titled } from "@/lib/metadata";
import { LegalPage } from "@/app/ui/LegalPage";
import { textFor } from "@/lib/legal/changes";
import { TERMS } from "@/lib/legal/terms";

export const metadata = titled("Terms of use", "The rules for using MIMO.");

// An announced change takes over by itself on its day.
export const revalidate = 3600;

export default function TermsPage() {
  return <LegalPage {...textFor("/terms", TERMS, Date.now())} path="/terms" />;
}
