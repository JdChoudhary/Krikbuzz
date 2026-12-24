import { defineConfig } from "tsup";
export default defineConfig({
  entry: ["src/index.ts"],
  noExternal: [/^@repo\//],
  clean: true,
  format: ["cjs"],
});
