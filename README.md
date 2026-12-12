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

## Facebook Page publishing (development)

The Social OAuth workspace tab connects a Meta developer app with Facebook Login, reads the Pages the user can manage, and keeps user/Page access tokens in the local Vite server's memory. Add `META_APP_ID`, `META_APP_SECRET`, and `META_REDIRECT_URI` to `.env.local`; allow `http://localhost:5173/api/meta/callback` as a valid OAuth redirect URI in the Meta app. The login requests `pages_show_list`, `pages_read_engagement`, and `pages_manage_posts`. Restart Vite after setting these values.

Campaign Media Review can then publish an approved video to a connected Facebook Page after a separate confirmation. Meta app role/tester access may be needed during development, and broader access requires Meta review. This integration is development-only: tokens disappear when Vite restarts, and production needs authenticated users and encrypted token storage.

## Competitor post insights with Apify (development)

Add `APIFY_API_TOKEN` to `.env.local` and restart Vite. Insights calls the official `apify/facebook-posts-scraper` actor from server middleware, so the token is not sent to the browser. Use the **Fetch competitor posts** button in Insights to scrape up to five active public Facebook Page references, up to 10 posts per Page. Non-Facebook links are skipped by this actor. Results are cached in Vite memory for 10 minutes; a refresh after that can run the actor again. Apify usage charges may apply; review the [actor pricing](https://apify.com/apify/facebook-posts-scraper) before running it. This development integration does not persist competitor results across server restarts.
