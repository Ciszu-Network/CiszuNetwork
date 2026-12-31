import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";
import { staticAssetsAdapter } from "@vinext/cloudflare/cache/static-assets-adapter";

const PRODUCTION_CDN_URL =
  "https://obwzzmbvkrcscqwptlqo.supabase.co/storage/v1/object/public/ciszu-cdn";
const PRODUCTION_SITE_URL = "https://muzicmania.ciszu.run.place";
const LOCAL_OR_VERCEL = /^https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0)(?::|\/|$)|^https?:\/\/[^/]*\.vercel\.app(?:\/|$)/i;

export default defineConfig(({ command }) => {
  if (command === "build") {
    const cdn = (process.env.NEXT_PUBLIC_CDN_URL || "").trim();
    if (!cdn || LOCAL_OR_VERCEL.test(cdn)) process.env.NEXT_PUBLIC_CDN_URL = PRODUCTION_CDN_URL;
    const site = (process.env.NEXT_PUBLIC_SITE_URL || "").trim();
    if (!site || LOCAL_OR_VERCEL.test(site)) process.env.NEXT_PUBLIC_SITE_URL = PRODUCTION_SITE_URL;
  }
  return {
    build: {
      rolldownOptions: {
        external: ['cloudflare:sockets'],
      },
    },
    plugins: [
      vinext({
        cache: { cdn: staticAssetsAdapter() },
        prerender: { routes: "*" },
      }),
      cloudflare({
        viteEnvironment: {
          name: "rsc",
          childEnvironments: ["ssr"],
        },
      }),
    ],
  };
});
