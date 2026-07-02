import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, new URL(".", import.meta.url).pathname, "");
  const tiebaCookieFromEnv = env.TIEBA_COOKIE?.trim() || "";

  return {
    plugins: [react()],
    server: {
      proxy: {
        "/tieba-api": {
          target: "https://tieba.baidu.com",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/tieba-api/, ""),
          configure: (proxy) => {
            proxy.on("proxyReq", (proxyReq, req) => {
              const tiebaCookieFromHeader = req.headers["x-tieba-cookie"];
              const tiebaCookie =
                typeof tiebaCookieFromHeader === "string" &&
                tiebaCookieFromHeader.trim()
                  ? tiebaCookieFromHeader
                  : tiebaCookieFromEnv;

              if (tiebaCookie) {
                proxyReq.setHeader("Cookie", tiebaCookie);
              }
              proxyReq.removeHeader("x-tieba-cookie");
            });
          },
        },
      },
    },
  };
});
