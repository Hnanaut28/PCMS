import { defineConfig } from "vite";

const testing = process.env.PCMS_DISPOSABLE_TEST === "YES";
const server = {
  host: "127.0.0.1",
  port: testing ? 15174 : 5173,
  strictPort: true,
  cors: false,
  fs: { allow: [process.cwd()] },
  proxy: {
    "/api/": {
      target: testing ? "http://127.0.0.1:15173" : "http://127.0.0.1:8080",
    },
  },
};

export default defineConfig({ server, preview: server });
