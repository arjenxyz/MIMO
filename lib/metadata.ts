import type { Metadata } from "next";

/** What a tab and a shared link say. Every page shares the same picture, public/share.png. */
export function titled(title: string, description?: string): Metadata {
  const full = `${title} · MIMO`;
  return {
    title: full,
    ...(description ? { description } : {}),
    // A page that sets these replaces the whole object from app/layout.tsx, so the site's name comes along.
    openGraph: { ...SHARED, title: full, ...(description ? { description } : {}) },
  };
}

export const SHARED = {
  type: "website" as const,
  siteName: "MIMO",
  locale: "en_US",
  images: [{ url: "/share.png", width: 1200, height: 630, alt: "MIMO: English words that stay with you. Mimo, a frog and a duck on lily pads." }],
};
