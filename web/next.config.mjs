/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Lets us run a test build into another folder while `npm run dev` is using .next (NEXT_DIST_DIR=.next-check).
  distDir: process.env.NEXT_DIST_DIR || '.next',
};

export default nextConfig;
