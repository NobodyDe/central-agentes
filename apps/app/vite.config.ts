import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { tsconfigPaths: true },
  server: {
    port: 5174,
    strictPort: true,
    // IPv4 explícito: no Windows "localhost" pode resolver para ::1 primeiro,
    // e a API escuta só em 127.0.0.1.
    proxy: { "/api": "http://127.0.0.1:3000" },
  },
});
