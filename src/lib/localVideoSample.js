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
