export function getLocalVideoSceneSettings(template) {
  const style = template.styleVault || {};
  const colors = Array.isArray(style.colorPalette) ? style.colorPalette.filter((color) => /^#[0-9a-f]{6}$/i.test(color?.hex || '')) : [];
  const cueColors = String(style.colorCues || '').match(/#[0-9a-f]{3}(?:[0-9a-f]{3})?\b/gi) || [];
  const roleColor = (role) => colors.find((color) => String(color.role || '').toLowerCase().includes(role))?.hex;
  const luminance = (hex) => {
    const values = hex.slice(1).match(/.{2}/g).map((part) => parseInt(part, 16) / 255).map((value) => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2);
    return .2126 * values[0] + .7152 * values[1] + .0722 * values[2];
  };
  const darkBrandColor = colors.find((color) => luminance(color.hex) < .32)?.hex;
  const background = roleColor('background') || darkBrandColor || '#10232A';
  const palette = {
    bg: background,
    primary: roleColor('primary') || colors[0]?.hex || cueColors[0] || '#224b55',
    secondary: roleColor('secondary') || colors[1]?.hex || cueColors[1] || '#10B981',
    accent: roleColor('accent') || colors[2]?.hex || cueColors[2] || '#ffd34d',
    text: roleColor('text') || (luminance(background) < .45 ? '#FFFFFF' : '#101719'),
    shadow: roleColor('shadow') || '#081015',
  };
  const inspirationReferences = (template.inspirationReferences || [])
    .filter((reference) => reference?.included !== false && Number(reference?.influence ?? 50) > 0)
    .slice(0, 12)
    .map(({ label, priority, influence, elements, notes, palette }) => ({ label, priority, influence, elements, notes, palette }));
  const inspirationStyle = [style.visualStyle, template.tone].filter(Boolean).join(' · ');
  const script = String(template.ideaBoard?.script || '');
  const ctaText = script.match(/(?:call\s+to\s+action|cta)\s*:\s*([^\n]+)/i)?.[1]?.replace(/[*_`]/g, '').trim().slice(0, 100)
    || String(style.preferredPhrases || '').split(/[\n.!?]/)[0].trim().slice(0, 100)
    || 'Discover more';
  return {
    brandName: style.brandName || template.title,
    badgeText: template.code ? `${template.code} · CAMPAIGN` : 'CAMPAIGN IDEA',
    ctaText,
    palette,
    inspirationStyle: [inspirationStyle, ...inspirationReferences.map((reference) => `${reference.label} (${reference.influence}%): ${reference.notes || ''}`)].filter(Boolean).join(' · '),
    trendKeywords: template.trendKeywords || [],
    trendAngles: template.trendAngles || {},
    inspirationReferences,
    colors: paletteColorsFromReferences(inspirationReferences, palette),
  };
}

function paletteColorsFromReferences(references, brandPalette) {
  const colorReference = references.find((reference) => (reference.elements || []).includes('colors') && (reference.palette || []).some((color) => /^#[0-9a-f]{6}$/i.test(color?.hex || '')));
  const referenceColors = (colorReference?.palette || []).filter((color) => /^#[0-9a-f]{6}$/i.test(color.hex)).map((color) => color.hex);
  return referenceColors.length ? referenceColors : [brandPalette.primary, brandPalette.secondary, brandPalette.accent].filter(Boolean);
}

export async function renderHtmlMp4(options) {
  const response = await fetch('/api/render-local-video', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error || 'Local MP4 rendering failed.');
  }
  const blob = await response.blob();
  if (blob.type !== 'video/mp4') throw new Error('The local renderer returned an unsupported video file.');
  return blob;
}

export async function renderLocalSample({ title, script, prompt, style, duration, aspectRatio }) {
  const canvas = document.createElement('canvas');
  canvas.width = aspectRatio === '9:16' ? 360 : 640;
  canvas.height = aspectRatio === '9:16' ? 640 : 360;
  const context = canvas.getContext('2d');
  if (!context || !canvas.captureStream || typeof MediaRecorder === 'undefined') throw new Error('This browser does not support local sample video rendering. Try the latest Chrome or Edge.');
  const stream = canvas.captureStream(24);
  const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((type) => MediaRecorder.isTypeSupported(type));
  if (!mimeType) throw new Error('This browser cannot encode a sample video. Try the latest Chrome or Edge.');
  const recorder = new MediaRecorder(stream, { mimeType });
  const chunks = [];
  recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
  const done = new Promise((resolve, reject) => { recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType.split(';')[0] })); recorder.onerror = () => reject(new Error('The browser could not encode the sample video.')); });
  const frames = Math.max(3, Math.ceil(duration * 24));
  const heading = (title || 'Campaign sample').slice(0, 72);
  const scriptText = (String(script || '').replace(/[#*_`]/g, '').split('\n').find((line) => line.trim()) || prompt || style || 'A polished campaign begins with one clear idea.').slice(0, 120);
  recorder.start();
  for (let frame = 0; frame < frames; frame += 1) {
    const progress = frame / frames;
    const w = canvas.width;
    const h = canvas.height;
    const gradient = context.createLinearGradient(0, h * progress, w, h * (1 - progress));
    gradient.addColorStop(0, '#111827');
    gradient.addColorStop(0.52, '#224b55');
    gradient.addColorStop(1, '#0b0f17');
    context.fillStyle = gradient;
    context.fillRect(0, 0, w, h);
    context.globalAlpha = 0.22;
    context.fillStyle = '#10B981';
    context.beginPath();
    context.arc(w * (0.15 + progress * 0.7), h * 0.22, Math.min(w, h) * 0.22, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
    context.fillStyle = '#ffd34d';
    context.fillRect(w * 0.09, h * 0.12, w * 0.12, 5);
    context.fillStyle = '#ffffff';
    context.font = `700 ${Math.round(w * 0.065)}px Arial`;
    context.textAlign = 'left';
    context.textBaseline = 'top';
    const words = heading.split(/\s+/);
    let line = '';
    let y = h * 0.22;
    const maxWidth = w * 0.82;
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (context.measureText(candidate).width > maxWidth && line) { context.fillText(line, w * 0.09, y); y += w * 0.085; line = word; }
      else line = candidate;
    }
    if (line) context.fillText(line, w * 0.09, y);
    context.fillStyle = 'rgba(255,255,255,.76)';
    context.font = `400 ${Math.round(w * 0.034)}px Arial`;
    const excerpt = scriptText.length > 72 ? `${scriptText.slice(0, 69)}…` : scriptText;
    let excerptLine = '';
    y += h * 0.11;
    for (const word of excerpt.split(/\s+/)) {
      const candidate = excerptLine ? `${excerptLine} ${word}` : word;
      if (context.measureText(candidate).width > maxWidth && excerptLine) { context.fillText(excerptLine, w * 0.09, y); y += w * 0.05; excerptLine = word; }
      else excerptLine = candidate;
    }
    if (excerptLine) context.fillText(excerptLine, w * 0.09, y);
    context.fillStyle = 'rgba(255,255,255,.48)';
    context.font = `600 ${Math.round(w * 0.024)}px Arial`;
    context.fillText('TECHNERGY  ·  FREE SAMPLE RENDER', w * 0.09, h * 0.9);
    await new Promise((resolve) => setTimeout(resolve, 1000 / 24));
  }
  recorder.stop();
  stream.getTracks().forEach((track) => track.stop());
  return done;
}
