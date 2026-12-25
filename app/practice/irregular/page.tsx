import { titled } from "@/lib/metadata";
import IrregularVerbsClient from "./IrregularVerbsClient";

// Open to everyone. Guests keep their progress on this device; signed-in learners also sync it.
export const metadata = titled("Irregular verbs", "The irregular verbs from A1 to B2, one at a time.");

export default function IrregularVerbsPage() {
  return <IrregularVerbsClient />;
}
