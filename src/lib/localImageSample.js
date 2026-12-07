export function createLocalSample({ title, prompt, aspectRatio, style, colors, logoDataUrl = '' }) {
  const [ratioWidth, ratioHeight] = aspectRatio.split(':').map(Number);
  const width = 1024;
  const height = Math.round(width * ratioHeight / ratioWidth);
  const escape = (value) => String(value || '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[char]));
  const palette = String(colors || '').match(/#[0-9a-f]{3,8}\b/gi) || [];
  const primary = palette[0] || '#224b55';
  const accent = palette.find((color) => color.toLowerCase() !== primary.toLowerCase()) || '#ffd34d';
  const headline = escape(title || 'Campaign sample').slice(0, 36);
  const description = escape(prompt.trim().split(/[.!?\n]/)[0].slice(0, 90) || 'A polished campaign visual');
  const descriptionLineOne = description.slice(0, 48);
  const descriptionLineTwo = description.slice(48, 96);
  const safeStyle = escape(style || 'BRAND STYLE').slice(0, 45);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="${height}" viewBox="0 0 1024 ${height}"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${primary}"/><stop offset="1" stop-color="#151b1d"/></linearGradient><radialGradient id="glow"><stop stop-color="${accent}" stop-opacity=".8"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient></defs><rect width="1024" height="${height}" fill="url(#bg)"/><circle cx="760" cy="${Math.round(height * .34)}" r="300" fill="url(#glow)" opacity=".48"/><circle cx="790" cy="${Math.round(height * .36)}" r="190" fill="none" stroke="white" stroke-opacity=".2" stroke-width="2"/><circle cx="790" cy="${Math.round(height * .36)}" r="145" fill="${accent}" fill-opacity=".16" stroke="white" stroke-opacity=".35" stroke-width="2"/><rect x="72" y="72" width="880" height="${height - 144}" rx="34" fill="none" stroke="white" stroke-opacity=".12" stroke-width="2"/><rect x="100" y="110" width="54" height="8" rx="4" fill="${accent}"/><text x="100" y="${Math.round(height * .60)}" fill="white" font-family="Arial,sans-serif" font-size="52" font-weight="700">${headline}</text><text x="100" y="${Math.round(height * .60) + 38}" fill="white" fill-opacity=".72" font-family="Arial,sans-serif" font-size="24">${descriptionLineOne}</text><text x="100" y="${Math.round(height * .60) + 72}" fill="white" fill-opacity=".72" font-family="Arial,sans-serif" font-size="24">${descriptionLineTwo}</text><text x="100" y="${height - 108}" fill="white" fill-opacity=".5" font-family="Arial,sans-serif" font-size="17" letter-spacing="4">LOCAL SAMPLE · ${safeStyle}</text><circle cx="908" cy="${height - 116}" r="22" fill="${accent}"/></svg>`;
  const safeLogo = /^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/]+=*$/i.test(logoDataUrl) ? logoDataUrl : '';
  const logoOverlay = safeLogo ? `<g><rect x="796" y="${Math.max(90, height - 230)}" width="164" height="112" rx="16" fill="#151b1d" fill-opacity=".68"/><image href="${safeLogo}" x="810" y="${Math.max(100, height - 220)}" width="136" height="92" preserveAspectRatio="xMidYMid meet"/></g>` : '';
  return new Blob([svg.replace('</svg>', `${logoOverlay}</svg>`)], { type: 'image/svg+xml' });
}

export async function convertToPng(svgBlob) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(svgBlob);
  } catch {
    const source = URL.createObjectURL(svgBlob);
    try {
      bitmap = await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('The local sample could not be decoded. Try a different aspect ratio.'));
        image.src = source;
      });
    } finally { URL.revokeObjectURL(source); }
  }
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser could not create the local image preview.');
  context.drawImage(bitmap, 0, 0);
  bitmap.close?.();
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Could not prepare the sample image for publishing.')), 'image/png'));
}
