const createNextIntlPlugin = require('next-intl/plugin');
const { version } = require('./package.json');
const withNextIntl = createNextIntlPlugin();

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  env: {
    NEXT_PUBLIC_APP_VERSION: version,
  },
};

module.exports = withNextIntl(nextConfig);
