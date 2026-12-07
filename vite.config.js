import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

function ideaBoardApi(apiKey) {
  return {
    name: 'idea-board-api',
    configureServer(server) {
      server.middlewares.use('/api/idea-board', async (request, response) => {
        if (request.method !== 'POST') {
          response.statusCode = 405
          response.end('Method not allowed')
          return
        }
        if (!apiKey) {
          response.statusCode = 503
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify({ error: 'Add GEMINI_API_KEY to .env.local and restart the dev server to enable script generation.' }))
          return
        }

        try {
          let rawBody = ''
          for await (const chunk of request) {
            rawBody += chunk
            if (rawBody.length > 30_000) throw new Error('Request is too large.')
          }
          const { prompt, template, history = [], maxOutputTokens = 900 } = JSON.parse(rawBody || '{}')
          if (!prompt?.trim()) {
            response.statusCode = 400
            throw new Error('Add a short campaign idea before generating a script.')
          }

          const style = template?.styleVault || {}
          const systemPrompt = [
            'You are the short-form video scriptwriter for Technergy campaigns.',
            'Turn the user brief into a practical, original short-form video script. Respect the selected campaign template and style notes.',
            'Return a clear title, hook, timed scene-by-scene visual direction and spoken/on-screen lines, then a caption and call to action.',
            'Keep the script concise for a 15–30 second vertical social video. Avoid unsupported factual claims and generic hype.',
            `Campaign template: ${template?.title || 'Untitled'}; goal and context: ${template?.description || 'Not specified'}; tone: ${template?.tone || 'Conversational'}.`,
            `Voice: ${style.voice || 'Clear, human, specific.'}; visual style: ${style.visualStyle || 'Not specified'}; preferred phrases: ${style.preferredPhrases || 'None'}; avoid: ${style.avoidList || 'None'}; colors: ${style.colorCues || 'None'}.`,
          ].join('\n')
          const contents = [
            ...history.slice(-8).map((item) => ({ role: item.role === 'assistant' ? 'model' : 'user', parts: [{ text: item.content }] })),
            { role: 'user', parts: [{ text: prompt.trim() }] },
          ]
          const upstream = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
            body: JSON.stringify({ systemInstruction: { parts: [{ text: systemPrompt }] }, contents, generationConfig: { temperature: 0.8, maxOutputTokens: Math.max(256, Math.min(1400, Number(maxOutputTokens) || 900)) } }),
          })
          const payload = await upstream.json()
          if (!upstream.ok) {
            response.statusCode = upstream.status
            throw new Error(payload.error?.message || 'The script model could not complete the request.')
          }
          const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('').trim()
          if (!text) throw new Error('The model returned an empty script. Try refining the brief.')
          response.statusCode = 200
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify({ text, usage: payload.usageMetadata || null, model: 'gemini-3.5-flash' }))
        } catch (error) {
          if (!response.headersSent) response.setHeader('Content-Type', 'application/json')
          if (response.statusCode < 400) response.statusCode = 500
          response.end(JSON.stringify({ error: error.message || 'Script generation failed.' }))
        }
      })
    },
  }
}

const VIDEO_RATES_PER_SECOND = { '360p': 0.023, '720p': 0.07, '1080p': 0.104, '4k': 0.209 }

function videoGenerationApi(apiKey) {
  return {
    name: 'video-generation-api',
    configureServer(server) {
      server.middlewares.use('/api/generate-video', async (request, response) => {
        response.setHeader('Cache-Control', 'no-store')
        if (request.method !== 'POST') {
          response.statusCode = 405
          response.end('Method not allowed')
          return
        }
        const json = (status, data) => {
          response.statusCode = status
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify(data))
        }
        if (!apiKey) {
          json(503, { error: 'Set GEMINI_API_KEY in .env.local and restart the dev server before generating video.' })
          return
        }
        try {
          let rawBody = ''
          for await (const chunk of request) {
            rawBody += chunk
            if (rawBody.length > 80_000) throw new Error('Video generation request is too large.')
          }
          const { prompt, duration, aspectRatio, resolution, maxSpendUsd } = JSON.parse(rawBody || '{}')
          const safeDuration = Number(duration)
          const rate = VIDEO_RATES_PER_SECOND[resolution]
          if (!prompt?.trim()) return json(400, { error: 'Generate or enter a script before creating a video.' })
          if (!Number.isInteger(safeDuration) || safeDuration < 3 || safeDuration > 15) return json(400, { error: 'Gemini Omni supports clips from 3 to 15 seconds.' })
          if (!['9:16', '16:9'].includes(aspectRatio)) return json(400, { error: 'Choose portrait (9:16) or landscape (16:9) video.' })
          if (!rate) return json(400, { error: 'Choose a supported output resolution.' })
          const estimateUsd = safeDuration * rate
          if (!Number.isFinite(maxSpendUsd) || maxSpendUsd < estimateUsd) return json(402, { error: `This clip is estimated at $${estimateUsd.toFixed(2)}. Raise the clip budget to at least that amount to continue.`, estimateUsd })

          const upstream = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
            signal: AbortSignal.timeout(5 * 60 * 1000),
            body: JSON.stringify({
              model: 'gemini-omni-1.2-flash',
              input: prompt.trim(),
              store: false,
              response_format: { type: 'video', delivery: 'inline', aspect_ratio: aspectRatio, duration: `${safeDuration}s`, resolution },
            }),
          })
          const payload = await upstream.json()
          if (!upstream.ok) return json(upstream.status, { error: payload.error?.message || 'The video model rejected this request.' })
          const output = (payload.steps || []).filter((step) => step.type === 'model_output').flatMap((step) => step.content || []).find((item) => item.type === 'video' && item.data)
          if (!output) return json(502, { error: 'The model finished without returning an inline video. Try a shorter clip or lower resolution.' })
          const bytes = Buffer.from(output.data, 'base64')
          response.statusCode = 200
          response.setHeader('Content-Type', output.mime_type || 'video/mp4')
          response.setHeader('Content-Length', bytes.length)
          response.setHeader('X-Generation-Model', 'gemini-omni-1.2-flash')
          response.setHeader('X-Estimated-Cost-Usd', estimateUsd.toFixed(2))
          response.end(bytes)
        } catch (error) {
          json(error.name === 'TimeoutError' ? 504 : 500, { error: error.name === 'TimeoutError' ? 'Video generation took too long. Shorten the clip or try again.' : error.message || 'Video generation failed.' })
        }
      })
    },
  }
}

function providerStatusApi(apiKey) {
  return {
    name: 'provider-status-api',
    configureServer(server) {
      server.middlewares.use('/api/providers', (request, response) => {
        response.setHeader('Cache-Control', 'no-store')
        response.setHeader('Content-Type', 'application/json')
        if (request.method !== 'GET') {
          response.statusCode = 405
          response.end(JSON.stringify({ error: 'Method not allowed' }))
          return
        }
        response.statusCode = 200
        response.end(JSON.stringify({ providers: [{ id: 'google', name: 'Google Gemini', connected: Boolean(apiKey), models: apiKey ? ['gemini-3.5-flash', 'gemini-omni-1.2-flash'] : [] }] }))
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), ideaBoardApi(env.GEMINI_API_KEY), videoGenerationApi(env.GEMINI_API_KEY), providerStatusApi(env.GEMINI_API_KEY)],
  }
})
