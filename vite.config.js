import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: process.env.VITE_BASE_PATH || "/",
  plugins: [
    VitePWA({
      registerType: "prompt",
      manifest: {
        name: "Camelot Management Hub",
        short_name: "Camelot",
        description: "A central place for Camelot's calendar, tasks, and records.",
        theme_color: "#183c35",
        background_color: "#f7f8f4",
        display: "standalone",
        start_url: ".",
        scope: ".",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "icons/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
        ]
      },
      workbox: {
        globPatterns: ["**/*.{html,js,css,png,ico,svg,webmanifest}"],
        navigateFallbackDenylist: [/\/api(?:\/|$)/]
      }
    })
  ]
});
