import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["passkey-kit", "@stellar/stellar-sdk"],
  turbopack: {
    root: import.meta.dirname,
  },
};

export default nextConfig;
