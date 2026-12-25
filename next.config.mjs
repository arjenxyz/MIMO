import { execSync } from "node:child_process";

/** @type {import('next').NextConfig} */
// One id per deployment. Open pages compare theirs with the server's to know a new version is live.
const buildId =
  process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ||
  process.env.VERCEL_DEPLOYMENT_ID ||
  (process.env.NODE_ENV === "production" ? `b${Date.now().toString(36)}` : "dev");

/**
 * The version number users see: how many commits the deployed code has, so it
 * goes up by itself with every update. Vercel builds from a shallow clone, so
 * there the count comes from GitHub; empty if neither works.
 */
async function buildNumber() {
  try {
    if (execSync("git rev-parse --is-shallow-repository", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim() === "false") {
      return execSync("git rev-list --count HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
    }
  } catch {
    /* no git */
  }
  const sha = process.env.VERCEL_GIT_COMMIT_SHA;
  const owner = process.env.VERCEL_GIT_REPO_OWNER;
  const repo = process.env.VERCEL_GIT_REPO_SLUG;
  if (!sha || !owner || !repo) return "";
  try {
    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/commits?sha=${sha}&per_page=1`, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "mimo-build" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return "";
    const last = /[?&]page=(\d+)>;\s*rel="last"/.exec(res.headers.get("link") ?? "");
    if (last) return last[1];
    const rows = await res.json();
    return Array.isArray(rows) ? String(rows.length) : "";
  } catch {
    return "";
  }
}

export default async function config() {
  return {
    reactStrictMode: true,
    env: { NEXT_PUBLIC_BUILD_ID: buildId, NEXT_PUBLIC_BUILD_NUMBER: await buildNumber() },
    // The film of The Dock is big, and a new cut gets a new name (lib/dockFilm.ts): browsers may keep it.
    // So are the paintings of the Market: a new one gets a new folder (lib/painted.ts).
    async headers() {
      return ["/film/:file*", "/market/:file*"].map((source) => ({ source, headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }));
    },
    // Sharing packs by code and making new packs were removed; old links land on the pack list.
    async redirects() {
      return [
        { source: "/p/:code", destination: "/packs", permanent: false },
        { source: "/packs/new", destination: "/packs", permanent: false },
      ];
    },
  };
}
