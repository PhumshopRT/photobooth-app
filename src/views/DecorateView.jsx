import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  Copy,
  FlipHorizontal,
  Image as ImageIcon,
  LayoutTemplate,
  Loader2,
  Palette,
  Share2,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Trash2,
  Type,
  Wand2,
} from 'lucide-react';
import {
  BUILTIN_STICKERS,
  FILTERS,
  STICKER_CATEGORIES,
  getJevBalancedDecorations,
} from '../config/defaults.js';
import { playAudioTone } from '../lib/audio.js';
import {
  buildInitialStickersFromTemplate,
  getFooterCenterY,
  getTemplateSlots,
  renderFinalStrip,
} from '../lib/stripRenderer.js';
import DraggableSticker from '../components/DraggableSticker.jsx';
import FramePatternLayer from '../components/FramePatternLayer.jsx';
import StudioBackground from '../components/StudioBackground.jsx';

export default function DecorateView({
  template,
  templates,
  frames,
  availableStickers,
  enabledBuiltinStickerIds,
  selectedPhotos,
  initialPhotoConfig,
  landingConfig,
  onBackToSelect,
  onExportSuccess,
}) {
  const layoutRef = useRef(null);
  const stageAreaRef = useRef(null);
  const [stageBox, setStageBox] = useState({ width: 500, height: 680 });

  useEffect(() => {
    const el = stageAreaRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([entry]) => {
      setStageBox({
        width: Math.max(160, entry.contentRect.width - 24),
        height: Math.max(200, entry.contentRect.height - 24),
      });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const [activeTemplate, setActiveTemplate] = useState(template);
  const [selectedFrame, setSelectedFrame] = useState(
    () => frames.find((f) => f.id === template?.frameId) || frames[0]
  );
  const [activeFilter, setActiveFilter] = useState(FILTERS[0]);
  const [brandText, setBrandText] = useState(
    () => template?.brandText ?? landingConfig?.brandText ?? 'STUDIO BOOTH'
  );
  const [photoConfig, setPhotoConfig] = useState(() => ({
    borderRadius: template?.slotRadius ?? initialPhotoConfig?.borderRadius ?? 4,
    padding: initialPhotoConfig?.padding ?? 5,
    spacing: initialPhotoConfig?.spacing ?? 5,
    borderWidth: initialPhotoConfig?.borderWidth ?? 0,
    borderColor: initialPhotoConfig?.borderColor ?? '#ffffff',
    showDate: initialPhotoConfig?.showDate !== false,
  }));

  const [stickers, setStickers] = useState(() =>
    buildInitialStickersFromTemplate(template, initialPhotoConfig)
  );
  const [selectedStickerId, setSelectedStickerId] = useState(null);
  const [activeTab, setActiveTab] = useState('theme'); // 'theme' | 'stickers' | 'tune'
  const [stickerCategory, setStickerCategory] = useState('sparkles');
  const [captionInput, setCaptionInput] = useState('');
  const [captionColor, setCaptionColor] = useState('#ffffff');
  const [isExporting, setIsExporting] = useState(false);

  const enabledBuiltins = useMemo(
    () =>
      Array.isArray(enabledBuiltinStickerIds)
        ? new Set(enabledBuiltinStickerIds)
        : new Set(BUILTIN_STICKERS.map((s) => s.id)),
    [enabledBuiltinStickerIds]
  );

  const vW = activeTemplate?.vW || 800;
  const vH = activeTemplate?.vH || 2400;
  const canvasAspect = vW / vH;
  const stageH = Math.max(180, Math.min(stageBox.height, 780, stageBox.width / canvasAspect));
  const stageW = Math.round(stageH * canvasAspect);
  const slots = useMemo(() => getTemplateSlots(activeTemplate, photoConfig), [activeTemplate, photoConfig]);
  const footerCenterY = useMemo(() => getFooterCenterY(activeTemplate, photoConfig), [activeTemplate, photoConfig]);
  const fontFamily = landingConfig?.fontFamily || 'Kanit';
  const selectedSticker = stickers.find((s) => s.id === selectedStickerId);

  const todayStr = useMemo(
    () =>
      new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
    []
  );

  const handleSwitchTemplate = (nextTpl) => {
    setActiveTemplate(nextTpl);
    const matchedFrame = frames.find((f) => f.id === nextTpl.frameId);
    if (matchedFrame) setSelectedFrame(matchedFrame);
    if (typeof nextTpl.brandText === 'string') setBrandText(nextTpl.brandText);
    setPhotoConfig((prev) => ({
      ...prev,
      borderRadius: nextTpl?.slotRadius ?? initialPhotoConfig?.borderRadius ?? 4,
    }));
    setStickers(buildInitialStickersFromTemplate(nextTpl, photoConfig));
    setSelectedStickerId(null);
    playAudioTone('pop');
  };

  const handleAutoDecorate = () => {
    const mood = selectedFrame?.id?.includes('sky') || selectedFrame?.id?.includes('rose') ? 'cute' : 'cowboy';
    const rawDecs = getJevBalancedDecorations(mood);
    const placed = buildInitialStickersFromTemplate({ ...activeTemplate, decorations: rawDecs }, photoConfig);
    setStickers(placed);
    setSelectedStickerId(null);
    playAudioTone('pop');
  };

  const addSticker = (content, extra = {}) => {
    // Spawn near top or side safe margin first so user sees it clearly without blocking faces
    const minX = Math.min(...slots.map((s) => s.x));
    const maxX = Math.max(...slots.map((s) => s.x + s.w));
    let spawnX = 50;
    let spawnY = 4.5;
    if (stickers.length % 3 === 1 && minX >= 8) {
      spawnX = minX * 0.5;
      spawnY = 26 + ((stickers.length * 17) % 52);
    } else if (stickers.length % 3 === 2 && 100 - maxX >= 8) {
      spawnX = maxX + (100 - maxX) * 0.5;
      spawnY = 30 + ((stickers.length * 19) % 50);
    }

    const next = {
      id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      content,
      x: Number(spawnX.toFixed(1)),
      y: Number(spawnY.toFixed(1)),
      scale: extra.isText ? 0.9 : 0.42,
      rotation: 0,
      flipH: false,
      ...extra,
    };
    setStickers((prev) => [...prev, next]);
    setSelectedStickerId(next.id);
    playAudioTone('pop');
  };

  const updateSticker = (id, patch) => {
    setStickers((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const deleteSticker = (id) => {
    setStickers((prev) => prev.filter((s) => s.id !== id));
    if (selectedStickerId === id) setSelectedStickerId(null);
    playAudioTone('tap');
  };

  const duplicateSticker = (id) => {
    const src = stickers.find((s) => s.id === id);
    if (!src) return;
    const copy = {
      ...src,
      id: `st-${Date.now()}`,
      x: Math.min(94, src.x + 5),
      y: Math.min(94, src.y + 5),
    };
    setStickers((prev) => [...prev, copy]);
    setSelectedStickerId(copy.id);
    playAudioTone('pop');
  };

  const moveLayer = (id, toFront) => {
    setStickers((prev) => {
      const target = prev.find((s) => s.id === id);
      if (!target) return prev;
      const rest = prev.filter((s) => s.id !== id);
      return toFront ? [...rest, target] : [target, ...rest];
    });
    playAudioTone('tap');
  };

  const handleAddCaption = () => {
    const text = captionInput.trim();
    if (!text) return;
    addSticker(text, {
      isText: true,
      color: captionColor,
      bgPill: '#18181b',
      fontFamily,
    });
    setCaptionInput('');
  };

  const handleExport = async () => {
    setIsExporting(true);
    setSelectedStickerId(null);
    try {
      const dataUrl = await renderFinalStrip({
        template: activeTemplate,
        frame: selectedFrame,
        photos: selectedPhotos,
        filter: activeFilter,
        stickers,
        brandText,
        fontFamily,
        photoConfig,
        scale: 2,
      });
      onExportSuccess(dataUrl);
    } catch (err) {
      alert(err?.message || 'สร้างรูปภาพไม่สำเร็จ กรุณาลองอีกครั้ง');
    } finally {
      setIsExporting(false);
    }
  };

  const cornerRadiusCss = (slot) => {
    const px = (Math.min(slot.w * vW, slot.h * vH) / 100) * ((photoConfig.borderRadius ?? 0) / 100);
    return `${(px / vW) * 100}cqw`;
  };

  return (
    <div
      className="h-[100dvh] flex flex-col md:flex-row bg-zinc-950 relative overflow-hidden select-none"
      onClick={() => setSelectedStickerId(null)}
    >
      <StudioBackground config={landingConfig} />

      {/* Top/Left Mini Nav */}
      <div
        className="relative z-20 flex md:flex-col items-center justify-between md:justify-start gap-3 px-3 py-2.5 md:py-4 md:w-20 border-b md:border-b-0 md:border-r border-white/10 bg-zinc-950/90 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onBackToSelect}
          className="px-3 py-2 md:p-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-200 flex items-center gap-1 text-xs"
          title="กลับไปเลือกรูปใหม่"
        >
          <ChevronLeft className="w-4 h-4" />
          <span className="md:hidden">เลือกรูป</span>
        </button>

        <div className="flex md:flex-col gap-1.5">
          {[
            { id: 'theme', icon: Palette, label: 'กรอบ/สี' },
            { id: 'stickers', icon: Smile, label: 'สติกเกอร์' },
            { id: 'tune', icon: SlidersHorizontal, label: 'ปรับระยะ' },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                title={tab.label}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2 md:p-3 rounded-xl flex items-center md:flex-col gap-1 text-[11px] font-semibold transition relative ${
                  active
                    ? 'bg-amber-500 text-zinc-950 font-bold shadow-md'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                }`}
              >
                <Icon className="w-4 h-4 md:w-5 md:h-5" />
                <span className="md:hidden">{tab.label}</span>
                {tab.id === 'stickers' && stickers.length > 0 && (
                  <span className="hidden md:flex absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-400 text-zinc-950 text-[9px] font-bold items-center justify-center">
                    {stickers.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={isExporting}
          onClick={handleExport}
          className="md:mt-auto px-3.5 py-2 md:py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-zinc-950 font-bold text-xs flex items-center gap-1.5 shadow-lg disabled:opacity-50"
          title="ไปหน้าคิวอาร์โค้ด"
        >
          {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Share2 className="w-4 h-4" />}
          <span className="md:hidden">สร้าง QR</span>
        </button>
      </div>

      {/* Center Live WYSIWYG Canvas */}
      <div
        ref={stageAreaRef}
        className="relative z-10 flex-1 min-h-0 flex items-center justify-center p-3 sm:p-6 overflow-hidden"
      >
        <div
          ref={layoutRef}
          className="relative overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.85)] ring-1 ring-white/15 shrink-0"
          style={{
            containerType: 'size',
            width: `${stageW}px`,
            height: `${Math.round(stageH)}px`,
            background:
              selectedFrame?.type === 'image'
                ? '#ffffff'
                : selectedFrame?.baseColor || selectedFrame?.bg || '#ffffff',
          }}
        >
          <FramePatternLayer frame={selectedFrame} width={vW} height={vH} />

          {/* Photo Slots (exact match to stripRenderer) */}
          <div className="absolute inset-0 z-10">
            {slots.map((slot, idx) => {
              const photoSrc = selectedPhotos[idx % selectedPhotos.length];
              const bwCqw = (photoConfig.borderWidth || 0) * 0.125;
              return (
                <div
                  key={idx}
                  className="absolute overflow-hidden bg-zinc-200 box-border"
                  style={{
                    left: `${slot.x}%`,
                    top: `${slot.y}%`,
                    width: `${slot.w}%`,
                    height: `${slot.h}%`,
                    borderRadius: cornerRadiusCss(slot),
                    border:
                      bwCqw > 0
                        ? `${bwCqw}cqw solid ${photoConfig.borderColor || '#ffffff'}`
                        : 'none',
                  }}
                >
                  {photoSrc && (
                    <img
                      src={photoSrc}
                      alt={`ช่อง ${idx + 1}`}
                      className="w-full h-full object-cover"
                      style={{ filter: activeFilter.css || 'none' }}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* PNG Frame Overlay */}
          {selectedFrame?.type === 'image' && selectedFrame.src && (
            <img
              src={selectedFrame.src}
              alt=""
              className="absolute inset-0 w-full h-full object-cover pointer-events-none z-10"
            />
          )}

          {/* Top Date Stamp */}
          {photoConfig.showDate !== false && (
            <div
              className="absolute z-20 font-semibold leading-none pointer-events-none opacity-80"
              style={{
                top: '2%',
                left: '4.5%',
                color: selectedFrame?.text || '#111827',
                fontSize: '2.2cqw',
                fontFamily: `'${fontFamily}', sans-serif`,
              }}
            >
              {todayStr}
            </div>
          )}

          {/* Footer Brand Text */}
          {brandText && (
            <div
              className="absolute left-0 right-0 -translate-y-1/2 z-20 text-center font-bold leading-none pointer-events-none px-[6%] truncate"
              style={{
                top: `${footerCenterY}%`,
                color: selectedFrame?.text || '#111827',
                fontSize: '3.2cqw',
                fontFamily: `'${fontFamily}', sans-serif`,
              }}
            >
              {brandText}
            </div>
          )}

          {/* Clipped Draggable Stickers Layer */}
          <div className="absolute inset-0 z-30 overflow-hidden pointer-events-none">
            <div className="relative w-full h-full pointer-events-auto">
              {stickers.map((st) => (
                <DraggableSticker
                  key={st.id}
                  sticker={st}
                  containerRef={layoutRef}
                  isSelected={selectedStickerId === st.id}
                  onSelect={() => setSelectedStickerId(st.id)}
                  onUpdate={updateSticker}
                  onDelete={deleteSticker}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Right / Bottom Inspector Panel */}
      <aside
        className="relative z-20 w-full h-[38dvh] md:h-auto md:w-96 bg-zinc-900/95 border-t md:border-t-0 md:border-l border-white/10 p-4 sm:p-5 flex flex-col gap-4 overflow-y-auto shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        {activeTab === 'theme' && (
          <div className="space-y-4">
            {/* Frame Color Themes from Admin */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Palette className="w-4 h-4" /> สีกรอบ &amp; ธีมจากแอดมิน
              </h3>
              <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                {frames.map((frame) => {
                  const active = selectedFrame?.id === frame.id;
                  return (
                    <button
                      key={frame.id}
                      type="button"
                      onClick={() => {
                        setSelectedFrame(frame);
                        playAudioTone('tap');
                      }}
                      className={`p-2 rounded-xl border-2 text-left flex items-center gap-2 transition ${
                        active
                          ? 'border-amber-400 bg-amber-500/15'
                          : 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-600'
                      }`}
                    >
                      <div
                        className="w-7 h-7 rounded-lg border border-white/20 shrink-0 overflow-hidden"
                        style={{ background: frame.type === 'image' ? '#18181b' : frame.bg }}
                      >
                        {frame.type === 'image' && frame.src && (
                          <img src={frame.src} alt="" className="w-full h-full object-cover" />
                        )}
                      </div>
                      <span className="text-xs font-medium text-zinc-200 truncate">{frame.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Template Switcher (compatible with Admin templates) */}
            <div className="space-y-2 pt-3 border-t border-white/10">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <LayoutTemplate className="w-4 h-4" /> เปลี่ยนเทมเพลต
              </h3>
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {templates
                  .filter((t) => t.enabled !== false)
                  .map((tpl) => {
                    const isCur = activeTemplate?.id === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleSwitchTemplate(tpl)}
                        className={`w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between text-xs transition ${
                          isCur
                            ? 'border-amber-400 bg-amber-500/15 text-white font-semibold'
                            : 'border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-600'
                        }`}
                      >
                        <span className="truncate">{tpl.name}</span>
                        <span className="text-[11px] text-amber-300 font-mono shrink-0 ml-2">
                          {tpl.shots} ช่อง
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* Photo Filter (Single non-destructive pass) */}
            <div className="space-y-2 pt-3 border-t border-white/10">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Wand2 className="w-4 h-4" /> โทนสีรูปภาพ (Filter)
              </h3>
              <div className="grid grid-cols-3 gap-1.5">
                {FILTERS.map((flt) => (
                  <button
                    key={flt.id}
                    type="button"
                    onClick={() => {
                      setActiveFilter(flt);
                      playAudioTone('tap');
                    }}
                    className={`p-2 rounded-xl border text-xs font-medium flex flex-col items-center gap-1 transition ${
                      activeFilter.id === flt.id
                        ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                        : 'border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-600'
                    }`}
                  >
                    <div
                      className={`w-full h-5 rounded-md ${flt.swatch}`}
                      style={{ filter: flt.css || 'none' }}
                    />
                    <span className="truncate w-full text-center text-[11px]">{flt.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Footer Brand Caption */}
            <div className="space-y-1.5 pt-3 border-t border-white/10">
              <label className="text-xs font-semibold text-zinc-300 block">
                ข้อความด้านล่างกรอบ
              </label>
              <input
                type="text"
                value={brandText}
                onChange={(e) => setBrandText(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs text-white"
              />
            </div>
          </div>
        )}

        {activeTab === 'stickers' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" /> ตกแต่งสติกเกอร์
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleAutoDecorate}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[11px] font-semibold"
                >
                  จัดอัตโนมัติ
                </button>
                {stickers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setStickers([]);
                      setSelectedStickerId(null);
                    }}
                    className="px-2 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[11px]"
                  >
                    ล้าง
                  </button>
                )}
              </div>
            </div>

            {/* Sticker Categories */}
            <div className="flex flex-wrap gap-1.5 text-xs">
              {STICKER_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setStickerCategory(cat.id)}
                  className={`px-2.5 py-1 rounded-lg shrink-0 font-medium ${
                    stickerCategory === cat.id
                      ? 'bg-amber-500 text-zinc-950 font-bold'
                      : 'bg-zinc-800 text-zinc-300'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setStickerCategory('all')}
                className={`px-2.5 py-1 rounded-lg shrink-0 font-medium ${
                  stickerCategory === 'all'
                    ? 'bg-amber-500 text-zinc-950 font-bold'
                    : 'bg-zinc-800 text-zinc-300'
                }`}
              >
                ทั้งหมด
              </button>
            </div>

            {/* Sticker Grid */}
            <div className="grid grid-cols-4 gap-2 max-h-44 overflow-y-auto p-1.5 rounded-2xl bg-zinc-950/70 border border-zinc-800">
              {BUILTIN_STICKERS.filter(
                (s) =>
                  enabledBuiltins.has(s.id) &&
                  (stickerCategory === 'all' || s.category === stickerCategory)
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => addSticker(s.dataUri)}
                  className="aspect-square rounded-xl bg-zinc-900 hover:bg-amber-500/15 border border-zinc-800 hover:border-amber-400/60 p-1.5 flex items-center justify-center transition"
                  title={s.name}
                >
                  <img src={s.dataUri} alt={s.name} className="w-full h-full object-contain" />
                </button>
              ))}
              {(stickerCategory === 'all' || stickerCategory === 'classic') &&
                availableStickers.map((st, idx) => (
                  <button
                    key={`cust-${idx}`}
                    type="button"
                    onClick={() => addSticker(st)}
                    className="aspect-square rounded-xl bg-zinc-900 hover:bg-amber-500/15 border border-zinc-800 hover:border-amber-400/60 flex items-center justify-center text-2xl transition"
                  >
                    {typeof st === 'string' && st.startsWith('data:image') ? (
                      <img src={st} alt="" className="w-full h-full object-contain p-1.5" />
                    ) : (
                      <span>{st}</span>
                    )}
                  </button>
                ))}
            </div>

            {/* Add Quick Text Sticker */}
            <div className="flex gap-1.5">
              <input
                type="text"
                value={captionInput}
                onChange={(e) => setCaptionInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddCaption();
                }}
                placeholder="พิมพ์ข้อความติดบนรูป..."
                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs text-white"
              />
              <input
                type="color"
                value={captionColor}
                onChange={(e) => setCaptionColor(e.target.value)}
                className="w-9 h-9 rounded-xl cursor-pointer bg-transparent"
                title="สีข้อความ"
              />
              <button
                type="button"
                onClick={handleAddCaption}
                className="px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-amber-300 flex items-center gap-1"
              >
                <Type className="w-3.5 h-3.5" /> วาง
              </button>
            </div>

            {/* Selected Sticker Inspector */}
            {selectedSticker ? (
              <div className="p-3 rounded-2xl bg-zinc-950/90 border border-amber-500/35 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-amber-300">ปรับสติกเกอร์ที่เลือก</span>
                  <button
                    type="button"
                    onClick={() => deleteSticker(selectedSticker.id)}
                    className="p-1 text-rose-400 hover:bg-rose-500/10 rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-zinc-300">
                    <span>ขนาด</span>
                    <span className="font-mono text-amber-300">{(selectedSticker.scale || 1).toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.25"
                    max="2.5"
                    step="0.05"
                    value={selectedSticker.scale || 1}
                    onChange={(e) => updateSticker(selectedSticker.id, { scale: Number(e.target.value) })}
                    className="w-full accent-amber-500"
                  />
                </div>

                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-zinc-300">
                    <span>องศาหมุน</span>
                    <span className="font-mono text-amber-300">{selectedSticker.rotation || 0}°</span>
                  </div>
                  <input
                    type="range"
                    min="-180"
                    max="180"
                    step="1"
                    value={selectedSticker.rotation || 0}
                    onChange={(e) => updateSticker(selectedSticker.id, { rotation: Number(e.target.value) })}
                    className="w-full accent-amber-500"
                  />
                </div>

                <div className="grid grid-cols-4 gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => updateSticker(selectedSticker.id, { flipH: !selectedSticker.flipH })}
                    className="py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 flex flex-col items-center gap-0.5"
                  >
                    <FlipHorizontal className="w-3.5 h-3.5 text-amber-400" /> พลิก
                  </button>
                  <button
                    type="button"
                    onClick={() => moveLayer(selectedSticker.id, true)}
                    className="py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 flex flex-col items-center gap-0.5"
                  >
                    <ArrowUp className="w-3.5 h-3.5 text-amber-400" /> บนสุด
                  </button>
                  <button
                    type="button"
                    onClick={() => moveLayer(selectedSticker.id, false)}
                    className="py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 flex flex-col items-center gap-0.5"
                  >
                    <ArrowDown className="w-3.5 h-3.5 text-amber-400" /> ล่างสุด
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicateSticker(selectedSticker.id)}
                    className="py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 flex flex-col items-center gap-0.5"
                  >
                    <Copy className="w-3.5 h-3.5 text-amber-400" /> ทำซ้ำ
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl border border-dashed border-zinc-800 text-xs text-zinc-400 text-center">
                แตะสติกเกอร์ด้านบนเพื่อวาง แล้วลาก ย่อขยาย หรือหมุนบนรูปได้โดยตรง
              </div>
            )}
          </div>
        )}

        {activeTab === 'tune' && (
          <div className="space-y-4 text-xs">
            <h3 className="font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4" /> ปรับแต่งกรอบรูป &amp; วันที่
            </h3>

            <div className="p-3 rounded-2xl bg-zinc-950/70 border border-zinc-800 space-y-3">
              <div>
                <div className="flex justify-between text-zinc-300 mb-1">
                  <span>ขอบนอก (Padding)</span>
                  <span className="font-mono text-amber-300">{photoConfig.padding}%</span>
                </div>
                <input
                  type="range"
                  min="2"
                  max="14"
                  step="1"
                  value={photoConfig.padding}
                  onChange={(e) => setPhotoConfig({ ...photoConfig, padding: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-zinc-300 mb-1">
                  <span>ระยะห่างช่องรูป (Spacing)</span>
                  <span className="font-mono text-amber-300">{photoConfig.spacing}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="12"
                  step="1"
                  value={photoConfig.spacing}
                  onChange={(e) => setPhotoConfig({ ...photoConfig, spacing: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-zinc-300 mb-1">
                  <span>ความมนมุมรูป (Radius)</span>
                  <span className="font-mono text-amber-300">{photoConfig.borderRadius}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="35"
                  step="1"
                  value={photoConfig.borderRadius}
                  onChange={(e) =>
                    setPhotoConfig({ ...photoConfig, borderRadius: Number(e.target.value) })
                  }
                  className="w-full accent-amber-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-zinc-300 mb-1">
                  <span>ความหนาเส้นขอบช่องรูป</span>
                  <span className="font-mono text-amber-300">{photoConfig.borderWidth}px</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="0"
                    max="18"
                    step="1"
                    value={photoConfig.borderWidth}
                    onChange={(e) =>
                      setPhotoConfig({ ...photoConfig, borderWidth: Number(e.target.value) })
                    }
                    className="flex-1 accent-amber-500"
                  />
                  <input
                    type="color"
                    value={photoConfig.borderColor}
                    onChange={(e) => setPhotoConfig({ ...photoConfig, borderColor: e.target.value })}
                    className="w-8 h-7 rounded cursor-pointer"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between pt-2 border-t border-zinc-800 cursor-pointer">
                <span className="text-zinc-200">แสดงวันที่มุมบนซ้าย</span>
                <input
                  type="checkbox"
                  checked={photoConfig.showDate !== false}
                  onChange={(e) => setPhotoConfig({ ...photoConfig, showDate: e.target.checked })}
                  className="w-4 h-4 accent-amber-500"
                />
              </label>
            </div>
          </div>
        )}

        {/* Primary Desktop Action Button */}
        <div className="mt-auto pt-3 border-t border-white/10">
          <button
            type="button"
            disabled={isExporting}
            onClick={handleExport}
            className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-zinc-950 font-bold text-sm flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
          >
            {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Share2 className="w-4 h-4" />}
            <span>{isExporting ? 'กำลังสร้างไฟล์ภาพ...' : 'เสร็จสิ้น & สร้าง QR Code'}</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
