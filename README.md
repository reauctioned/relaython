# Technergy Engine

## Run the app

```sh
npm install
npm run dev
```

## Enable Idea Board script generation

Gemini 3.5 Flash is the default script model. Google currently lists free input and output tokens for this model on its Gemini API free tier, subject to account limits and availability.

1. Create a Gemini API key in [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Copy `.env.example` to `.env.local` and set `GEMINI_API_KEY`.
3. Restart the Vite development server.

The Vite development middleware sends the request to Gemini without exposing the API key in browser code. Do not commit `.env.local`.

## Create Video

Create Video can send the approved script and template style to Gemini Omni 1.2 Flash through a Vite development endpoint. Configure `GEMINI_API_KEY` as above and restart `npm run dev`. Video generation is a paid API feature; the UI shows an estimate and requires confirmation, while the server checks the per-clip spend cap before making the request. Google lists 3–15 second clips and per-second pricing that varies by resolution. Review current [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing) before generating.

The generated MP4 is previewed in the browser, saved in browser IndexedDB for the current template, and can be downloaded. Clearing this browser's site data removes the local media. Selecting social channels does not publish the clip. The API handler currently runs in Vite development middleware; production use needs a server endpoint and secure key configuration for the chosen host.
