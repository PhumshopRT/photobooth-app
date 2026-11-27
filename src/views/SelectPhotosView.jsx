import React, { useState } from 'react';
import { Check, ChevronRight, RefreshCcw, Sparkles, Trash2 } from 'lucide-react';
import StudioBackground from '../components/StudioBackground.jsx';
import FramePatternLayer from '../components/FramePatternLayer.jsx';
import {
  getFooterCenterY,
  getTemplateShotCount,
  getTemplateSlots,
} from '../lib/stripRenderer.js';

export default function SelectPhotosView({
  template,
  frame,
  photos,
  photoConfig,
  landingConfig,
  onRetakeAll,
  onConfirm,
}) {
  const shotCount = getTemplateShotCount(template);
  const slots = getTemplateSlots(template, photoConfig);
  const footerCenterY = getFooterCenterY(template, photoConfig);

  // Store array of selected photo indices matching slot positions (null = empty slot)
  const [slotSelections, setSlotSelections] = useState(() =>
    Array.from({ length: shotCount }, (_, i) => (i < photos.length ? i : null))
  );
  const [activeSlot, setActiveSlot] = useState(0);

  const filledCount = slotSelections.filter((v) => v !== null).length;
  const isComplete = filledCount === shotCount;

  const handlePhotoClick = (photoIndex) => {
    const existingSlotIdx = slotSelections.indexOf(photoIndex);
    if (existingSlotIdx >= 0) {
      // Deselect this photo and target its slot for quick replacement
      const next = [...slotSelections];
      next[existingSlotIdx] = null;
      setSlotSelections(next);
      setActiveSlot(existingSlotIdx);
      return;
    }

    // Place into currently targeted empty slot, or first empty slot, or activeSlot
    const firstEmpty = slotSelections.indexOf(null);
    const target = slotSelections[activeSlot] === null ? activeSlot : firstEmpty >= 0 ? firstEmpty : activeSlot;
    const next = [...slotSelections];
    next[target] = photoIndex;
    setSlotSelections(next);

    const nextEmpty = next.indexOf(null);
    if (nextEmpty >= 0) setActiveSlot(nextEmpty);
  };

  const handleAutoPick = () => {
    setSlotSelections(Array.from({ length: shotCount }, (_, i) => (i < photos.length ? i : null)));
  };

  const handleClear = () => {
    setSlotSelections(Array.from({ length: shotCount }, () => null));
    setActiveSlot(0);
  };

  const handleProceed = () => {
    if (!isComplete) return;
    const chosenPhotos = slotSelections.map((idx) => photos[idx]);
    onConfirm(chosenPhotos);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col p-4 sm:p-6 md:p-8 max-w-6xl mx-auto w-full relative z-10 select-none">
      <StudioBackground config={landingConfig} />

      <header className="relative z-10 flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div>
          <span className="text-xs font-semibold uppercase tracking-widest text-amber-400">
            ขั้นตอนที่ 3 · เลือกรูปที่ชอบ
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-white mt-0.5">
            คัดเลือกรูป {shotCount} ใบ จากทั้งหมด {photos.length} ใบ
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRetakeAll}
            className="px-3.5 py-2 rounded-xl kiosk-card hover:border-white/25 text-xs font-semibold text-zinc-200 flex items-center gap-1.5"
          >
            <RefreshCcw className="w-3.5 h-3.5" />
            <span>ถ่ายใหม่ทั้งหมด</span>
          </button>
        </div>
      </header>

      <div className="relative z-10 flex-1 grid lg:grid-cols-[1fr_290px] gap-6 py-5 items-start">
        {/* Left: Captured Photos Grid */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-zinc-300">
              แตะรูปภาพเพื่อใส่ลงช่อง ({filledCount} / {shotCount} ช่อง)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAutoPick}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-amber-400/40 text-xs text-amber-300 font-medium flex items-center gap-1"
              >
                <Sparkles className="w-3.5 h-3.5" /> เลือกอัตโนมัติ
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-rose-400/40 text-xs text-zinc-300 font-medium flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> ล้างที่เลือก
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
            {photos.map((photoSrc, idx) => {
              const assignedSlot = slotSelections.indexOf(idx);
              const isPicked = assignedSlot >= 0;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handlePhotoClick(idx)}
                  className={`relative rounded-2xl overflow-hidden border-2 transition group text-left ${
                    isPicked
                      ? 'border-amber-400 ring-2 ring-amber-400/30 shadow-[0_0_24px_rgba(245,158,11,0.25)]'
                      : 'border-white/10 kiosk-card hover:border-amber-500/40'
                  }`}
                >
                  <img
                    src={photoSrc}
                    alt={`รูปที่ถ่าย ${idx + 1}`}
                    className="w-full aspect-[4/3] object-cover"
                  />
                  <div
                    className={`absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1 shadow-md ${
                      isPicked ? 'bg-amber-400 text-zinc-950' : 'bg-black/70 text-zinc-200'
                    }`}
                  >
                    {isPicked ? (
                      <>
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                        <span>ช่อง {assignedSlot + 1}</span>
                      </>
                    ) : (
                      <span>ใบที่ {idx + 1}</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Live Strip Order Preview */}
        <div className="glass-panel rounded-3xl p-5 flex flex-col items-center gap-4 lg:sticky lg:top-6">
          <div className="text-xs font-semibold text-amber-300 text-center">
            แตะช่องบนสตริปเพื่อสลับตำแหน่ง
          </div>

          <div
            className="relative rounded-xl overflow-hidden shadow-2xl border border-white/15"
            style={{
              aspectRatio: `${template?.vW || 800} / ${template?.vH || 2400}`,
              width: (template?.vW || 800) >= (template?.vH || 2400) ? '13.5rem' : '10rem',
            }}
          >
            <FramePatternLayer
              frame={frame}
              width={template?.vW || 800}
              height={template?.vH || 2400}
            />
            {slots.map((slot, idx) => {
              const photoIdx = slotSelections[idx];
              const isTarget = activeSlot === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveSlot(idx)}
                  className={`absolute overflow-hidden z-10 flex items-center justify-center transition ${
                    isTarget ? 'ring-2 ring-amber-400' : ''
                  }`}
                  style={{
                    left: `${slot.x}%`,
                    top: `${slot.y}%`,
                    width: `${slot.w}%`,
                    height: `${slot.h}%`,
                    borderRadius: `${template?.slotRadius ?? photoConfig?.borderRadius ?? 4}%`,
                    background: 'rgba(24,24,27,0.45)',
                  }}
                >
                  {photoIdx !== null && photos[photoIdx] ? (
                    <img
                      src={photos[photoIdx]}
                      alt={`ช่อง ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-xs font-bold text-amber-300">ช่อง {idx + 1}</span>
                  )}
                </button>
              );
            })}
            <div
              className="absolute left-0 right-0 -translate-y-1/2 text-center text-[8px] font-bold tracking-wider truncate px-1.5 z-20 pointer-events-none"
              style={{ top: `${footerCenterY}%`, color: frame?.text || '#ffffff' }}
            >
              {template?.brandText || landingConfig?.brandText || 'STUDIO BOOTH'}
            </div>
          </div>

          <button
            type="button"
            disabled={!isComplete}
            onClick={handleProceed}
            className={`w-full py-3.5 px-4 rounded-2xl font-bold text-sm flex items-center justify-center gap-1.5 shadow-lg transition-transform active:scale-[0.98] ${
              isComplete
                ? 'bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-zinc-950'
                : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
            }`}
          >
            <span>
              {isComplete ? 'ถัดไป: ตกแต่งสติกเกอร์' : `เลือกเพิ่มอีก ${shotCount - filledCount} ใบ`}
            </span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
