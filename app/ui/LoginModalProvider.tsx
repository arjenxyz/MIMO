"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { LoginModal } from "./LoginModal";

type LoginModalContextValue = { openLogin: (next?: string) => void };
const LoginModalContext = createContext<LoginModalContextValue | null>(null);

function safeNext(value: string | undefined) {
  return value?.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export function LoginModalProvider({ children }: { children: React.ReactNode }) {
  const [next, setNext] = useState<string | null>(null);
  const openLogin = useCallback((returnTo = "/") => setNext(safeNext(returnTo)), []);
  const close = useCallback(() => setNext(null), []);

  return (
    <LoginModalContext.Provider value={{ openLogin }}>
      {children}
      {next !== null && <LoginModal next={next} onClose={close} />}
    </LoginModalContext.Provider>
  );
}

export function useLoginModal() {
  const value = useContext(LoginModalContext);
  if (!value) throw new Error("useLoginModal must be used inside LoginModalProvider.");
  return value;
}
