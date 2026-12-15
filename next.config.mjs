/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Sharing packs by code and making new packs were removed; old links land on the pack list.
  async redirects() {
    return [
      { source: "/p/:code", destination: "/packs", permanent: false },
      { source: "/packs/new", destination: "/packs", permanent: false },
    ];
  },
};

export default nextConfig;
