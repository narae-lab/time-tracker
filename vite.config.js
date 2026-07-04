import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// GitHub Pages 프로젝트 사이트 경로: https://narae-lab.github.io/time-tracker/
export default defineConfig({
  plugins: [react()],
  base: "/time-tracker/",
});
