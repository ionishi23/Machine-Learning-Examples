/** @type {import('next').NextConfig} */
const nextConfig = {
  // Treat native Node.js modules as externals (Next.js 15+)
  serverExternalPackages: ['better-sqlite3', 'puppeteer-core'],
  // Empty turbopack config silences the turbopack/webpack mismatch warning
  turbopack: {},
};

export default nextConfig;
