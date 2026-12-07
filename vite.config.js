import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { createHmac, randomBytes } from 'node:crypto'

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
          const trendKeywords = Array.isArray(template?.trendKeywords) ? template.trendKeywords.filter((keyword) => typeof keyword === 'string').slice(0, 20) : []
          const systemPrompt = [
            'You are the short-form video scriptwriter for Technergy campaigns.',
            'Turn the user brief into a practical, original short-form video script. Respect the selected campaign template and style notes.',
            'Return a clear title, hook, timed scene-by-scene visual direction and spoken/on-screen lines, then a caption and call to action.',
            'Keep the script concise for a 15–30 second vertical social video. Avoid unsupported factual claims and generic hype.',
            `Campaign template: ${template?.title || 'Untitled'}; goal and context: ${template?.description || 'Not specified'}; tone: ${template?.tone || 'Conversational'}.`,
            `Voice: ${style.voice || 'Clear, human, specific.'}; visual style: ${style.visualStyle || 'Not specified'}; preferred phrases: ${style.preferredPhrases || 'None'}; avoid: ${style.avoidList || 'None'}; colors: ${style.colorCues || 'None'}.`,
            `Optional trend keywords selected by the user: ${trendKeywords.length ? trendKeywords.join(', ') : 'None'}. Use only when relevant to the campaign and audience; do not force a trend, invent popularity statistics, or make unsupported claims.`,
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

function trendDiscoveryApi() {
  const cache = new Map()
  const allowedGeos = new Set(['NP', 'US', 'GB', 'IN', 'CA', 'AU', 'DE', 'FR', 'JP', 'BR'])
  const decodeXml = (value = '') => value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .trim()
  const tagValue = (block, tag) => decodeXml(block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i'))?.[1] || '')
  return {
    name: 'trend-discovery-api',
    configureServer(server) {
      server.middlewares.use('/api/trends', async (request, response) => {
        response.setHeader('Cache-Control', 'no-store')
        response.setHeader('Content-Type', 'application/json')
        const json = (status, body) => { response.statusCode = status; response.end(JSON.stringify(body)) }
        if (request.method !== 'GET') return json(405, { error: 'Method not allowed' })
        try {
          const url = new URL(request.url, 'http://localhost')
          const geo = (url.searchParams.get('geo') || 'NP').toUpperCase()
          if (!allowedGeos.has(geo)) return json(400, { error: 'Choose a supported country region.' })
          const cached = cache.get(geo)
          if (cached && Date.now() - cached.fetchedAt < 15 * 60 * 1000) return json(200, cached)
          const feedUrl = new URL('https://trends.google.com/trending/rss')
          feedUrl.searchParams.set('geo', geo)
          const upstream = await fetch(feedUrl, { headers: { 'User-Agent': 'TechnergyEngine/1.0 (local trend discovery)' }, signal: AbortSignal.timeout(15000) })
          if (!upstream.ok) return json(502, { error: `Google Trends returned ${upstream.status}. Try again shortly.` })
          const xml = await upstream.text()
          const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].map(([, block], index) => ({
            id: `${geo}-${index}-${Buffer.from(tagValue(block, 'title')).toString('base64url').slice(0, 12)}`,
            query: tagValue(block, 'title'),
            traffic: tagValue(block, 'ht:approx_traffic'),
            publishedAt: tagValue(block, 'pubDate'),
            link: tagValue(block, 'link'),
          })).filter((item) => item.query).slice(0, 25)
          if (!items.length) return json(502, { error: 'The trend feed returned no usable topics. Try again later.' })
          const result = { geo, source: 'Google Trends Trending Now RSS', sourceUrl: feedUrl.toString(), fetchedAt: new Date().toISOString(), items }
          cache.set(geo, result)
          return json(200, result)
        } catch (error) {
          return json(error.name === 'TimeoutError' ? 504 : 502, { error: error.name === 'TimeoutError' ? 'Google Trends took too long to respond.' : 'Could not load Google Trends. Check your connection and try again.' })
        }
      })
    },
  }
}

function metaSocialApi({ appId, appSecret, redirectUri }) {
  const graphVersion = 'v27.0'
  const oauthStates = new Map()
  const pages = new Map()
  let userAccessToken = ''
  let oauthConnected = false
  let connectionIssue = ''
  const configured = Boolean(appId && appSecret && redirectUri)
  const appSecretProof = (token) => createHmac('sha256', appSecret).update(token).digest('hex')

  return {
    name: 'meta-social-api',
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        if (!request.url?.startsWith('/api/meta/')) return next()
        response.setHeader('Cache-Control', 'no-store')
        response.setHeader('X-Content-Type-Options', 'nosniff')
        const sendJson = (status, data) => {
          response.statusCode = status
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify(data))
        }
        const redirect = (url) => {
          response.statusCode = 302
          response.setHeader('Location', url)
          response.end()
        }
        try {
          const url = new URL(request.url, 'http://localhost')
          if (url.pathname === '/api/meta/status' && request.method === 'GET') {
            sendJson(200, { configured, connected: oauthConnected, hasPages: pages.size > 0, connectionIssue, pages: [...pages.values()].map(({ id, name, picture }) => ({ id, name, picture })) })
            return
          }
          if (url.pathname === '/api/meta/connect' && request.method === 'GET') {
            if (!configured) return sendJson(503, { error: 'Add META_APP_ID, META_APP_SECRET, and META_REDIRECT_URI to .env.local, then restart Vite.' })
            const state = randomBytes(24).toString('hex')
            oauthStates.set(state, Date.now())
            const authorize = new URL(`https://www.facebook.com/${graphVersion}/dialog/oauth`)
            authorize.search = new URLSearchParams({ client_id: appId, redirect_uri: redirectUri, state, response_type: 'code', scope: 'pages_show_list,pages_read_engagement,pages_manage_posts' }).toString()
            redirect(authorize.toString())
            return
          }
          if (url.pathname === '/api/meta/callback' && request.method === 'GET') {
            if (url.searchParams.has('error')) {
              connectionIssue = 'Meta sign-in was canceled or denied. Review the requested permissions and try again.'
              return redirect('/?meta=denied')
            }
            const state = url.searchParams.get('state') || ''
            const issuedAt = oauthStates.get(state)
            oauthStates.delete(state)
            if (!issuedAt || Date.now() - issuedAt > 10 * 60 * 1000) return redirect('/?meta=invalid-state')
            const code = url.searchParams.get('code')
            if (!code || !configured) return redirect('/?meta=connect-failed')
            const tokenUrl = new URL(`https://graph.facebook.com/${graphVersion}/oauth/access_token`)
            tokenUrl.search = new URLSearchParams({ client_id: appId, client_secret: appSecret, redirect_uri: redirectUri, code }).toString()
            const shortTokenResponse = await fetch(tokenUrl)
            const shortToken = await shortTokenResponse.json()
            if (!shortTokenResponse.ok || !shortToken.access_token) throw new Error(shortToken.error?.message || 'Meta could not complete sign-in.')
            const longTokenUrl = new URL(`https://graph.facebook.com/${graphVersion}/oauth/access_token`)
            longTokenUrl.search = new URLSearchParams({ grant_type: 'fb_exchange_token', client_id: appId, client_secret: appSecret, fb_exchange_token: shortToken.access_token }).toString()
            const longTokenResponse = await fetch(longTokenUrl)
            const longToken = await longTokenResponse.json()
            userAccessToken = longToken.access_token || shortToken.access_token
            oauthConnected = true
            const accountsUrl = new URL(`https://graph.facebook.com/${graphVersion}/me/accounts`)
            accountsUrl.search = new URLSearchParams({ fields: 'id,name,picture{url},access_token,tasks', access_token: userAccessToken, appsecret_proof: appSecretProof(userAccessToken) }).toString()
            const accountsResponse = await fetch(accountsUrl)
            const accounts = await accountsResponse.json()
            if (!accountsResponse.ok) throw new Error(accounts.error?.message || 'Could not load managed Facebook Pages.')
            pages.clear()
            for (const page of accounts.data || []) {
              if (page.id && page.access_token) pages.set(page.id, { id: page.id, name: page.name || 'Facebook Page', picture: page.picture?.data?.url || '', accessToken: page.access_token, tasks: page.tasks || [] })
            }
            connectionIssue = pages.size ? '' : 'Meta approved sign-in, but no manageable Facebook Pages were returned. Check that this Facebook account has a Page role and grant the app pages_show_list and pages_read_engagement.'
            return redirect(pages.size ? '/?meta=connected' : '/?meta=no-pages')
          }
          if (url.pathname === '/api/meta/disconnect' && request.method === 'POST') {
            pages.clear()
            userAccessToken = ''
            oauthConnected = false
            connectionIssue = ''
            return sendJson(200, { connected: false })
          }
          if (url.pathname === '/api/meta/publish-video' && request.method === 'POST') {
            if (!configured || !userAccessToken) return sendJson(401, { error: 'Connect a Facebook Page before publishing.' })
            const pageId = url.searchParams.get('pageId') || ''
            const page = pages.get(pageId)
            if (!page) return sendJson(403, { error: 'Choose a Facebook Page connected to this workspace.' })
            const receivedMimeType = request.headers['content-type'] || ''
            const mimeType = receivedMimeType.split(';', 1)[0].trim().toLowerCase()
            if (!/^video\/[a-z0-9.+-]+$/.test(mimeType)) return sendJson(400, { error: 'Upload a video file with a valid video MIME type.' })
            const chunks = []
            let size = 0
            for await (const chunk of request) {
              size += chunk.length
              if (size > 200 * 1024 * 1024) return sendJson(413, { error: 'Videos must be 200 MB or smaller in this prototype.' })
              chunks.push(chunk)
            }
            const video = Buffer.concat(chunks)
            if (!video.length) return sendJson(400, { error: 'The video file is empty.' })
            const extension = mimeType === 'video/webm' ? 'webm' : mimeType === 'video/quicktime' ? 'mov' : 'mp4'
            const uploadUrl = new URL(`https://graph.facebook.com/${graphVersion}/${appId}/uploads`)
            uploadUrl.search = new URLSearchParams({ file_name: `technergy-campaign.${extension}`, file_length: String(video.length), file_type: mimeType, access_token: userAccessToken, appsecret_proof: appSecretProof(userAccessToken) }).toString()
            const uploadInitResponse = await fetch(uploadUrl, { method: 'POST' })
            const uploadInit = await uploadInitResponse.json()
            if (!uploadInitResponse.ok || !uploadInit.id) throw new Error(uploadInit.error?.message || 'Could not start the Meta video upload.')
            const uploadResponse = await fetch(`https://graph.facebook.com/${graphVersion}/${uploadInit.id}`, {
              method: 'POST', headers: { Authorization: `OAuth ${userAccessToken}`, 'file_offset': '0', 'Content-Type': 'application/octet-stream', 'appsecret_proof': appSecretProof(userAccessToken) }, body: video,
            })
            const uploaded = await uploadResponse.json()
            if (!uploadResponse.ok || !uploaded.h) throw new Error(uploaded.error?.message || 'Meta could not receive the video file.')
            const form = new FormData()
            form.set('access_token', page.accessToken)
            form.set('appsecret_proof', appSecretProof(page.accessToken))
            form.set('title', url.searchParams.get('title') || 'Technergy campaign')
            form.set('description', url.searchParams.get('caption') || '')
            form.set('fbuploader_video_file_chunk', uploaded.h)
            const publishResponse = await fetch(`https://graph-video.facebook.com/${graphVersion}/${pageId}/videos`, { method: 'POST', body: form })
            const published = await publishResponse.json()
            if (!publishResponse.ok || !published.id) throw new Error(published.error?.message || 'Meta could not publish the video.')
            let permalinkUrl = ''
            const permalinkRequest = new URL(`https://graph.facebook.com/${graphVersion}/${published.id}`)
            permalinkRequest.search = new URLSearchParams({ fields: 'permalink_url', access_token: page.accessToken, appsecret_proof: appSecretProof(page.accessToken) }).toString()
            try {
              const permalinkResponse = await fetch(permalinkRequest)
              const permalink = await permalinkResponse.json()
              if (permalinkResponse.ok && typeof permalink.permalink_url === 'string' && new URL(permalink.permalink_url).hostname.endsWith('facebook.com')) permalinkUrl = permalink.permalink_url
            } catch { /* The post succeeded; a missing permalink must not mark publishing as failed. */ }
            return sendJson(200, { id: published.id, pageId, pageName: page.name, permalinkUrl, publishedAt: new Date().toISOString() })
          }
          sendJson(404, { error: 'Unknown Meta API endpoint.' })
        } catch (error) {
          if (!response.headersSent) {
            if (request.url?.startsWith('/api/meta/callback')) {
              connectionIssue = error.message || 'Meta could not finish connecting. Check the app permissions and try again.'
              return redirect('/?meta=connect-failed')
            }
            sendJson(500, { error: error.message || 'Meta request failed.' })
          }
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), ideaBoardApi(env.GEMINI_API_KEY), videoGenerationApi(env.GEMINI_API_KEY), providerStatusApi(env.GEMINI_API_KEY), trendDiscoveryApi(), metaSocialApi({ appId: env.META_APP_ID, appSecret: env.META_APP_SECRET, redirectUri: env.META_REDIRECT_URI })],
  }
})
