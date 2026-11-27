/** @type {import('next').NextConfig} */
const nextConfig = {
  // Isolated test instances set DMS_DIST_DIR so they never share build output with the normal instance.
  distDir: process.env.DMS_DIST_DIR || '.next',
  turbopack: {
    root: __dirname,
  },
  reactStrictMode: true,
  poweredByHeader: false,
};

module.exports = nextConfig;
