/** @type {import('next').NextConfig} */
const nextConfig = {
  // Allow the sandbox preview domain to reach the dev server.
  experimental: {
    allowedHosts: ['.monkeycode-ai.live'],
  },
  // Compile workspace packages (which ship raw TS) for the browser.
  transpilePackages: ['@repo/shared'],
  // Frontend-backend separation: forward API traffic to the NestJS service
  // so the browser never deals with CORS. Single exposed port.
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${process.env.NEXT_PUBLIC_API_PROXY_TARGET ?? 'http://localhost:3001'}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
