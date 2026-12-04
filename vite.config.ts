import { defineConfig } from 'vite';
import { PIN_DIR, pinMiddleware } from './scripts/roadPins.mjs';

// The city imports survey/src, so the repo root stays watched, but not the other packages' outputs.
// On Windows the survey window's `npm run build` copies survey/dist/hand/hand_landmarker.task while
// this dev server starts, and watching that locked file crashes Vite with EBUSY; the live SQLite
// files in survey/data change on every vote.
export default defineConfig({
  // DEV road-audit pins (src/devPins.ts): the page saves pins and their screenshots into artifacts/road-audit/ through this route.
  plugins: [{ name: 'road-audit-pins', apply: 'serve', configureServer: server => { server.middlewares.use(pinMiddleware(`${server.config.root}/${PIN_DIR}`)); } }],
  server: {
    // DEV play panel (`/opening/?screen&dev`): survey API calls without CORS. SURVEY_HTTP picks the survey server (default 8787).
    proxy: { '/survey-api': { target: process.env.SURVEY_HTTP ?? 'http://127.0.0.1:8787', rewrite: path => path.replace(/^\/survey-api/, '') } },
    watch: {
      ignored: ['**/survey/dist/**', '**/survey/data/**', '**/module-swap/**', '**/artifacts/**', '**/dist/**'],
    },
  },
});
