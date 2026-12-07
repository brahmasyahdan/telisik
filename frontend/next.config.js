const createNextIntlPlugin = require('next-intl/plugin');
const { version } = require('./package.json');
const withNextIntl = createNextIntlPlugin();

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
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
