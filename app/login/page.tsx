"use client";

import { Suspense, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArjenHubReturn } from "../ui/LoginModal";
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
  const { openLogin, signIn } = useLoginModal();
  const next = safeNext(params.get("next"));
  const code = params.has("code");
  const error = params.get("error");
  const handled = useRef(false);

  useEffect(() => {
    if (code || handled.current) return;
    handled.current = true;
    if (error !== null) {
      // Google (via=google) or ArjenHub turned the sign-in down: say so with a way to try again.
      const via = params.get("via") === "google" ? "google" : "arjenhub";
      const to = via === "arjenhub" ? safeNext(sessionStorage.getItem("mimo.auth.next") ?? next) : next;
      sessionStorage.removeItem("mimo.auth.next");
      signIn.failed(
        via,
        to,
        params.get("reason") === "banned"
          ? "Your account is banned from MIMO."
          : via === "arjenhub" && error === "access_denied"
            ? "The sign-in was cancelled on ArjenHub."
            : null,
      );
      router.replace(to);
      return;
    }
    openLogin(next);
    router.replace(next);
  }, [code, error, next, params, openLogin, signIn, router]);

  if (!code) return null;
  return <ArjenHubReturn next={next} />;
}
