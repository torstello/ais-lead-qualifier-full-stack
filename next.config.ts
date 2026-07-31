import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // NOTE: do not set `turbopack.root` here from `import.meta.dirname` — it is
  // undefined in this config's load context, which silently resolves the root to
  // the parent directory and breaks the React client manifest ("Could not find
  // the module ... in the React Client Manifest"). See workflows/04.
};

export default nextConfig;
