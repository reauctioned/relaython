import { readImageAsset } from './mediaAssets';

async function toBase64(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 32_768) binary += String.fromCharCode(...bytes.subarray(offset, offset + 32_768));
  return btoa(binary);
}

export async function loadTemplateBrandInputs(template) {
  const style = template.styleVault || {};
  const assets = [];
  for (const [role, assetId] of [['logo', style.logoAssetId], ['reference', style.referenceImageAssetId]]) {
    if (!assetId) continue;
    const blob = await readImageAsset(assetId);
    if (!blob) continue;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(blob.type)) continue;
    if (blob.size > 2_000_000) throw new Error(`The Style Vault ${role} image is too large. Replace it with an image under 2 MB.`);
    assets.push({ role, mimeType: blob.type, data: await toBase64(blob) });
  }
  return assets;
}
