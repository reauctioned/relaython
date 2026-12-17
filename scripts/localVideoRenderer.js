import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import ffmpegPath from 'ffmpeg-static'

const scenePath = fileURLToPath(new URL('../src/video/scene.html', import.meta.url))
const DEFAULT_FPS = 30

function browserExecutable() {
  const configured = process.env.VIDEO_CHROME_PATH || process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.CHROME_PATH
  const candidates = [
    configured,
    ...(process.platform === 'win32' ? [
      path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Google/Chrome/Application/chrome.exe'),
      path.join(process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Microsoft/Edge/Application/msedge.exe'),
      path.join(process.env.LOCALAPPDATA || '', 'Google/Chrome/Application/chrome.exe'),
      path.join(process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Google/Chrome/Application/chrome.exe'),
    ] : process.platform === 'darwin' ? [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    ] : [
      '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge',
    ]),
  ].filter(Boolean)
  return candidates.find((candidate) => existsSync(candidate)) || ''
}

function readRequest(request, maxBytes = 100_000) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    let tooLarge = false
    request.on('data', (chunk) => {
      size += chunk.length
      if (size > maxBytes) {
        tooLarge = true
      } else if (!tooLarge) {
        chunks.push(chunk)
      }
    })
    request.on('end', () => {
      if (tooLarge) {
        const error = new Error('Video scene settings are too large.')
        error.statusCode = 413
        reject(error)
      } else resolve(Buffer.concat(chunks).toString('utf8'))
    })
    request.on('error', reject)
  })
}

function cleanText(value, limit = 500) {
  return String(value || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, limit)
}

function normalizeConfig(input = {}) {
  const aspectRatio = ['9:16', '16:9'].includes(input.aspectRatio) ? input.aspectRatio : '9:16'
  const resolution = ['360p', '720p', '1080p'].includes(input.resolution) ? input.resolution : '720p'
  const duration = Math.max(3, Math.min(20, Math.round(Number(input.duration) || 8)))
  const fps = Math.max(15, Math.min(30, Math.round(Number(input.fps) || DEFAULT_FPS)))
  const longEdge = { '360p': 640, '720p': 1280, '1080p': 1920 }[resolution]
  const derivedWidth = aspectRatio === '9:16' ? Math.round(longEdge * 9 / 16) : longEdge
  const derivedHeight = aspectRatio === '9:16' ? longEdge : Math.round(longEdge * 9 / 16)
  const requestedWidth = Math.round(Number(input.width))
  const requestedHeight = Math.round(Number(input.height))
  const customDimensionsValid = requestedWidth >= 320 && requestedHeight >= 320 && requestedWidth <= 1920 && requestedHeight <= 1920
  const width = customDimensionsValid ? requestedWidth - requestedWidth % 2 : derivedWidth - derivedWidth % 2
  const height = customDimensionsValid ? requestedHeight - requestedHeight % 2 : derivedHeight - derivedHeight % 2
  const colors = (Array.isArray(input.colors) ? input.colors : []).filter((color) => /^#[0-9a-f]{6}$/i.test(color)).slice(0, 5)
  const requestedPalette = input.palette && typeof input.palette === 'object' ? input.palette : {}
  const paletteFallbacks = { bg: colors[0] || '#224b55', primary: colors[0] || '#224b55', secondary: colors[1] || '#10B981', accent: colors[2] || '#ffd34d', text: '#FFFFFF', shadow: '#081015' }
  const palette = Object.fromEntries(Object.entries(paletteFallbacks).map(([key, fallback]) => [key, /^#[0-9a-f]{6}$/i.test(requestedPalette[key] || '') ? requestedPalette[key] : fallback]))
  const trendKeywords = (Array.isArray(input.trendKeywords) ? input.trendKeywords : []).map((keyword) => cleanText(keyword, 80)).filter(Boolean).slice(0, 12)
  const inspirationReferences = (Array.isArray(input.inspirationReferences) ? input.inspirationReferences : [])
    .filter((reference) => reference && reference.included !== false && Number(reference.influence) > 0)
    .slice(0, 12)
    .map((reference) => ({
      label: cleanText(reference.label, 80),
      priority: ['primary', 'secondary', 'subtle'].includes(reference.priority) ? reference.priority : 'secondary',
      influence: Math.max(0, Math.min(100, Number(reference.influence) || 0)),
      elements: (Array.isArray(reference.elements) ? reference.elements : []).filter((element) => typeof element === 'string').slice(0, 8),
      notes: cleanText(reference.notes, 400),
      palette: (Array.isArray(reference.palette) ? reference.palette : []).filter((color) => /^#[0-9a-f]{6}$/i.test(color?.hex || '')).slice(0, 5).map((color) => ({ name: cleanText(color.name, 40), hex: color.hex.toUpperCase() })),
    }))
  return {
    title: cleanText(input.title, 120) || 'Campaign idea',
    brandName: cleanText(input.brandName, 56) || cleanText(input.title, 56) || 'Campaign idea',
    badgeText: cleanText(input.badgeText, 64) || 'CAMPAIGN IDEA',
    ctaText: cleanText(input.ctaText, 100) || '',
    script: cleanText(input.script, 4000),
    prompt: cleanText(input.prompt, 1000),
    visualStyle: cleanText(input.visualStyle, 600),
    inspirationStyle: cleanText(input.inspirationStyle, 1600),
    tagline: cleanText(input.tagline, 140),
    trendKeywords,
    trendAngles: input.trendAngles && typeof input.trendAngles === 'object' ? Object.fromEntries(Object.entries(input.trendAngles).slice(0, 12).map(([keyword, angle]) => [cleanText(keyword, 80), cleanText(angle, 240)]).filter(([keyword, angle]) => keyword && angle)) : {},
    inspirationReferences,
    duration,
    aspectRatio,
    resolution,
    fps,
    width,
    height,
    palette,
    colors,
  }
}

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const process = spawn(ffmpegPath, args, { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] })
    let stderr = ''
    process.stderr.on('data', (chunk) => { if (stderr.length < 6000) stderr += chunk.toString() })
    process.on('error', reject)
    process.on('close', (code) => code === 0 ? resolve() : reject(new Error(`FFmpeg could not encode the MP4. ${stderr.slice(-1600)}`)))
  })
}

export async function renderDeterministicVideo(input) {
  if (!ffmpegPath || !existsSync(ffmpegPath)) throw new Error('FFmpeg is unavailable. Reinstall dependencies with npm install.')
  const executablePath = browserExecutable()
  if (!executablePath) throw new Error('Could not find local Chrome or Edge. Set VIDEO_CHROME_PATH in .env.local to its executable path, then restart the dev server.')
  const config = normalizeConfig(input)
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'relaython-mp4-'))
  const outputPath = path.join(tempDir, 'campaign.mp4')
  let browser
  try {
    const html = await readFile(scenePath, 'utf8')
    browser = await chromium.launch({ headless: true, executablePath, args: ['--no-sandbox', '--disable-setuid-sandbox'] })
    const page = await browser.newPage({ viewport: { width: config.width, height: config.height }, deviceScaleFactor: 1 })
    await page.setContent(html, { waitUntil: 'load' })
    await page.evaluate((videoConfig) => window.setVideoConfig(videoConfig), config)
    const frameCount = config.duration * config.fps
    for (let frame = 0; frame < frameCount; frame += 1) {
      await page.evaluate((time) => window.renderFrame(time), frame / config.fps)
      await page.screenshot({ path: path.join(tempDir, `frame-${String(frame).padStart(5, '0')}.png`), type: 'png' })
    }
    await runFfmpeg([
      '-hide_banner', '-loglevel', 'error', '-y',
      '-framerate', String(config.fps), '-i', path.join(tempDir, 'frame-%05d.png'),
      '-frames:v', String(frameCount), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18',
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', outputPath,
    ])
    return { outputPath, tempDir, config }
  } catch (error) {
    await rm(tempDir, { recursive: true, force: true }).catch(() => {})
    throw error
  } finally {
    await browser?.close().catch(() => {})
  }
}

export async function removeRenderedVideo(tempDir) {
  await rm(tempDir, { recursive: true, force: true })
}

export function localVideoRendererApi() {
  let rendering = false
  const middleware = async (request, response, next) => {
    if (!request.url?.startsWith('/api/render-local-video')) return next()
    response.setHeader('Cache-Control', 'no-store')
    const sendJson = (status, payload) => {
      response.statusCode = status
      response.setHeader('Content-Type', 'application/json')
      response.end(JSON.stringify(payload))
    }
    if (request.method !== 'POST') return sendJson(405, { error: 'Method not allowed.' })
    if (rendering) return sendJson(429, { error: 'A local video is already rendering. Wait for it to finish, then try again.' })
    let rendered
    rendering = true
    try {
      const payload = JSON.parse(await readRequest(request))
      rendered = await renderDeterministicVideo(payload)
      const bytes = await readFile(rendered.outputPath)
      response.statusCode = 200
      response.setHeader('Content-Type', 'video/mp4')
      response.setHeader('Content-Length', bytes.length)
      response.setHeader('X-Generation-Model', 'local-html-mp4')
      response.end(bytes)
    } catch (error) {
      if (!response.headersSent) sendJson(error.statusCode || (error instanceof SyntaxError ? 400 : 500), { error: error.message || 'Local video rendering failed.' })
    } finally {
      if (rendered?.tempDir) await removeRenderedVideo(rendered.tempDir)
      rendering = false
    }
  }
  return {
    name: 'local-html-mp4-renderer',
    configureServer(server) { server.middlewares.use(middleware) },
    configurePreviewServer(server) { server.middlewares.use(middleware) },
  }
}
