"use client";

import type { User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

type Meta = Record<string, unknown> | undefined;
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

/** The profile picture Google gave, from the account or from its Google sign-in. */
export function userPicture(user: User | null | undefined): string | null {
  if (!user) return null;
  const fromMeta = (m: Meta) => str(m?.avatar_url) ?? str(m?.picture);
  const own = fromMeta(user.user_metadata);
  if (own) return own;
  const google = user.identities?.find((i) => i.provider === "google");
  return fromMeta(google?.identity_data);
}

/** The name Google gave, if any. */
export function userName(user: User | null | undefined): string | null {
  if (!user) return null;
  const m = user.user_metadata as Meta;
  const google = user.identities?.find((i) => i.provider === "google")?.identity_data;
  return str(m?.full_name) ?? str(m?.name) ?? str(google?.full_name) ?? str(google?.name);
}

/** The account's picture, or its first letter when there is no picture or it doesn't load. */
export function Avatar({ user, size = 28, className = "" }: { user: User; size?: number; className?: string }) {
  const src = userPicture(user);
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [src]);
  const letter = (userName(user) ?? user.email ?? "?").charAt(0);
  const box = { width: size, height: size };

  if (src && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        style={box}
        // Google's picture server refuses some requests that carry a referrer.
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className={`shrink-0 rounded-full bg-soft object-cover ring-1 ring-line ${className}`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={{ ...box, fontSize: Math.round(size * 0.44) }}
      className={`grid shrink-0 place-items-center rounded-full bg-co font-bold uppercase leading-none text-white ${className}`}
    >
      {letter}
    </span>
  );
}
