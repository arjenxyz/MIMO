import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import IrregularVerbsClient from "./IrregularVerbsClient";

export const dynamic = "force-dynamic";

export default async function IrregularVerbsPage() {
  let signedIn = false;
  let developer = false;

  try {
    const supabase = await createClient();
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    signedIn = Boolean(user && !userError);
    if (signedIn) {
      const { data, error } = await supabase.rpc("is_developer");
      developer = !error && data === true;
    }
  } catch {
    // Fail closed if the session or developer check cannot be verified.
  }

  if (!developer) redirect(signedIn ? "/practice" : "/dev");
  return <IrregularVerbsClient />;
}
