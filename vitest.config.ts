import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const raiz = __dirname;
const alias = {
  "@": raiz,
  "@components": path.join(raiz, "lib/web/components"),
  "@shared": path.join(raiz, "lib/web"),
  "@utils": path.join(raiz, "lib/web/utils"),
};

export default defineConfig({
  plugins: [react()],
  resolve: { alias },
  test: {
    globals: true,
    env: { TZ: "UTC" },
    projects: [
      { extends: true, test: { name: "api", environment: "node", include: ["lib/api/**/*.test.ts", "lib/*.test.ts"] } },
      {
        extends: true,
        test: { name: "web", environment: "jsdom", include: ["lib/web/**/*.test.{ts,tsx}"], setupFiles: ["./vitest.setup.ts"] },
      },
    ],
  },
});
