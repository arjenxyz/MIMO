"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import * as remote from "@/lib/store/remote";

export default function LoginPage() {
  return (
    <Suspense>
      <Login />
    </Suspense>
  );
}

function Login() {
  const params = useSearchParams();
  const next = params.get("next")?.startsWith("/") ? params.get("next")! : "/";
  const [err, setErr] = useState<string | null>(params.get("error"));

  async function google() {
    const sb = remote.supabase();
    if (!sb) {
      setErr("Bu kurulumda giriş kapalı.");
      return;
    }
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) setErr(error.message);
  }

  return (
    <div className="mx-auto flex max-w-[420px] flex-col gap-5 pt-6 pop">
      <h1 className="headword text-[34px] leading-tight">Giriş yap</h1>
      <ul className="flex flex-col gap-2 text-[15px]">
        <li>İlerlemen telefonun ve bilgisayarın arasında eşitlenir.</li>
        <li>Kendi kelime paketlerini oluşturup bağlantıyla paylaşabilirsin.</li>
        <li>Sözlükte olmayan kelimelerin eklenmesini isteyebilirsin.</li>
      </ul>
      <button type="button" className="btn btn-ghost w-full" onClick={() => void google()}>
        <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6C12.3 13.6 17.7 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.2 5.6c4.2-3.9 7.1-9.6 7.1-17.1z" />
          <path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.8-6z" />
          <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.2-5.6c-2 1.4-4.7 2.3-8.7 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6C6.6 42.6 14.6 48 24 48z" />
        </svg>
        Google ile devam et
      </button>
      {err && <p className="text-bad">{err}</p>}
      <Link href="/" className="text-center text-[15px] text-mute underline">Giriş yapmadan devam et</Link>
    </div>
  );
}
