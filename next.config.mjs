/** @type {import('next').NextConfig} */
// One id per deployment. Open pages compare theirs with the server's to know a new version is live.
const buildId =
  process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ||
  process.env.VERCEL_DEPLOYMENT_ID ||
  (process.env.NODE_ENV === "production" ? `b${Date.now().toString(36)}` : "dev");

const nextConfig = {
  reactStrictMode: true,
  env: { NEXT_PUBLIC_BUILD_ID: buildId },
  // Sharing packs by code and making new packs were removed; old links land on the pack list.
  async redirects() {
    return [
      { source: "/p/:code", destination: "/packs", permanent: false },
      { source: "/packs/new", destination: "/packs", permanent: false },
    ];
  },
};

export default nextConfig;
