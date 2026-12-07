const createNextIntlPlugin = require('next-intl/plugin');
const { version } = require('./package.json');
const withNextIntl = createNextIntlPlugin();

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  // Build e2e memakai folder sendiri agar tidak menimpa `.next` milik `next dev`.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  env: {
    NEXT_PUBLIC_APP_VERSION: version,
  },
  experimental: {
    // Import per-komponen dari barrel file: tanpa ini satu halaman menarik ~13.000 modul HeroUI
    // (kompilasi dev lambat, bundle besar).
    optimizePackageImports: ['@heroui/react', 'lucide-react'],
  },
};

module.exports = withNextIntl(nextConfig);
