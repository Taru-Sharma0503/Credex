import { defineConfig } from "tsup";

// Bundles server code *and* the TypeScript in @meterline/shared into one ESM file,
// so production runs plain `node dist/server.js` with no shared build step.
export default defineConfig({
  entry: ["src/server.ts"],
  format: ["esm"],
  platform: "node",
  target: "node22",
  outDir: "dist",
  clean: true,
  sourcemap: true,
  noExternal: ["@meterline/shared"],
});
