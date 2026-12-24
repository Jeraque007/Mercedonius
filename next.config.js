/**
 * Path aliases (@/*, @lib/*, @data/*) come from tsconfig.json "paths",
 * which Next.js resolves on its own.
 *
 * The app does not use next/image, so the image optimizer is switched off.
 * That removes the /_next/image endpoint, where several Next.js security
 * advisories have been found.
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  images: { unoptimized: true },
};

module.exports = nextConfig;
