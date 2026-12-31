/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ["@awc-ui/react", "@awc-ui/core"],
  // The docs pages read their Markdown when they are requested.
  outputFileTracingIncludes: { "/docs": ["./content/docs/*.md"], "/docs/[slug]": ["./content/docs/*.md"] },
};

export default nextConfig;
