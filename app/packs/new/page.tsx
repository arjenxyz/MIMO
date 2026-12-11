"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useLearner } from "@/lib/store/LearnerProvider";
import { Loading } from "../../ui/Loading";
import { PackEditor } from "../../ui/PackEditor";

export default function NewPackPage() {
  const { ready, user } = useLearner();
  if (!ready) return <Loading />;
  // Signing in is offered only in Settings.
  if (!user) return <AccountOnly />;
  return <PackEditor />;
}

function AccountOnly() {
  const router = useRouter();
  useEffect(() => router.replace("/settings"), [router]);
  return <Loading />;
}
