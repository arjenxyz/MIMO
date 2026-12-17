"use client";

import { Suspense, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LoginContent } from "../ui/LoginModal";
import { useLoginModal } from "../ui/LoginModalProvider";

function safeNext(value: string | null) {
  return value?.startsWith("/") && !value.startsWith("//") && value !== "/login" ? value : "/";
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginRoute />
    </Suspense>
  );
}

function LoginRoute() {
  const params = useSearchParams();
  const router = useRouter();
  const { openLogin } = useLoginModal();
  const next = safeNext(params.get("next"));
  const hasOAuthResponse = params.has("code") || params.has("error");
  const redirected = useRef(false);

  useEffect(() => {
    if (hasOAuthResponse || redirected.current) return;
    redirected.current = true;
    openLogin(next);
    router.replace(next);
  }, [hasOAuthResponse, next, openLogin, router]);

  if (!hasOAuthResponse) return null;

  return (
    <main className="mx-auto flex min-h-[65dvh] w-full max-w-[480px] items-center px-1 py-8">
      <LoginContent
        next={next}
        initialError={params.has("error") ? "Sign-in failed. Please try again." : null}
        onClose={() => router.replace(next)}
      />
    </main>
  );
}
