import type { NextConfig } from "next";

// Product photos are served from this project's Supabase Storage bucket.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

const nextConfig: NextConfig = {
  images: {
    // Development only: Luis's home network uses NAT64 (addresses starting 64:ff9b::),
    // which Next.js 16 treats as private and refuses to fetch images from. Never true
    // in production builds (Vercel), where the safety check stays on.
    dangerouslyAllowLocalIP: process.env.NODE_ENV === "development",
    remotePatterns: supabaseUrl
      ? [
          {
            protocol: "https",
            hostname: new URL(supabaseUrl).hostname,
            pathname: "/storage/v1/object/public/product-images/**",
          },
        ]
      : [],
  },
  // Lets phones and other devices on the home Wi-Fi use the dev server
  // (http://192.168.1.31:3000). Development only; no effect on the live site.
  // If the computer's local IP address changes, update it here.
  allowedDevOrigins: ["192.168.1.31"],
};

export default nextConfig;
