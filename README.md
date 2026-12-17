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

Create Video also includes **Local motion graphics · MP4**. This free option renders the campaign script, relevant selected trends, weighted inspiration cues, and template palette through `src/video/scene.html`, captures deterministic 30 fps frames with local Chrome or Edge, then encodes them with `ffmpeg-static`. It adapts among playful, gaming, modern tech, and minimal visual presets from the selected visual references and style notes. Chrome and Edge are detected automatically on common install paths; if neither is found, set `VIDEO_CHROME_PATH` in `.env.local` to the browser executable and restart Vite. This creates designed 2D motion graphics, not generated footage, and uses no video AI API. The FFmpeg binary distributed by `ffmpeg-static` is GPL-3.0-or-later; review its license before redistributing packaged builds.

## Facebook Page publishing (development)

The Social OAuth workspace tab connects a Meta developer app with Facebook Login, reads the Pages the user can manage, and keeps user/Page access tokens in the local Vite server's memory. Add `META_APP_ID`, `META_APP_SECRET`, and `META_REDIRECT_URI` to `.env.local`; allow `http://localhost:5173/api/meta/callback` as a valid OAuth redirect URI in the Meta app. The login requests `pages_show_list`, `pages_read_engagement`, and `pages_manage_posts`. Restart Vite after setting these values.

Campaign Media Review can then publish an approved video to a connected Facebook Page after a separate confirmation. Meta app role/tester access may be needed during development, and broader access requires Meta review. This integration is development-only: tokens disappear when Vite restarts, and production needs authenticated users and encrypted token storage.

## Facebook insights, competitor posts, and replies (development)

Insights uses Meta `read_insights` for posts published from this project to the connected Page. Inspiration benchmarks and the Reply inbox use Apify. Add `APIFY_API_TOKEN` to `.env.local` and restart Vite; the token stays in server middleware. Competitor scraping checks up to five active public Facebook Page references and up to 10 posts per Page. Reply fetches public comments and nested replies from up to 10 posts on the selected connected Page. The Apify comments actor is read-only; scheduled replies are published through Meta and need `pages_manage_engagement`, which the app requests when connecting. Reconnect Facebook after granting the permission in the Meta app. Scrape results are cached in Vite memory for 10 minutes and do not persist through a server restart. Apify usage charges may apply; review the [post actor pricing](https://apify.com/apify/facebook-posts-scraper) and [comments actor pricing](https://apify.com/apify/facebook-comments-scraper) before running scrapes. Meta Insights here covers project-recorded posts; reading the entire Page feed would require additional Meta access.
