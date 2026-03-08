/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  turbopack: {},
  webpack: (config: any, { isServer }: { isServer: boolean }) => {
    if (isServer) {
      // Prevent Next.js from bundling these heavy CJS packages.
      // They are used server-side only (API routes) and must run in Node.js,
      // not the browser or edge runtime.
      config.externals = [
        ...(config.externals || []),
        "snarkjs",
        "circomlibjs",
      ];
    }
    // Allow .wasm files (used by snarkjs witness calculator) to be loaded
    config.experiments = {
      ...config.experiments,
      asyncWebAssembly: true,
    };
    return config;
  },
};

module.exports = nextConfig;
