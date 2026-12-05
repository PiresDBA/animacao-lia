import { defineConfig } from "vite";
import { resolve } from "path";

export default defineConfig({
  server: {
    host: "0.0.0.0",
    port: 3000,
    allowedHosts: true,
    hmr: false,
  },
  preview: {
    host: "0.0.0.0",
    port: 3000,
    allowedHosts: true,
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        gerador: resolve(__dirname, "gerador.html"),
        ergo_doc_hd: resolve(__dirname, "ergo_doc_hd.html"),
        short_8s: resolve(__dirname, "short_8s.html"),
      },
    },
  },
});
