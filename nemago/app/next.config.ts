import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The Car Helper chat and "Report a car problem" screens were removed from the driver's
  // home. Old links and bookmarks land on the home screen instead of an error page.
  async redirects() {
    return [
      { source: "/driver/chat", destination: "/driver", permanent: false },
      { source: "/driver/triage", destination: "/driver", permanent: false },
    ];
  },
};

export default nextConfig;
