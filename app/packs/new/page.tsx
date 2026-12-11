"use client";

import Link from "next/link";
import { useLearner } from "@/lib/store/LearnerProvider";
import { Loading } from "../../ui/Loading";
import { PackEditor } from "../../ui/PackEditor";

export default function NewPackPage() {
  const { ready, user } = useLearner();
  if (!ready) return <Loading />;
  if (!user)
    return (
      <div className="flex flex-col gap-4">
        <h1 className="headword text-[32px]">Paket oluşturmak için giriş yap</h1>
        <p className="text-mute">Paketlerin hesabında saklanır ve bir bağlantıyla paylaşılabilir.</p>
        <Link href="/login?next=/packs/new" className="btn btn-primary self-start">Giriş yap</Link>
      </div>
    );
  return <PackEditor />;
}
