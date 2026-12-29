import type { NextConfig } from 'next'

const api = process.env.API_INTERNAL_URL || 'http://127.0.0.1:8080'

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  reactStrictMode: true,
  // In Kubernetes the ingress routes /v1 and /media straight to the API;
  // these rewrites make local development work through a single origin.
  async rewrites() {
    return [
      { source: '/v1/:path*', destination: `${api}/v1/:path*` },
      { source: '/media/:path*', destination: `${api}/media/:path*` },
    ]
  },
}

export default nextConfig
