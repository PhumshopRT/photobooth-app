import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_FRAMES, DEFAULT_TEMPLATES } from '../config/defaults.js';

export const STORAGE_KEYS = {
  cloud: 'studio-booth-cloud',
  frames: 'studio-booth-frames',
  stickers: 'studio-booth-stickers',
  enabledBuiltinStickers: 'studio-booth-enabled-stickers',
  landing: 'studio-booth-landing',
  photo: 'studio-booth-photo',
  customLayouts: 'studio-booth-custom-layouts',
};

export function useLocalStorage(key, initialValue) {
  const mergeValue = (value) => {
    if (Array.isArray(initialValue)) {
      return Array.isArray(value) ? value : initialValue;
    }
    if (
      initialValue &&
      typeof initialValue === 'object' &&
      !Array.isArray(initialValue) &&
      value &&
      typeof value === 'object' &&
      !Array.isArray(value)
    ) {
      return { ...initialValue, ...value };
    }
    return value ?? initialValue;
  };

  const initialRef = useRef(initialValue);
  const mergeRef = useRef(mergeValue);
  initialRef.current = initialValue;
  mergeRef.current = mergeValue;

  const [storedValue, setStoredValue] = useState(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? mergeValue(JSON.parse(item)) : initialValue;
    } catch {
      return initialValue;
    }
  });

  const storedRef = useRef(storedValue);
  storedRef.current = storedValue;

  const [storageError, setStorageError] = useState('');

  const setValue = useCallback(
    (value) => {
      try {
        const valueToStore = value instanceof Function ? value(storedRef.current) : value;
        const merged = mergeRef.current(valueToStore);
        storedRef.current = merged;
        setStoredValue(merged);
        window.localStorage.setItem(key, JSON.stringify(valueToStore));
        setStorageError('');
      } catch (error) {
        setStorageError(
          error?.name === 'QuotaExceededError'
            ? 'พื้นที่จัดเก็บในเบราว์เซอร์เต็ม กรุณาลดขนาดรูปที่อัปโหลดหรือส่งออกข้อมูลสำรอง'
            : 'เบราว์เซอร์ไม่สามารถบันทึกการตั้งค่าได้ กรุณาตรวจสอบสิทธิ์การจัดเก็บ'
        );
      }
    },
    [key]
  );

  useEffect(() => {
    const onStorage = (event) => {
      if (event.key !== key) return;
      try {
        setStoredValue(event.newValue ? mergeRef.current(JSON.parse(event.newValue)) : initialRef.current);
      } catch {
        // Preserve current state on malformed external write
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key]);

  return [storedValue, setValue, storageError];
}

export function sanitizeTemplate(tpl) {
  if (!tpl || typeof tpl !== 'object') return null;
  const slots = Array.isArray(tpl.slots) && tpl.slots.length > 0 ? tpl.slots : null;
  if (!slots) return null;
  const shots = slots.length;
  const rawCapture = Number(tpl.captureCount);
  const captureCount = Number.isFinite(rawCapture) && rawCapture >= shots
    ? Math.min(10, Math.round(rawCapture))
    : Math.min(8, shots + 2);

  return {
    ...tpl,
    id: String(tpl.id || `tpl_${Date.now()}`),
    name: String(tpl.name || 'เทมเพลตใหม่'),
    shots,
    captureCount,
    vW: Number(tpl.vW) || 800,
    vH: Number(tpl.vH) || 2400,
    slots: slots.map((s, idx) => ({
      id: idx,
      x: Math.max(0, Math.min(95, Number(s.x) || 0)),
      y: Math.max(0, Math.min(95, Number(s.y) || 0)),
      w: Math.max(5, Math.min(100, Number(s.w) || 40)),
      h: Math.max(5, Math.min(100, Number(s.h) || 20)),
    })),
    frameId: tpl.frameId || DEFAULT_FRAMES[0].id,
    brandText: typeof tpl.brandText === 'string' ? tpl.brandText : 'STUDIO BOOTH',
    decorations: Array.isArray(tpl.decorations) ? tpl.decorations : [],
    texts: Array.isArray(tpl.texts) ? tpl.texts : [],
    enabled: tpl.enabled !== false,
    badge: tpl.badge || `${shots} ช่อง · ถ่าย ${captureCount} ใบ`,
  };
}

export function getPresetOverrideId(id) {
  return `preset_${id}`;
}

/**
 * Merges built-in templates with admin overrides and admin-created templates.
 * Respects backward compatibility with legacy 'preset_<id>' records.
 */
export function getMergedTemplates(savedCustomLayouts = []) {
  const safeSaved = Array.isArray(savedCustomLayouts)
    ? savedCustomLayouts.map(sanitizeTemplate).filter(Boolean)
    : [];

  const presets = DEFAULT_TEMPLATES.map((base) => {
    const override = safeSaved.find(
      (item) => item.id === getPresetOverrideId(base.id) || item.sourceLayoutId === base.id
    );
    if (!override) return base;
    return sanitizeTemplate({
      ...base,
      ...override,
      id: base.id,
      presetOverride: true,
    });
  });

  const customOnly = safeSaved.filter(
    (item) =>
      !item.presetOverride &&
      !DEFAULT_TEMPLATES.some((base) => item.id === getPresetOverrideId(base.id) || item.id === base.id)
  );

  return [...presets, ...customOnly];
}

export function getMergedFrames(savedFrames = []) {
  const safeSaved = Array.isArray(savedFrames) ? savedFrames.filter((f) => f && f.id) : [];
  const savedById = new Map(safeSaved.map((f) => [f.id, f]));

  const defaults = DEFAULT_FRAMES.map((df) => savedById.get(df.id) || df);
  const defaultIds = new Set(DEFAULT_FRAMES.map((df) => df.id));
  const customOnly = safeSaved.filter((f) => !defaultIds.has(f.id));
  return [...defaults, ...customOnly];
}

/**
 * Optimizes uploaded images before storing in localStorage to prevent QuotaExceededError,
 * preserving full alpha transparency when preserveAlpha is true.
 */
export function optimizeImageFile(
  file,
  { maxW = 1200, maxH = 3000, preserveAlpha = true, quality = 0.88 } = {}
) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('ไม่พบไฟล์รูปภาพ'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('อ่านไฟล์รูปภาพไม่สำเร็จ'));
    reader.onload = (ev) => {
      const rawUrl = String(ev.target?.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('ไฟล์รูปภาพเสียหายหรือไม่รองรับ'));
      img.onload = () => {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve(rawUrl);
          return;
        }
        const ratio = Math.min(1, maxW / w, maxH / h);
        const targetW = Math.max(1, Math.round(w * ratio));
        const targetH = Math.max(1, Math.round(h * ratio));

        // Keep original file verbatim when already compact and within target bounds
        if (ratio === 1 && file.size <= 450 * 1024 && (preserveAlpha || file.type === 'image/jpeg')) {
          resolve(rawUrl);
          return;
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.clearRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const mime = preserveAlpha ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(mime, preserveAlpha ? undefined : quality));
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}
