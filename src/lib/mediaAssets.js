const VIDEO_ASSET_DB = 'technergy.media.v1';

function openVideoAssetStore() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(VIDEO_ASSET_DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('videos');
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
