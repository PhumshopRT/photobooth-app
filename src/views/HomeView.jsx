import React from 'react';
import { Camera, ChevronRight, Clock, Settings, Sparkles } from 'lucide-react';
import StudioBackground from '../components/StudioBackground.jsx';
import FramePatternLayer from '../components/FramePatternLayer.jsx';
import { getTemplateCaptureCount, getTemplateShotCount, getTemplateSlots } from '../lib/stripRenderer.js';

export default function HomeView({
  templates,
  frames,
  selectedTemplate,
  onSelectTemplate,
  timerSeconds,
  onChangeTimer,
  landingConfig,
  photoConfig,
  onStart,
  onOpenAdmin,
}) {
  const visibleTemplates = templates.filter((t) => t.enabled !== false);
  const activeTpl =
    visibleTemplates.find((t) => t.id === selectedTemplate?.id) ||
    visibleTemplates[0] ||
    templates[0];
  const activeFrame = frames.find((f) => f.id === activeTpl?.frameId) || frames[0];
  const shotCount = getTemplateShotCount(activeTpl);
  const captureCount = getTemplateCaptureCount(activeTpl);
  const previewSlots = getTemplateSlots(activeTpl, photoConfig);

  return (
    <div className="min-h-[100dvh] flex flex-col justify-between p-4 sm:p-6 md:p-8 relative z-10 max-w-6xl mx-auto w-full select-none">
      <StudioBackground config={landingConfig} />

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
            <Camera className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-widest text-amber-400 truncate">
              {landingConfig?.brandText || 'STUDIO BOOTH'}
            </div>
            <h1 className="text-lg sm:text-2xl font-bold text-white truncate">
              {landingConfig?.title || 'Saloon Photo Studio'}
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAdmin}
          className="px-3.5 py-2 rounded-xl kiosk-card hover:border-amber-400/50 text-xs font-semibold text-zinc-200 flex items-center gap-2 shrink-0 transition"
        >
          <Settings className="w-4 h-4 text-amber-400" />
          <span>หน้าแอดมิน</span>
        </button>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 grid lg:grid-cols-[1fr_320px] gap-6 py-6 items-start">
        {/* Left: Step 1 Template Picker & Timer */}
        <div className="space-y-5">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>ขั้นตอนที่ 1 · เลือกเทมเพลตก่อนเริ่มถ่าย</span>
            </div>
            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed pt-1">
              {landingConfig?.subtitle ||
                'เลือกเทมเพลตที่ต้องการ ถ่ายเผื่อเลือกแล้วคัดช็อตสวย พร้อมรับรูปและคลิป Timelapse ผ่าน QR Code'}
            </p>
          </div>

          {/* Template Cards */}
          <div className="grid sm:grid-cols-2 gap-3.5">
            {visibleTemplates.map((tpl) => {
              const isSelected = activeTpl?.id === tpl.id;
              const tplFrame = frames.find((f) => f.id === tpl.frameId) || frames[0];
              const tplSlots = getTemplateSlots(tpl, photoConfig);
              const sCount = getTemplateShotCount(tpl);
              const cCount = getTemplateCaptureCount(tpl);

              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onSelectTemplate(tpl)}
                  className={`p-4 rounded-2xl border-2 text-left transition flex items-center gap-4 ${
                    isSelected
                      ? 'border-amber-400 bg-amber-500/15 shadow-[0_0_25px_rgba(245,158,11,0.2)]'
                      : 'border-white/10 kiosk-card hover:border-amber-500/40'
                  }`}
                >
                  {/* Mini Strip Layout Thumbnail */}
                  <div
                    className="w-14 max-h-28 shrink-0 rounded-lg border border-white/20 relative overflow-hidden shadow-md bg-zinc-900"
                    style={{
                      aspectRatio: `${tpl.vW || 800} / ${tpl.vH || 2400}`,
                      width: (tpl.vW || 800) >= (tpl.vH || 2400) ? '4.5rem' : '3.5rem',
                    }}
                  >
                    <FramePatternLayer frame={tplFrame} width={120} height={Math.round((120 * (tpl.vH || 2400)) / (tpl.vW || 800))} />
                    {tplSlots.map((slot, idx) => (
                      <div
                        key={idx}
                        className="absolute bg-amber-400/80 rounded-[2px] z-10"
                        style={{
                          left: `${slot.x}%`,
                          top: `${slot.y}%`,
                          width: `${slot.w}%`,
                          height: `${slot.h}%`,
                        }}
                      />
                    ))}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white truncate">{tpl.name}</span>
                    </div>
                    <div className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-xs font-semibold">
                      ถ่าย {cCount} ใบ → เลือก {sCount} ใบ
                    </div>
                    {tpl.description && (
                      <p className="text-xs text-zinc-400 line-clamp-2">{tpl.description}</p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Countdown Selector */}
          <div className="kiosk-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-zinc-200">
              <Clock className="w-4 h-4 text-amber-400" />
              <span>เวลานับถอยหลังต่อช็อต</span>
            </div>
            <div className="flex items-center gap-2">
              {[
                { val: 3, label: '3 วิ (เร็ว)' },
                { val: 5, label: '5 วิ (แนะนำ)' },
                { val: 10, label: '10 วิ (โพสสบาย)' },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => onChangeTimer(opt.val)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                    timerSeconds === opt.val
                      ? 'bg-amber-500 text-zinc-950 border-amber-400'
                      : 'bg-zinc-900/70 text-zinc-300 border-white/10 hover:border-white/25'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Selected Template Live Preview & Start CTA */}
        <div className="glass-panel rounded-3xl p-5 flex flex-col items-center gap-4 lg:sticky lg:top-6">
          <div className="w-full flex items-center justify-between text-xs text-zinc-400">
            <span>ตัวอย่างเทมเพลตที่เลือก</span>
            <span className="text-amber-300 font-mono font-bold">
              ถ่าย {captureCount} ใบ → เลือก {shotCount} ใบ
            </span>
          </div>

          <div
            className="relative rounded-xl overflow-hidden shadow-2xl border border-white/15"
            style={{
              aspectRatio: `${activeTpl?.vW || 800} / ${activeTpl?.vH || 2400}`,
              width: (activeTpl?.vW || 800) >= (activeTpl?.vH || 2400) ? '14rem' : '10rem',
            }}
          >
            <FramePatternLayer
              frame={activeFrame}
              width={activeTpl?.vW || 800}
              height={activeTpl?.vH || 2400}
            />
            {previewSlots.map((slot, i) => (
              <div
                key={i}
                className="absolute bg-black/25 border border-white/30 flex items-center justify-center text-xs font-bold text-white/80 z-10"
                style={{
                  left: `${slot.x}%`,
                  top: `${slot.y}%`,
                  width: `${slot.w}%`,
                  height: `${slot.h}%`,
                  borderRadius: `${activeTpl?.slotRadius ?? photoConfig?.borderRadius ?? 4}%`,
                }}
              >
                {i + 1}
              </div>
            ))}
            <div
              className="absolute left-0 right-0 bottom-[2.2%] text-center text-[8px] font-bold tracking-wider truncate px-1.5 z-20"
              style={{ color: activeFrame?.text || '#ffffff' }}
            >
              {activeTpl?.brandText || landingConfig?.brandText || 'STUDIO BOOTH'}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onStart(activeTpl)}
            className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-zinc-950 font-bold text-base shadow-[0_8px_30px_rgba(245,158,11,0.35)] flex items-center justify-center gap-2 transition"
          >
            <Camera className="w-5 h-5 stroke-[2.5]" />
            <span>{landingConfig?.buttonText || 'เริ่มถ่ายรูปเลย'}</span>
            <ChevronRight className="w-5 h-5" />
          </button>

          <p className="text-xs text-zinc-400 text-center leading-relaxed">
            ถ่าย {captureCount} ใบ แล้วคัดเลือก {shotCount} ใบที่ชอบในหน้าถัดไป พร้อมบันทึก Timelapse อัตโนมัติ
          </p>
        </div>
      </main>
    </div>
  );
}
