import { titled } from "@/lib/metadata";
import { LegalPage } from "@/app/ui/LegalPage";
import { textFor } from "@/lib/legal/changes";
import { PRIVACY } from "@/lib/legal/privacy";

export const metadata = titled("Privacy", "What data MIMO collects, why, and your rights.");

// An announced change takes over by itself on its day.
export const revalidate = 3600;

export default function PrivacyPage() {
  return <LegalPage {...textFor("/privacy", PRIVACY, Date.now())} path="/privacy" />;
}
