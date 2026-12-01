import { DEFAULT_SYNC_CONFIG } from '../config/defaults.js';
import { uploadDataUrlImageToCloudinary } from './cloudinary.js';

const SYNC_PATH = '/boothConfig.json';

function normalizeArray(value) {
  if (Array.isArray(value)) return value;
  if (value && typeof value === 'object') return Object.values(value);
  return [];
}

/**
 * Normalize a Firebase Realtime Database base URL (strip trailing slashes / .json).
 */
export function normalizeDbUrl(dbUrl = DEFAULT_SYNC_CONFIG.firebaseDbUrl) {
  const raw = String(dbUrl || '').trim();
  if (!raw) return '';
  return raw.replace(/\/+$/, '').replace(/\.json$/i, '');
}

/**
 * Build the REST endpoint URL for shared booth configuration.
 */
export function getSyncEndpoint(dbUrl = DEFAULT_SYNC_CONFIG.firebaseDbUrl) {
  const base = normalizeDbUrl(dbUrl);
  return base ? `${base}${SYNC_PATH}` : '';
}

/**
 * Convert raw Firebase payload into clean local state slices.
 * Returns null if remote database has not been initialized yet.
 */
export function parseRemoteBoothConfig(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const hasKnownSlice =
    'updatedAt' in raw ||
    'customTemplates' in raw ||
    'customFrames' in raw ||
    'customStickers' in raw ||
    'landingConfig' in raw ||
    'photoConfig' in raw ||
    'customLayouts' in raw;

  if (!hasKnownSlice) return null;

  let enabledBuiltinStickerIds = null;
  if (raw.useAllBuiltinStickers === false) {
    enabledBuiltinStickerIds = normalizeArray(raw.enabledBuiltinStickerIds);
  } else if (!('useAllBuiltinStickers' in raw) && 'enabledBuiltinStickerIds' in raw) {
    enabledBuiltinStickerIds = normalizeArray(raw.enabledBuiltinStickerIds);
  }

  return {
    version: Number(raw.version) || 1,
    updatedAt: Number(raw.updatedAt) || 0,
    clientId: raw.clientId || '',
    customTemplates: normalizeArray(raw.customTemplates),
    customFrames: normalizeArray(raw.customFrames),
    customStickers: normalizeArray(raw.customStickers),
    enabledBuiltinStickerIds,
    customLayouts: normalizeArray(raw.customLayouts),
    landingConfig: raw.landingConfig && typeof raw.landingConfig === 'object' ? raw.landingConfig : null,
    photoConfig: raw.photoConfig && typeof raw.photoConfig === 'object' ? raw.photoConfig : null,
  };
}

/**
 * Serialize booth state slices for Firebase RTDB, preserving empty arrays & null builtin filter.
 */
export function serializeBoothConfig(state, clientId = '') {
  return {
    version: 1,
    updatedAt: Date.now(),
    clientId,
    customTemplates: Array.isArray(state.customTemplates) ? state.customTemplates : [],
    customFrames: Array.isArray(state.customFrames) ? state.customFrames : [],
    customStickers: Array.isArray(state.customStickers) ? state.customStickers : [],
    useAllBuiltinStickers: state.enabledBuiltinStickerIds === null,
    enabledBuiltinStickerIds: Array.isArray(state.enabledBuiltinStickerIds)
      ? state.enabledBuiltinStickerIds
      : [],
    customLayouts: Array.isArray(state.customLayouts) ? state.customLayouts : [],
    landingConfig: state.landingConfig || {},
    photoConfig: state.photoConfig || {},
  };
}

/**
 * Upload any inline data:image assets inside frames, stickers, or landing bgImage
 * to Cloudinary so Firebase stores compact HTTPS CDN URLs accessible from all devices.
 */
export async function migrateInlineAssetsToCloud(state, cloudConfig) {
  let changed = false;

  const customFrames = Array.isArray(state.customFrames) ? [...state.customFrames] : [];
  for (let i = 0; i < customFrames.length; i++) {
    const frame = customFrames[i];
    if (!frame || typeof frame !== 'object') continue;
    let nextFrame = frame;
    if (typeof frame.src === 'string' && frame.src.startsWith('data:image')) {
      const cdnUrl = await uploadDataUrlImageToCloudinary(frame.src, cloudConfig);
      nextFrame = { ...nextFrame, src: cdnUrl };
      changed = true;
    }
    if (typeof frame.imageUrl === 'string' && frame.imageUrl.startsWith('data:image')) {
      const cdnUrl = await uploadDataUrlImageToCloudinary(frame.imageUrl, cloudConfig);
      nextFrame = { ...nextFrame, imageUrl: cdnUrl };
      changed = true;
    }
    customFrames[i] = nextFrame;
  }

  const customStickers = Array.isArray(state.customStickers) ? [...state.customStickers] : [];
  for (let i = 0; i < customStickers.length; i++) {
    const st = customStickers[i];
    if (typeof st === 'string' && st.startsWith('data:image')) {
      const cdnUrl = await uploadDataUrlImageToCloudinary(st, cloudConfig);
      customStickers[i] = cdnUrl;
      changed = true;
    }
  }

  let landingConfig = state.landingConfig;
  if (
    landingConfig &&
    typeof landingConfig.bgImage === 'string' &&
    landingConfig.bgImage.startsWith('data:image')
  ) {
    const cdnUrl = await uploadDataUrlImageToCloudinary(landingConfig.bgImage, cloudConfig);
    landingConfig = { ...landingConfig, bgImage: cdnUrl };
    changed = true;
  }

  return {
    changed,
    state: {
      ...state,
      customFrames,
      customStickers,
      landingConfig,
    },
  };
}

/**
 * Fetch shared booth configuration once from Firebase RTDB.
 */
export async function fetchCloudBoothConfig(dbUrl = DEFAULT_SYNC_CONFIG.firebaseDbUrl) {
  const endpoint = getSyncEndpoint(dbUrl);
  if (!endpoint) throw new Error('ไม่ได้ตั้งค่าลิงก์ฐานข้อมูล Cloud Sync');

  const res = await fetch(endpoint, { method: 'GET', cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`ดึงข้อมูลจาก Cloud ไม่สำเร็จ (HTTP ${res.status})`);
  }
  const raw = await res.json();
  return parseRemoteBoothConfig(raw);
}

/**
 * Upload inline images to Cloudinary (if any) and save shared config to Firebase RTDB.
 */
export async function pushCloudBoothConfig(
  state,
  cloudConfig,
  { dbUrl = DEFAULT_SYNC_CONFIG.firebaseDbUrl, clientId = '' } = {}
) {
  const endpoint = getSyncEndpoint(dbUrl);
  if (!endpoint) throw new Error('ไม่ได้ตั้งค่าลิงก์ฐานข้อมูล Cloud Sync');

  const migrated = await migrateInlineAssetsToCloud(state, cloudConfig);
  const payload = serializeBoothConfig(migrated.state, clientId);

  const res = await fetch(endpoint, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(`บันทึกข้อมูลขึ้น Cloud ไม่สำเร็จ (HTTP ${res.status})`);
  }

  const saved = await res.json();
  return {
    migratedState: migrated.changed ? migrated.state : null,
    remote: parseRemoteBoothConfig(saved) || parseRemoteBoothConfig(payload),
  };
}

/**
 * Subscribe to real-time updates from Firebase RTDB via Server-Sent Events (EventSource).
 * Falls back cleanly if EventSource is unavailable. Returns an unsubscribe function.
 */
export function subscribeCloudBoothConfig(
  dbUrl = DEFAULT_SYNC_CONFIG.firebaseDbUrl,
  { onData, onError } = {}
) {
  const endpoint = getSyncEndpoint(dbUrl);
  if (!endpoint || typeof EventSource === 'undefined') {
    return () => {};
  }

  let closed = false;
  const es = new EventSource(endpoint);

  const handleRootOrNestedEvent = async (event) => {
    if (closed) return;
    try {
      const msg = JSON.parse(event.data || '{}');
      if (msg.path === '/' && event.type === 'put') {
        const parsed = parseRemoteBoothConfig(msg.data);
        if (parsed && onData) onData(parsed);
        return;
      }
      // Partial update or nested path: refetch clean full snapshot
      const latest = await fetchCloudBoothConfig(dbUrl);
      if (!closed && latest && onData) onData(latest);
    } catch (err) {
      if (!closed && onError) onError(err);
    }
  };

  es.addEventListener('put', handleRootOrNestedEvent);
  es.addEventListener('patch', handleRootOrNestedEvent);
  es.onerror = () => {
    // EventSource retries automatically; surface transient notice only if closed
    if (closed || es.readyState === EventSource.CLOSED) {
      if (onError) onError(new Error('การเชื่อมต่อ Real-time Cloud ถูกปิด'));
    }
  };

  return () => {
    closed = true;
    try {
      es.close();
    } catch {
      // ignore
    }
  };
}
