import type { NextConfig } from 'next';

// The 3D site at the root of this repository carries this one along as plain files under CLASSIC_BASE (see tools/classic.mjs).
// Only pages (.tsx) are exported: the chat route runs as /api/chat of the 3D site. Without the variable, this is the full site on its own.
const base = process.env.CLASSIC_BASE;
const nextConfig: NextConfig = {
  reactStrictMode: true,
  ...(base && { output: 'export', basePath: base, pageExtensions: ['tsx', 'jsx'], env: { NEXT_PUBLIC_BASE: base } }),
};
export default nextConfig;
