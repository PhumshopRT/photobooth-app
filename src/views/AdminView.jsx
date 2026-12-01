import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  Download,
  Grid3X3,
  ImagePlus,
  LayoutTemplate,
  Loader2,
  Lock,
  Paintbrush,
  Plus,
  RefreshCcw,
  Smile,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  BUILTIN_STICKERS,
  DEFAULT_FRAMES,
  DEFAULT_TEMPLATES,
  LANDING_THEME_PRESETS,
  TEMPLATE_STYLE_PRESETS,
} from '../config/defaults.js';
import { uploadDataUrlImageToCloudinary } from '../lib/cloudinary.js';
import { getPresetOverrideId, optimizeImageFile } from '../lib/storage.js';
import {
  downloadDataUrl,
  extractSlotMetrics,
  generateBlankStencilDataUrl,
  isImageSource,
  rebuildVerticalSlots,
} from '../lib/stripRenderer.js';
import FramePatternLayer from '../components/FramePatternLayer.jsx';

export default function AdminView({
  templates,
  customLayouts,
  setCustomLayouts,
  frames,
  setFrames,
  stickers,
  setStickers,
  enabledBuiltinStickerIds,
  setEnabledBuiltinStickerIds,
  landingConfig,
  setLandingConfig,
  landingSaveError,
  photoConfig,
  setPhotoConfig,
  cloudConfig,
  syncState,
  onBack,
}) {
  const [activeTab, setActiveTab] = useState('templates'); // 'templates' | 'frames' | 'stickers' | 'studio' | 'cloud'

  // Template editor state
  const [editingTpl, setEditingTpl] = useState(null);

  // Frame creation state
  const [newFrameName, setNewFrameName] = useState('');
  const [newFrameBg, setNewFrameBg] = useState('#faf6ee');
  const [newFrameText, setNewFrameText] = useState('#292524');

  // Sticker & upload error state
  const [newStickerText, setNewStickerText] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [isUploadingAsset, setIsUploadingAsset] = useState(false);
  const enabledSet = new Set(
    Array.isArray(enabledBuiltinStickerIds)
      ? enabledBuiltinStickerIds
      : BUILTIN_STICKERS.map((s) => s.id)
  );

  const handleOptimizedUpload = async (file, options, cb) => {
    if (!file) return;
    setUploadError('');
    setIsUploadingAsset(true);
    try {
      const optimized = await optimizeImageFile(file, options);
      let finalUrl = optimized;
      try {
        finalUrl = await uploadDataUrlImageToCloudinary(optimized, cloudConfig);
      } catch (cloudErr) {
        setUploadError(
          `อัปโหลดขึ้น Cloud ไม่สำเร็จ (บันทึกเฉพาะเครื่องนี้ชั่วคราว): ${cloudErr?.message || 'เครือข่ายขัดข้อง'}`
        );
      }
      cb(finalUrl);
    } catch (err) {
      setUploadError(err?.message || 'อัปโหลดรูปภาพไม่สำเร็จ');
    } finally {
      setIsUploadingAsset(false);
    }
  };

  const downloadBlankTemplate = (tpl, includeFrameStyle = false) => {
    if (!tpl) return;
    const frame = frames.find((f) => f.id === tpl.frameId) || null;
    const effectivePhotoConfig = {
      ...photoConfig,
      borderRadius: tpl.slotRadius ?? photoConfig?.borderRadius ?? 4,
    };
    const dataUrl = generateBlankStencilDataUrl({
      template: tpl,
      frame,
      photoConfig: effectivePhotoConfig,
      scale: 1,
      includeFrameStyle,
    });
    const suffix = includeFrameStyle ? 'themed-blank' : 'white-blank';
    downloadDataUrl(dataUrl, `${tpl.id}-${suffix}-${tpl.vW || 800}x${tpl.vH || 2400}.png`);
  };

  // --- TEMPLATE CRUD ---
  const startEditTemplate = (tpl) => {
    setEditingTpl({
      ...tpl,
      captureCount: tpl.captureCount || tpl.shots + 2,
      slots: (tpl.slots || []).map((s) => ({ ...s })),
    });
  };

  const startCreateTemplate = (preset) => {
    setEditingTpl({
      id: `custom_${Date.now()}`,
      name: `เทมเพลตใหม่ (${preset.shots} รูป)`,
      description: `เลือก ${preset.shots} ใบ จากการถ่าย ${preset.defaultCaptureCount} ใบ`,
      shots: preset.shots,
      captureCount: preset.defaultCaptureCount,
      vW: preset.vW,
      vH: preset.vH,
      slots: preset.slots.map((s) => ({ ...s })),
      frameId: frames[0]?.id || DEFAULT_FRAMES[0].id,
      brandText: landingConfig?.brandText || 'STUDIO BOOTH',
      decorations: [],
      enabled: true,
      isNew: true,
    });
  };

  const applyPresetSlotsToEditing = (presetId) => {
    const preset = TEMPLATE_STYLE_PRESETS.find((p) => p.id === presetId);
    if (!preset || !editingTpl) return;
    setEditingTpl({
      ...editingTpl,
      vW: preset.vW,
      vH: preset.vH,
      shots: preset.shots,
      slotRadius: preset.slotRadius,
      captureCount: Math.max(preset.shots, preset.defaultCaptureCount),
      slots: preset.slots.map((s) => ({ ...s })),
    });
  };

  const updateEditingSlotMetrics = (patch) => {
    if (!editingTpl) return;
    const current = extractSlotMetrics(editingTpl.slots);
    if (!current) return;
    const merged = { ...current, ...patch };
    const nextSlots = rebuildVerticalSlots(editingTpl.slots.length, merged);
    setEditingTpl({ ...editingTpl, slots: nextSlots });
  };

  const saveEditingTemplate = () => {
    if (!editingTpl || !editingTpl.name.trim()) return;
    const isBuiltIn = DEFAULT_TEMPLATES.some((d) => d.id === editingTpl.id);
    const saveId = isBuiltIn ? getPresetOverrideId(editingTpl.id) : editingTpl.id;
    const payload = {
      ...editingTpl,
      id: saveId,
      ...(isBuiltIn ? { presetOverride: true, sourceLayoutId: editingTpl.id } : {}),
      shots: editingTpl.slots.length,
      captureCount: Math.max(editingTpl.slots.length, Number(editingTpl.captureCount) || editingTpl.slots.length),
      badge: `${editingTpl.slots.length} ช่อง · ถ่าย ${Math.max(editingTpl.slots.length, Number(editingTpl.captureCount))} ใบ`,
    };
    delete payload.isNew;

    setCustomLayouts((prev) => {
      const list = Array.isArray(prev) ? prev : [];
      const idx = list.findIndex((item) => item.id === saveId);
      if (idx >= 0) return list.map((item, i) => (i === idx ? payload : item));
      return [...list, payload];
    });
    setEditingTpl(null);
  };

  const toggleTemplateEnabled = (tpl) => {
    const isBuiltIn = DEFAULT_TEMPLATES.some((d) => d.id === tpl.id);
    const saveId = isBuiltIn ? getPresetOverrideId(tpl.id) : tpl.id;
    const nextEnabled = tpl.enabled === false;
    const payload = {
      ...tpl,
      id: saveId,
      ...(isBuiltIn ? { presetOverride: true, sourceLayoutId: tpl.id } : {}),
      enabled: nextEnabled,
    };
    setCustomLayouts((prev) => {
      const list = Array.isArray(prev) ? prev : [];
      const idx = list.findIndex((item) => item.id === saveId);
      if (idx >= 0) return list.map((item, i) => (i === idx ? payload : item));
      return [...list, payload];
    });
  };

  const deleteCustomTemplate = (tplId) => {
    setCustomLayouts((prev) =>
      (Array.isArray(prev) ? prev : []).filter(
        (item) => item.id !== tplId && item.id !== getPresetOverrideId(tplId)
      )
    );
  };

  const resetTemplatesToDefault = () => {
    if (window.confirm('รีเซ็ตเทมเพลตทั้งหมดกลับเป็นค่าเริ่มต้นหรือไม่?')) {
      setCustomLayouts([]);
    }
  };

  // --- FRAMES CRUD ---
  const addColorFrame = () => {
    if (!newFrameName.trim()) return;
    setFrames([
      ...frames,
      {
        id: `fr_${Date.now()}`,
        name: newFrameName.trim(),
        type: 'color',
        bg: newFrameBg,
        text: newFrameText,
      },
    ]);
    setNewFrameName('');
  };

  const addBackgroundFrame = (dataUrl) => {
    setFrames([
      ...frames,
      {
        id: `fr_${Date.now()}`,
        name: newFrameName.trim() || 'พื้นหลังอัปโหลด',
        type: 'background',
        src: dataUrl,
        baseColor: '#ffffff',
        bg: '#ffffff',
        text: newFrameText,
      },
    ]);
    setNewFrameName('');
  };

  const addOverlayFrame = (dataUrl) => {
    setFrames([
      ...frames,
      {
        id: `fr_${Date.now()}`,
        name: newFrameName.trim() || 'กรอบ PNG ทับหน้า',
        type: 'image',
        src: dataUrl,
        bg: '#ffffff',
        text: newFrameText,
      },
    ]);
    setNewFrameName('');
  };

  const deleteFrame = (id) => {
    if (DEFAULT_FRAMES.some((df) => df.id === id)) return;
    setFrames(frames.filter((f) => f.id !== id));
  };

  const toggleFrameLayerType = (id) => {
    setFrames(
      frames.map((f) =>
        f.id === id
          ? { ...f, type: f.type === 'background' ? 'image' : 'background', bg: '#ffffff' }
          : f
      )
    );
  };

  // --- SETTINGS EXPORT / IMPORT ---
  const exportJson = () => {
    const data = JSON.stringify(
      {
        version: 3,
        frames,
        stickers,
        enabledBuiltinStickerIds,
        landingConfig,
        photoConfig,
        cloudConfig,
        customLayouts,
      },
      null,
      2
    );
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'photobooth-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const d = JSON.parse(ev.target.result);
        if (d.frames) setFrames(d.frames);
        if (d.stickers) setStickers(d.stickers);
        if (Array.isArray(d.enabledBuiltinStickerIds)) {
          setEnabledBuiltinStickerIds(d.enabledBuiltinStickerIds);
        }
        if (d.landingConfig) setLandingConfig(d.landingConfig);
        if (d.photoConfig) setPhotoConfig(d.photoConfig);
        if (d.customLayouts) setCustomLayouts(d.customLayouts);
        alert('นำเข้าการตั้งค่าเรียบร้อยแล้ว');
      } catch {
        alert('ไฟล์ JSON ไม่ถูกต้อง');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const renderSyncBadge = () => {
    if (isUploadingAsset) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-semibold">
          <Loader2 className="w-3 h-3 animate-spin" /> กำลังอัปโหลดรูปขึ้น Cloudinary...
        </span>
      );
    }
    if (uploadError || landingSaveError) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300 font-semibold">
          <AlertCircle className="w-3 h-3" /> {uploadError || landingSaveError}
        </span>
      );
    }
    const status = syncState?.status;
    if (status === 'saving') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-semibold">
          <Loader2 className="w-3 h-3 animate-spin" /> กำลังซิงก์ไปยังทุกเครื่อง...
        </span>
      );
    }
    if (status === 'synced') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-semibold">
          <CheckCircle2 className="w-3 h-3" /> ซิงก์ข้ามทุกเครื่องแล้ว
          {syncState?.lastSyncedAt
            ? ` (${new Date(syncState.lastSyncedAt).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' })})`
            : ''}
        </span>
      );
    }
    if (status === 'error') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300 font-semibold">
          <AlertCircle className="w-3 h-3" /> {syncState?.error || 'ซิงก์ Cloud ขัดข้อง'}
        </span>
      );
    }
    if (status === 'empty') {
      return (
        <span className="inline-flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-semibold">
            ยังไม่มีข้อมูลบน Cloud
          </span>
          <button
            type="button"
            onClick={() => syncState?.onPushNow?.()}
            className="px-2.5 py-0.5 rounded-full bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold"
          >
            ส่งค่าขึ้น Cloud ทันที
          </button>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-zinc-800 border border-white/10 text-zinc-300 font-semibold">
        <Loader2 className="w-3 h-3 animate-spin" /> กำลังเชื่อมต่อ Cloud Sync...
      </span>
    );
  };

  return (
    <div className="min-h-[100dvh] bg-zinc-950 text-zinc-100 p-4 sm:p-8 overflow-y-auto">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="p-2.5 rounded-full bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-200"
            >
              <X className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white">ระบบจัดการหลังบ้าน (Admin)</h2>
              <div className="text-xs text-zinc-400 mt-1 flex flex-wrap items-center gap-2">
                {renderSyncBadge()}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              disabled={syncState?.status === 'saving' || isUploadingAsset}
              onClick={() => syncState?.onPushNow?.()}
              className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 disabled:opacity-50 border border-emerald-500/40 text-emerald-200 font-bold flex items-center gap-1.5"
            >
              <UploadCloud className="w-3.5 h-3.5" /> ซิงก์ขึ้น Cloud ทันที
            </button>
            <label className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 cursor-pointer flex items-center gap-1.5 font-semibold">
              <Download className="w-3.5 h-3.5 rotate-180" /> นำเข้า JSON
              <input type="file" accept=".json" className="hidden" onChange={importJson} />
            </label>
            <button
              type="button"
              onClick={exportJson}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> สำรองข้อมูล JSON
            </button>
          </div>
        </header>

        {/* Tab Nav */}
        <nav className="flex gap-2 overflow-x-auto pb-1 no-scrollbar border-b border-white/10 text-xs font-semibold">
          {[
            { id: 'templates', label: 'เทมเพลต (จำนวนถ่าย/ช่อง)', icon: Grid3X3 },
            { id: 'frames', label: 'กรอบรูป & ธีมสี', icon: LayoutTemplate },
            { id: 'stickers', label: 'สติกเกอร์', icon: Smile },
            { id: 'studio', label: 'หน้าแรก & ค่าเริ่มต้น', icon: Paintbrush },
            { id: 'cloud', label: 'Cloud Sync & Cloudinary (ถูกล็อก)', icon: Cloud },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setEditingTpl(null);
                }}
                className={`px-4 py-2.5 rounded-t-xl flex items-center gap-2 shrink-0 border-b-2 transition ${
                  active
                    ? 'border-amber-400 bg-zinc-900 text-amber-300'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* TAB 1: TEMPLATES */}
        {activeTab === 'templates' && !editingTpl && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white">จัดการเทมเพลตและจำนวนรูปถ่ายเผื่อเลือก</h3>
                <p className="text-xs text-zinc-400">
                  กำหนดได้ว่าเทมเพลตนี้ใช้กี่ช่องรูป และให้กล้องถ่ายกี่ใบก่อนเข้าหน้าคัดเลือก
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={resetTemplatesToDefault}
                  className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-300 flex items-center gap-1"
                >
                  <RefreshCcw className="w-3.5 h-3.5" /> รีเซ็ตค่าเริ่มต้น
                </button>
                <button
                  type="button"
                  onClick={() => startCreateTemplate(TEMPLATE_STYLE_PRESETS[0])}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> เพิ่มเทมเพลตใหม่
                </button>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {templates.map((tpl) => {
                const fr = frames.find((f) => f.id === tpl.frameId) || frames[0];
                const isCustomOnly = !DEFAULT_TEMPLATES.some((d) => d.id === tpl.id);
                return (
                  <div
                    key={tpl.id}
                    className={`rounded-2xl border p-4 space-y-3 ${
                      tpl.enabled !== false
                        ? 'bg-zinc-900/70 border-white/10'
                        : 'bg-zinc-950/60 border-zinc-800 opacity-60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className="w-14 shrink-0 rounded-lg border border-white/15 relative overflow-hidden"
                        style={{
                          aspectRatio: `${tpl.vW || 800} / ${tpl.vH || 2400}`,
                          background: fr?.baseColor || fr?.bg || '#18181b',
                        }}
                      >
                        <FramePatternLayer
                          frame={fr}
                          width={140}
                          height={Math.round((140 * (tpl.vH || 2400)) / (tpl.vW || 800))}
                        />
                        {(tpl.slots || []).map((s, idx) => (
                          <div
                            key={idx}
                            className="absolute bg-white/80 border border-amber-400/80 rounded-[1px] z-10"
                            style={{ left: `${s.x}%`, top: `${s.y}%`, width: `${s.w}%`, height: `${s.h}%` }}
                          />
                        ))}
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="font-bold text-sm text-white truncate">{tpl.name}</div>
                        <div className="text-xs text-amber-300 font-semibold">
                          ถ่าย {tpl.captureCount} ใบ → เลือก {tpl.shots} ใบ
                        </div>
                        <div className="text-xs text-zinc-400 truncate">
                          กรอบเริ่มต้น: {fr?.name || tpl.frameId}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-white/10 text-xs">
                      <button
                        type="button"
                        onClick={() => startEditTemplate(tpl)}
                        className="flex-1 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-semibold"
                      >
                        แก้ไข
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadBlankTemplate(tpl, false)}
                        title="ดาวน์โหลดหน้าเปล่า PNG เจาะช่องรูปโปร่งใส"
                        className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 font-semibold flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" /> หน้าเปล่า
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleTemplateEnabled(tpl)}
                        className={`px-3 py-1.5 rounded-lg font-semibold ${
                          tpl.enabled !== false
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-zinc-800 text-zinc-400'
                        }`}
                      >
                        {tpl.enabled !== false ? 'เปิดใช้อยู่' : 'ซ่อนอยู่'}
                      </button>
                      {isCustomOnly && (
                        <button
                          type="button"
                          onClick={() => deleteCustomTemplate(tpl.id)}
                          className="p-1.5 rounded-lg bg-rose-500/15 text-rose-300"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TEMPLATE EDITOR FORM */}
        {activeTab === 'templates' && editingTpl && (
          <div className="rounded-2xl bg-zinc-900/70 border border-white/10 p-5 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="text-base font-bold text-amber-300">แก้ไขเทมเพลต: {editingTpl.name}</h3>
              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setEditingTpl(null)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-200 font-semibold"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={saveEditingTemplate}
                  className="px-5 py-2 rounded-xl bg-amber-500 text-zinc-950 font-bold"
                >
                  บันทึกเทมเพลต
                </button>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-5 text-xs">
              <div className="space-y-4">
                <div>
                  <label className="text-zinc-400 block mb-1">ชื่อเทมเพลต</label>
                  <input
                    type="text"
                    value={editingTpl.name}
                    onChange={(e) => setEditingTpl({ ...editingTpl, name: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-700 text-white"
                  />
                </div>

                <div>
                  <label className="text-zinc-400 block mb-1">คำอธิบายสั้น</label>
                  <input
                    type="text"
                    value={editingTpl.description || ''}
                    onChange={(e) => setEditingTpl({ ...editingTpl, description: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-700 text-white"
                  />
                </div>

                <div>
                  <label className="text-zinc-400 block mb-1.5">โครงสร้างช่องรูป (คลิกเปลี่ยนจำนวนช่อง)</label>
                  <div className="grid grid-cols-2 gap-2">
                    {TEMPLATE_STYLE_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyPresetSlotsToEditing(p.id)}
                        className={`p-2.5 rounded-xl border text-left transition ${
                          editingTpl.slots.length === p.shots &&
                          editingTpl.vW === p.vW &&
                          Math.abs((editingTpl.slots[0]?.x || 0) - (p.slots[0]?.x || 0)) < 2
                            ? 'border-amber-400 bg-amber-500/15 text-amber-200 font-semibold'
                            : 'border-zinc-800 bg-zinc-950 text-zinc-300'
                        }`}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-zinc-400 block mb-1">
                    จำนวนรูปที่ให้กล้องถ่ายเผื่อเลือก (ต้องมากกว่าหรือเท่ากับ {editingTpl.slots.length} ช่อง)
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={editingTpl.slots.length}
                      max="8"
                      step="1"
                      value={editingTpl.captureCount}
                      onChange={(e) =>
                        setEditingTpl({ ...editingTpl, captureCount: Number(e.target.value) })
                      }
                      className="flex-1 accent-amber-500"
                    />
                    <span className="px-3 py-1.5 rounded-lg bg-zinc-950 border border-amber-500/40 font-mono text-amber-300 font-bold">
                      ถ่าย {editingTpl.captureCount} ใบ → เลือก {editingTpl.slots.length} ใบ
                    </span>
                  </div>
                </div>

                {(() => {
                  const slotMetrics = extractSlotMetrics(editingTpl.slots);
                  if (!slotMetrics) return null;
                  return (
                    <div className="p-3.5 rounded-2xl bg-zinc-950/75 border border-white/10 space-y-2.5">
                      <div className="font-semibold text-amber-300">
                        ปรับระยะขอบและช่องว่าง (เห็นผลทันทีด้านขวา)
                      </div>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                        <div>
                          <div className="flex justify-between text-zinc-300 mb-1">
                            <span>ขอบบน (Top)</span>
                            <span className="font-mono text-amber-300">{slotMetrics.topMargin}%</span>
                          </div>
                          <input
                            type="range"
                            min="2"
                            max="20"
                            step="0.5"
                            value={slotMetrics.topMargin}
                            onChange={(e) =>
                              updateEditingSlotMetrics({ topMargin: Number(e.target.value) })
                            }
                            className="w-full accent-amber-500"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-zinc-300 mb-1">
                            <span>ระยะห่างรูป (Gap)</span>
                            <span className="font-mono text-amber-300">{slotMetrics.gap}%</span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="10"
                            step="0.2"
                            value={slotMetrics.gap}
                            onChange={(e) =>
                              updateEditingSlotMetrics({ gap: Number(e.target.value) })
                            }
                            className="w-full accent-amber-500"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-zinc-300 mb-1">
                            <span>ขอบซ้าย-ขวา (Side)</span>
                            <span className="font-mono text-amber-300">{slotMetrics.sideMargin}%</span>
                          </div>
                          <input
                            type="range"
                            min="2"
                            max="22"
                            step="0.5"
                            value={slotMetrics.sideMargin}
                            onChange={(e) =>
                              updateEditingSlotMetrics({ sideMargin: Number(e.target.value) })
                            }
                            className="w-full accent-amber-500"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-zinc-300 mb-1">
                            <span>ขอบล่าง (Footer)</span>
                            <span className="font-mono text-amber-300">{slotMetrics.bottomMargin}%</span>
                          </div>
                          <input
                            type="range"
                            min="3"
                            max="22"
                            step="0.5"
                            value={slotMetrics.bottomMargin}
                            onChange={(e) =>
                              updateEditingSlotMetrics({ bottomMargin: Number(e.target.value) })
                            }
                            className="w-full accent-amber-500"
                          />
                        </div>
                      </div>
                      <div className="pt-1">
                        <div className="flex justify-between text-zinc-300 mb-1">
                          <span>ความมนมุมช่องรูป (Radius)</span>
                          <span className="font-mono text-amber-300">
                            {editingTpl.slotRadius ?? 4}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="25"
                          step="1"
                          value={editingTpl.slotRadius ?? 4}
                          onChange={(e) =>
                            setEditingTpl({ ...editingTpl, slotRadius: Number(e.target.value) })
                          }
                          className="w-full accent-amber-500"
                        />
                      </div>
                    </div>
                  );
                })()}

                <div>
                  <label className="text-zinc-400 block mb-1">กรอบ / ธีมสีเริ่มต้นของเทมเพลตนี้</label>
                  <select
                    value={editingTpl.frameId}
                    onChange={(e) => setEditingTpl({ ...editingTpl, frameId: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-700 text-white"
                  >
                    {frames.map((fr) => (
                      <option key={fr.id} value={fr.id}>
                        {fr.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-zinc-400 block mb-1">ข้อความใต้กรอบเริ่มต้น</label>
                  <input
                    type="text"
                    value={editingTpl.brandText || ''}
                    onChange={(e) => setEditingTpl({ ...editingTpl, brandText: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-700 text-white"
                  />
                </div>
              </div>

              {/* Right: Live Mini Preview & Slot Coordinates */}
              <div className="bg-zinc-950/70 rounded-2xl border border-zinc-800 p-4 flex flex-col items-center justify-center gap-3">
                <div className="text-zinc-400 font-semibold">ตัวอย่างสัดส่วนเทมเพลต</div>
                <div
                  className="w-40 rounded-xl relative overflow-hidden border border-white/20 shadow-xl"
                  style={{
                    aspectRatio: `${editingTpl.vW} / ${editingTpl.vH}`,
                    background:
                      frames.find((f) => f.id === editingTpl.frameId)?.baseColor ||
                      frames.find((f) => f.id === editingTpl.frameId)?.bg ||
                      '#ffffff',
                  }}
                >
                  <FramePatternLayer
                    frame={frames.find((f) => f.id === editingTpl.frameId)}
                    width={editingTpl.vW || 800}
                    height={editingTpl.vH || 2400}
                  />
                  {editingTpl.slots.map((s, idx) => (
                    <div
                      key={idx}
                      className="absolute bg-white/85 border-2 border-amber-400 flex items-center justify-center font-bold text-zinc-800 z-10 shadow-sm"
                      style={{
                        left: `${s.x}%`,
                        top: `${s.y}%`,
                        width: `${s.w}%`,
                        height: `${s.h}%`,
                        borderRadius: `${editingTpl.slotRadius ?? 4}%`,
                      }}
                    >
                      {idx + 1}
                    </div>
                  ))}
                  <div
                    className="absolute bottom-[2.5%] left-0 right-0 text-center text-[10px] font-bold truncate px-2 z-20"
                    style={{ color: frames.find((f) => f.id === editingTpl.frameId)?.text || '#111' }}
                  >
                    {editingTpl.brandText}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => downloadBlankTemplate(editingTpl, false)}
                    className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-amber-300 font-semibold flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" /> โหลดหน้าเปล่าขาว (PNG)
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadBlankTemplate(editingTpl, true)}
                    className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-semibold flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" /> โหลดตามสีธีมเปล่า
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: FRAMES & COLOR THEMES */}
        {activeTab === 'frames' && (
          <div className="grid md:grid-cols-[340px_1fr] gap-6 text-xs">
            <div className="rounded-2xl bg-zinc-900/70 border border-white/10 p-5 space-y-4">
              <h3 className="text-sm font-bold text-amber-300">สร้างสีกรอบ / อัปโหลดกรอบ PNG</h3>
              <div>
                <label className="text-zinc-400 block mb-1">ชื่อธีม / กรอบรูป</label>
                <input
                  type="text"
                  value={newFrameName}
                  onChange={(e) => setNewFrameName(e.target.value)}
                  placeholder="เช่น เขียวมิ้นต์พาสเทล"
                  className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-700 text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-zinc-400 block mb-1">สีพื้นหลัง</label>
                  <input
                    type="color"
                    value={newFrameBg}
                    onChange={(e) => setNewFrameBg(e.target.value)}
                    className="w-full h-10 rounded cursor-pointer"
                  />
                </div>
                <div>
                  <label className="text-zinc-400 block mb-1">สีตัวอักษร</label>
                  <input
                    type="color"
                    value={newFrameText}
                    onChange={(e) => setNewFrameText(e.target.value)}
                    className="w-full h-10 rounded cursor-pointer"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={addColorFrame}
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> เพิ่มกรอบสีนี้
              </button>

              <label className="w-full py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/60 text-amber-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                <ImagePlus className="w-4 h-4" /> อัปโหลดรูปพื้นหลัง (อยู่หลังรูป ไม่ต้องเจาะรู)
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    handleOptimizedUpload(
                      e.target.files?.[0],
                      { maxW: 1000, maxH: 3000, preserveAlpha: false, quality: 0.88 },
                      addBackgroundFrame
                    );
                    e.target.value = '';
                  }}
                />
              </label>

              <label className="w-full py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
                <ImagePlus className="w-3.5 h-3.5" /> หรืออัปโหลด PNG เจาะช่องทับหน้า
                <input
                  type="file"
                  accept="image/png"
                  className="hidden"
                  onChange={(e) => {
                    handleOptimizedUpload(
                      e.target.files?.[0],
                      { maxW: 1200, maxH: 3000, preserveAlpha: true },
                      addOverlayFrame
                    );
                    e.target.value = '';
                  }}
                />
              </label>

              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="text-[11px] font-semibold text-zinc-300">
                  โหลดแม่แบบหน้าเปล่า (PNG เจาะช่องโปร่งใส) ไปแต่งเองใน Canva / Photoshop:
                </div>
                <div className="space-y-1.5">
                  {templates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => downloadBlankTemplate(tpl, false)}
                      className="w-full px-3 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-left flex items-center justify-between text-zinc-200 transition"
                    >
                      <span className="truncate">{tpl.name}</span>
                      <span className="text-amber-300 font-semibold flex items-center gap-1 shrink-0 ml-2">
                        <Download className="w-3.5 h-3.5" /> PNG
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-zinc-900/70 border border-white/10 p-5 space-y-3">
              <h3 className="text-sm font-bold text-white">กรอบรูปทั้งหมด ({frames.length})</h3>
              <div className="grid sm:grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto pr-1">
                {frames.map((fr) => {
                  const isDefault = DEFAULT_FRAMES.some((d) => d.id === fr.id);
                  return (
                    <div
                      key={fr.id}
                      className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-lg border border-white/15 shrink-0 overflow-hidden"
                          style={{
                            background:
                              fr.type === 'image' || fr.type === 'background' ? '#18181b' : fr.bg,
                          }}
                        >
                          {(fr.type === 'image' || fr.type === 'background') && fr.src && (
                            <img src={fr.src} alt="" className="w-full h-full object-cover" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">{fr.name}</div>
                          <div className="text-zinc-500">
                            {fr.type === 'background'
                              ? 'รูปพื้นหลัง (อยู่หลังรูปถ่าย)'
                              : fr.type === 'image'
                                ? 'กรอบ PNG ทับหน้า'
                                : isDefault
                                  ? 'ธีมมาตรฐาน'
                                  : 'ธีมสีที่สร้างเอง'}
                          </div>
                        </div>
                      </div>
                      {!isDefault && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {(fr.type === 'image' || fr.type === 'background') && (
                            <button
                              type="button"
                              onClick={() => toggleFrameLayerType(fr.id)}
                              className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] text-amber-300 font-semibold"
                              title="สลับตำแหน่งรูปกับกรอบ"
                            >
                              {fr.type === 'background' ? 'อยู่หลังรูป' : 'ทับหน้ารูป'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => deleteFrame(fr.id)}
                            className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: STICKERS */}
        {activeTab === 'stickers' && (
          <div className="space-y-5 text-xs">
            <div className="rounded-2xl bg-zinc-900/70 border border-white/10 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-amber-300">สติกเกอร์ลายเส้นในตัว ({BUILTIN_STICKERS.length} ชิ้น)</h3>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEnabledBuiltinStickerIds(BUILTIN_STICKERS.map((s) => s.id))}
                    className="px-3 py-1.5 rounded-lg bg-zinc-800 text-amber-300 font-semibold"
                  >
                    เปิดทั้งหมด
                  </button>
                  <button
                    type="button"
                    onClick={() => setEnabledBuiltinStickerIds([])}
                    className="px-3 py-1.5 rounded-lg bg-zinc-800 text-zinc-400 font-semibold"
                  >
                    ปิดทั้งหมด
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 max-h-64 overflow-y-auto pr-1">
                {BUILTIN_STICKERS.map((st) => {
                  const enabled = enabledSet.has(st.id);
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        const next = enabled
                          ? [...enabledSet].filter((id) => id !== st.id)
                          : [...enabledSet, st.id];
                        setEnabledBuiltinStickerIds(next);
                      }}
                      className={`p-2 rounded-xl border flex items-center gap-2.5 text-left transition ${
                        enabled
                          ? 'border-amber-400/50 bg-amber-500/10'
                          : 'border-zinc-800 bg-zinc-950 opacity-50'
                      }`}
                    >
                      <img src={st.dataUri} alt="" className="w-8 h-8 object-contain shrink-0" />
                      <span className="truncate flex-1 text-zinc-200">{st.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl bg-zinc-900/70 border border-white/10 p-5 space-y-4">
              <h3 className="text-sm font-bold text-white">สติกเกอร์เพิ่มเติม / อัปโหลด PNG</h3>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={newStickerText}
                  onChange={(e) => setNewStickerText(e.target.value)}
                  placeholder="ใส่อีโมจิหรือข้อความสั้นๆ..."
                  className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newStickerText.trim()) return;
                    setStickers([...stickers, newStickerText.trim()]);
                    setNewStickerText('');
                  }}
                  className="px-4 py-2 rounded-xl bg-amber-500 text-zinc-950 font-bold"
                >
                  เพิ่มสติกเกอร์
                </button>
                <label className="px-4 py-2 rounded-xl bg-zinc-800 border border-amber-500/30 text-amber-300 font-bold cursor-pointer flex items-center gap-1.5">
                  <ImagePlus className="w-4 h-4" /> อัปโหลด PNG
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      handleOptimizedUpload(
                        e.target.files?.[0],
                        { maxW: 512, maxH: 512, preserveAlpha: true },
                        (url) => setStickers([...stickers, url])
                      );
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-2.5">
                {stickers.map((st, idx) => (
                  <div
                    key={idx}
                    className="relative aspect-square rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-center text-2xl group"
                  >
                    {isImageSource(st) ? (
                      <img src={st} alt="" className="w-full h-full object-contain p-1.5" />
                    ) : (
                      <span>{st}</span>
                    )}
                    <button
                      type="button"
                      onClick={() => setStickers(stickers.filter((_, i) => i !== idx))}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: STUDIO & LANDING SETTINGS */}
        {activeTab === 'studio' && (
          <div className="grid md:grid-cols-2 gap-5 text-xs">
            <div className="rounded-2xl bg-zinc-900/70 border border-white/10 p-5 space-y-4">
              <h3 className="text-sm font-bold text-amber-300">ธีมหน้าเว็บ &amp; ข้อความร้าน</h3>
              <div className="grid grid-cols-3 gap-2">
                {Object.entries(LANDING_THEME_PRESETS).map(([key, preset]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setLandingConfig({ ...landingConfig, ...preset })}
                    className={`p-2.5 rounded-xl border font-semibold ${
                      landingConfig?.theme === key
                        ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-300'
                    }`}
                  >
                    {preset.brandText}
                  </button>
                ))}
              </div>

              <div>
                <label className="text-zinc-400 block mb-1">ชื่อหัวข้อหน้าร้าน</label>
                <input
                  type="text"
                  value={landingConfig?.title || ''}
                  onChange={(e) => setLandingConfig({ ...landingConfig, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-white"
                />
              </div>

              <div>
                <label className="text-zinc-400 block mb-1">คำอธิบาย</label>
                <input
                  type="text"
                  value={landingConfig?.subtitle || ''}
                  onChange={(e) => setLandingConfig({ ...landingConfig, subtitle: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-white"
                />
              </div>

              <div>
                <label className="text-zinc-400 block mb-1">ชื่อแบรนด์เริ่มต้น (บนหัวเว็บ &amp; ท้ายรูป)</label>
                <input
                  type="text"
                  value={landingConfig?.brandText || ''}
                  onChange={(e) => setLandingConfig({ ...landingConfig, brandText: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-white"
                />
              </div>

              <div>
                <label className="text-zinc-400 block mb-1">ข้อความบนปุ่มเริ่มถ่ายรูป</label>
                <input
                  type="text"
                  value={landingConfig?.buttonText || ''}
                  onChange={(e) => setLandingConfig({ ...landingConfig, buttonText: e.target.value })}
                  placeholder="เริ่มถ่ายรูปเลย"
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-white"
                />
              </div>

              <div>
                <label className="text-zinc-400 block mb-1">ฟอนต์ (Font Family)</label>
                <select
                  value={landingConfig?.fontFamily || 'Kanit'}
                  onChange={(e) => setLandingConfig({ ...landingConfig, fontFamily: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-white"
                >
                  <option value="Kanit">Kanit (มาตรฐาน)</option>
                  <option value="Prompt">Prompt (โมเดิร์น)</option>
                  <option value="Mali">Mali (ลายมือ)</option>
                  <option value="Chonburi">Chonburi (คลาสสิก)</option>
                  <option value="Sarabun">Sarabun (ทางการ)</option>
                </select>
              </div>

              <div>
                <label className="text-zinc-400 block mb-1">เทมเพลตเริ่มต้นเมื่อทุกคนเปิดเว็บ</label>
                <select
                  value={
                    templates.some((t) => t.id === landingConfig?.defaultTemplateId && t.enabled !== false)
                      ? landingConfig.defaultTemplateId
                      : (templates.find((t) => t.enabled !== false)?.id || templates[0]?.id || '')
                  }
                  onChange={(e) =>
                    setLandingConfig({ ...landingConfig, defaultTemplateId: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-white"
                >
                  {templates
                    .filter((t) => t.enabled !== false)
                    .map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name} ({tpl.slots?.length || tpl.shots} ช่อง)
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="text-zinc-400 block mb-1.5">เวลานับถอยหลังเริ่มต้นเมื่อทุกคนเปิดเว็บ</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { val: 3, label: '3 วิ (เร็ว)' },
                    { val: 5, label: '5 วิ (แนะนำ)' },
                    { val: 10, label: '10 วิ (โพสสบาย)' },
                  ].map((opt) => {
                    const active = (Number(landingConfig?.defaultTimer) || 5) === opt.val;
                    return (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => setLandingConfig({ ...landingConfig, defaultTimer: opt.val })}
                        className={`py-2 rounded-xl border font-semibold transition ${
                          active
                            ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                            : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:bg-zinc-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-zinc-900/70 border border-white/10 p-5 space-y-4">
              <h3 className="text-sm font-bold text-amber-300">ค่าเริ่มต้นของกรอบภาพ</h3>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-zinc-300">ความมนมุมรูปเริ่มต้น</span>
                  <span className="font-mono text-amber-300">{photoConfig.borderRadius}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="35"
                  value={photoConfig.borderRadius}
                  onChange={(e) => setPhotoConfig({ ...photoConfig, borderRadius: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-zinc-300">ขอบนอกเริ่มต้น (Padding)</span>
                  <span className="font-mono text-amber-300">{photoConfig.padding}%</span>
                </div>
                <input
                  type="range"
                  min="2"
                  max="14"
                  value={photoConfig.padding}
                  onChange={(e) => setPhotoConfig({ ...photoConfig, padding: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-zinc-300">ระยะห่างช่องรูปเริ่มต้น</span>
                  <span className="font-mono text-amber-300">{photoConfig.spacing}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="12"
                  value={photoConfig.spacing}
                  onChange={(e) => setPhotoConfig({ ...photoConfig, spacing: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </div>

              <label className="flex items-center justify-between pt-2 border-t border-zinc-800 cursor-pointer">
                <span className="text-zinc-200">แสดงวันที่มุมบนซ้ายของสตริป</span>
                <input
                  type="checkbox"
                  checked={photoConfig.showDate !== false}
                  onChange={(e) => setPhotoConfig({ ...photoConfig, showDate: e.target.checked })}
                  className="w-4 h-4 accent-amber-500"
                />
              </label>

              <div className="pt-2 border-t border-zinc-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-200">ความเร็วคลิป Timelapse (ส่งออกจริง)</span>
                  <span className="font-mono text-amber-300">
                    {Number(photoConfig?.timelapseSpeed) || 2}x
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: 1, label: '1x (ปกติ)' },
                    { value: 1.5, label: '1.5x' },
                    { value: 2, label: '2x (แนะนำ)' },
                  ].map((opt) => {
                    const active = (Number(photoConfig?.timelapseSpeed) || 2) === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setPhotoConfig({ ...photoConfig, timelapseSpeed: opt.value })}
                        className={`py-2 rounded-xl border font-semibold transition ${
                          active
                            ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                            : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:bg-zinc-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-zinc-800 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-amber-300 font-bold cursor-pointer inline-flex items-center gap-2">
                    <ImagePlus className="w-4 h-4" /> อัปโหลดรูปพื้นหลังหน้าเว็บ
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        handleOptimizedUpload(
                          e.target.files?.[0],
                          { maxW: 1920, maxH: 1920, preserveAlpha: false, quality: 0.85 },
                          (url) => setLandingConfig({ ...landingConfig, bgImage: url })
                        );
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {landingConfig?.bgImage && (
                    <button
                      type="button"
                      onClick={() => setLandingConfig({ ...landingConfig, bgImage: '' })}
                      className="px-3 py-2 rounded-xl bg-rose-500/20 text-rose-300 font-bold"
                    >
                      ลบรูปพื้นหลัง
                    </button>
                  )}
                </div>
                {landingConfig?.bgImage && (
                  <div className="flex items-center gap-2.5 p-2 rounded-xl bg-zinc-950 border border-zinc-800">
                    <img
                      src={landingConfig.bgImage}
                      alt="พื้นหลังหน้าเว็บ"
                      className="w-12 h-12 rounded-lg object-cover border border-white/10 shrink-0"
                    />
                    <span className="text-[11px] text-emerald-300 font-semibold">
                      บันทึกรูปพื้นหลังหน้าเว็บแล้ว (ซิงก์ทุกเครื่องอัตโนมัติ)
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: CLOUDINARY QR & CLOUD SYNC */}
        {activeTab === 'cloud' && (
          <div className="grid md:grid-cols-2 gap-5 text-xs">
            <div className="rounded-2xl bg-zinc-900/70 border border-white/10 p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-amber-300 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-emerald-400" /> บัญชี Cloudinary (QR Code &amp; คลังรูป)
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold text-[11px]">
                  ล็อกถาวร
                </span>
              </div>
              <p className="text-zinc-400 leading-relaxed">
                ตั้งค่าบัญชี Cloudinary หลักของร้านไว้ถาวรแล้ว เพื่อให้ทุกเครื่องสร้าง QR Code และฝากไฟล์รูปพื้นหลัง/สติกเกอร์บน Cloud เดียวกันโดยไม่คลาดเคลื่อน (ไม่สามารถแก้ไขจากหน้าเว็บ)
              </p>
              <div>
                <label className="text-zinc-300 font-semibold block mb-1">Cloud Name</label>
                <div className="relative">
                  <input
                    type="text"
                    value={cloudConfig?.cloudName || ''}
                    readOnly
                    disabled
                    className="w-full px-3.5 py-2.5 pr-9 rounded-xl bg-zinc-950/70 border border-zinc-800 text-zinc-200 font-mono cursor-not-allowed opacity-90"
                  />
                  <Lock className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>
              <div>
                <label className="text-zinc-300 font-semibold block mb-1">Upload Preset (Unsigned)</label>
                <div className="relative">
                  <input
                    type="text"
                    value={cloudConfig?.uploadPreset || ''}
                    readOnly
                    disabled
                    className="w-full px-3.5 py-2.5 pr-9 rounded-xl bg-zinc-950/70 border border-zinc-800 text-zinc-200 font-mono cursor-not-allowed opacity-90"
                  />
                  <Lock className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-zinc-900/70 border border-white/10 p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-amber-300 flex items-center gap-2">
                  <Cloud className="w-5 h-5" /> Cloud Sync ข้ามทุกเครื่อง
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-zinc-800 border border-white/10 text-zinc-200 font-semibold text-[11px]">
                  Real-time
                </span>
              </div>
              <p className="text-zinc-400 leading-relaxed">
                เมื่อเพิ่ม/แก้ไขเทมเพลต อัปโหลดรูปพื้นหลัง สติกเกอร์ หรือปรับค่าหน้าเว็บ ระบบจะซิงก์ข้อมูลไปยังทุกเครื่องที่เปิดเว็บนี้อัตโนมัติ (iPad / มือถือ / คอมพิวเตอร์)
              </p>

              <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-400">สถานะล่าสุด:</span>
                  <div>{renderSyncBadge()}</div>
                </div>
                <div className="text-[11px] text-zinc-500 break-all font-mono">
                  DB: {syncState?.dbUrl || '-'}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={syncState?.status === 'saving' || isUploadingAsset}
                  onClick={() => syncState?.onPushNow?.()}
                  className="py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 font-bold flex items-center justify-center gap-1.5"
                >
                  <UploadCloud className="w-4 h-4" /> อัปโหลดค่าเครื่องนี้ขึ้น Cloud
                </button>
                <button
                  type="button"
                  disabled={syncState?.status === 'syncing'}
                  onClick={() => syncState?.onPullNow?.()}
                  className="py-2.5 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-zinc-100 border border-white/10 font-bold flex items-center justify-center gap-1.5"
                >
                  <RefreshCcw className="w-4 h-4" /> ดึงข้อมูลล่าสุดจาก Cloud
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
