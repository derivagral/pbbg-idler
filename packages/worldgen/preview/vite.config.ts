import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

// Standalone map explorer for the generator: `npm run preview:web -w @idler/worldgen`
export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  server: { host: "0.0.0.0", port: 5180 },
});
