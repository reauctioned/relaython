const VIDEO_ASSET_DB = 'technergy.media.v2';

function openVideoAssetStore() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(VIDEO_ASSET_DB, 2);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains('videos')) request.result.createObjectStore('videos');
      if (!request.result.objectStoreNames.contains('images')) request.result.createObjectStore('images');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function storeVideoAsset(id, blob) {
  const db = await openVideoAssetStore();
  try {
    await new Promise((resolve, reject) => {
      const transaction = db.transaction('videos', 'readwrite');
      transaction.objectStore('videos').put(blob, id);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export async function readVideoAsset(id) {
  const db = await openVideoAssetStore();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction('videos', 'readonly').objectStore('videos').get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

async function writeAsset(storeName, id, blob, mode = 'readonly') {
  const db = await openVideoAssetStore();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, mode);
      const store = transaction.objectStore(storeName);
      const request = mode === 'readwrite' ? store.put(blob, id) : store.get(id);
      request.onsuccess = () => resolve(mode === 'readwrite' ? true : (request.result || null));
      request.onerror = () => reject(request.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally { db.close(); }
}

export const storeImageAsset = (id, blob) => writeAsset('images', id, blob, 'readwrite');
export const readImageAsset = (id) => writeAsset('images', id, null, 'readonly');

export async function deleteTemplateMediaAssets(templateId) {
  const db = await openVideoAssetStore();
  const exactVideoId = `video-${templateId}`;
  const prefixes = [`image-${templateId}-`, `video-${templateId}-`, `brand-logo-${templateId}-`, `brand-reference-${templateId}-`];
  try {
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(['images', 'videos'], 'readwrite');
      for (const storeName of ['images', 'videos']) {
        const store = transaction.objectStore(storeName);
        const request = store.getAllKeys();
        request.onsuccess = () => {
          for (const key of request.result) {
            if (key === exactVideoId || (typeof key === 'string' && prefixes.some((prefix) => key.startsWith(prefix)))) store.delete(key);
          }
        };
        request.onerror = () => reject(request.error);
      }
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally { db.close(); }
}
