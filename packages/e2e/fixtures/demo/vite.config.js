import { defineConfig } from "vite";
import { prawna } from "@prawna/plugin-vite";

export default defineConfig({
  plugins: [prawna()],
});
