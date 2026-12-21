# Arsalan Qasim — AI/ML portfolio

[Live portfolio](https://arsalanqasim.vercel.app/) · [Résumé](https://arsalanqasim.vercel.app/Arsalan_Qasim.pdf) · [Verity dashboard](https://arsalanqasim.vercel.app/verity-dashboard.html)

Four engineering case studies with interactive model comparisons, deployment decisions and Anton, a 3D portfolio guide.

## Run locally

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and configure the server-only `GEMINI_API_KEY` if live chat is needed. Without a key, the portfolio and local guide still work.
3. Run `npm run dev` and open the printed localhost URL.

## Validate and build

- `npm run lint` — TypeScript checking.
- `npm test` — chat API and streaming tests.
- `npm run build` — client and Express production build.
- `npm start` with `NODE_ENV=production` — serve the built application.

On restricted Windows environments, Vitest may need `TEMP` and `TMP` set to a writable directory inside the checkout.

## Structure

- `src/editorial/` — editorial layout, theme, and four verified project case studies (`Verity`, `GlycoTwin`, `TriageIQ`, `COD-Guard`).
- `src/components/anton/` — interactive 3D WebGL companion (`Idle`, `Wave`, `QuickDraw` with drag, session delete, speech-bubble greeting, and cursor-shatter FX).
- `lib/antonChat.ts` — shared server-side Gemini chat handler.
- `rango_knowledge.md` — factual context for Anton, synced with verified project metrics and boundaries.
- `scripts/build-anton-v2.py` — reproducible Blender 5.2 remaster and Meshopt GLB build script.
