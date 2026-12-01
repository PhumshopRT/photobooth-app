import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, RefreshCcw, X } from 'lucide-react';
import { isImageSource } from '../lib/stripRenderer.js';

export default function DraggableSticker({
  sticker,
  containerRef,
  isSelected,
  onSelect,
  onUpdate,
  onDelete,
}) {
  const [action, setAction] = useState(null); // 'drag' | 'resize' | 'rotate'
  const stickerRef = useRef(null);
  const startRef = useRef({
    clientX: 0,
    clientY: 0,
    x: 50,
    y: 50,
    scale: 1,
    rotation: 0,
    width: 1,
    height: 1,
    cx: 0,
    cy: 0,
    startDist: 1,
    startAngle: 0,
  });

  const startAction = (e, nextAction) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.stopPropagation();
    onSelect();

    const containerRect = containerRef.current?.getBoundingClientRect();
    const elRect = stickerRef.current?.getBoundingClientRect();
    const clientX = e.clientX;
    const clientY = e.clientY;
    const cx = elRect ? elRect.left + elRect.width / 2 : clientX;
    const cy = elRect ? elRect.top + elRect.height / 2 : clientY;
    const startDist = Math.max(12, Math.hypot(clientX - cx, clientY - cy));
    const startAngle = Math.atan2(clientY - cy, clientX - cx) * (180 / Math.PI);

    startRef.current = {
      clientX,
      clientY,
      x: sticker.x,
      y: sticker.y,
      scale: sticker.scale || 1,
      rotation: sticker.rotation || 0,
      width: containerRect?.width || 1,
      height: containerRect?.height || 1,
      cx,
      cy,
      startDist,
      startAngle,
    };
    setAction(nextAction);
  };

  const handleMove = useCallback(
    (e) => {
      if (!action) return;
      const clientX = e.clientX;
      const clientY = e.clientY;
      const s = startRef.current;

      if (action === 'drag') {
        const dx = ((clientX - s.clientX) / s.width) * 100;
        const dy = ((clientY - s.clientY) / s.height) * 100;
        onUpdate(sticker.id, {
          x: Math.max(4, Math.min(96, Number((s.x + dx).toFixed(2)))),
          y: Math.max(3, Math.min(97, Number((s.y + dy).toFixed(2)))),
        });
      } else if (action === 'resize') {
        const curDist = Math.max(6, Math.hypot(clientX - s.cx, clientY - s.cy));
        const nextScale = Math.max(0.25, Math.min(3.0, s.scale * (curDist / s.startDist)));
        onUpdate(sticker.id, { scale: Number(nextScale.toFixed(2)) });
      } else if (action === 'rotate') {
        const curAngle = Math.atan2(clientY - s.cy, clientX - s.cx) * (180 / Math.PI);
        let deg = Math.round(s.rotation + (curAngle - s.startAngle));
        while (deg > 180) deg -= 360;
        while (deg < -180) deg += 360;
        onUpdate(sticker.id, { rotation: deg });
      }
    },
    [action, onUpdate, sticker.id]
  );

  const handleEnd = useCallback(() => setAction(null), []);

  useEffect(() => {
    if (!action) return undefined;
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleEnd);
    window.addEventListener('pointercancel', handleEnd);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleEnd);
      window.removeEventListener('pointercancel', handleEnd);
    };
  }, [action, handleMove, handleEnd]);

  const currentScale = sticker.scale || 1;

  return (
    <div
      ref={stickerRef}
      onPointerDown={(e) => startAction(e, 'drag')}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      className={`absolute select-none inline-flex items-center justify-center cursor-grab active:cursor-grabbing ${
        isSelected ? 'ring-2 ring-amber-400 rounded-lg bg-amber-400/10' : ''
      }`}
      style={{
        left: `${sticker.x}%`,
        top: `${sticker.y}%`,
        minWidth: isSelected ? '44px' : undefined,
        minHeight: isSelected ? '44px' : undefined,
        transform: `translate(-50%, -50%) rotate(${sticker.rotation || 0}deg)`,
        transformOrigin: 'center center',
        zIndex: isSelected ? 50 : 20,
        touchAction: 'none',
      }}
    >
      {/* Artwork container scaled via cqw instead of CSS scale() so handle buttons stay 1:1 clickable */}
      <div
        className="flex items-center justify-center pointer-events-none"
        style={{
          fontSize: `calc(12cqw * ${currentScale})`,
          lineHeight: 1.2,
          transform: `scaleX(${sticker.flipH ? -1 : 1})`,
        }}
      >
        {isImageSource(sticker.content) ? (
          <img
            src={sticker.content}
            crossOrigin={/^https?:\/\//i.test(sticker.content) ? 'anonymous' : undefined}
            alt="sticker"
            draggable={false}
            className="object-contain drop-shadow-md select-none"
            style={{ width: '1em', height: '1em' }}
          />
        ) : (
          <span
            className="drop-shadow-md select-none whitespace-nowrap inline-block"
            style={{
              color: sticker.color || 'inherit',
              fontFamily: sticker.fontFamily || 'inherit',
              backgroundColor: sticker.bgPill || 'transparent',
              padding: sticker.bgPill ? '0.18em 0.48em' : undefined,
              borderRadius: sticker.bgPill ? '9999px' : undefined,
              fontSize: sticker.isText ? '0.42em' : undefined,
              fontWeight: sticker.isText ? 700 : undefined,
              lineHeight: 1.25,
            }}
          >
            {sticker.content}
          </span>
        )}
      </div>

      {isSelected && (
        <>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onDelete(sticker.id);
            }}
            className="absolute -top-3 -right-3 w-6 h-6 bg-rose-500 hover:bg-rose-400 text-white rounded-full flex items-center justify-center shadow-lg"
            title="ลบสติกเกอร์"
          >
            <X className="w-3.5 h-3.5 stroke-[2.5]" />
          </button>

          <div
            onPointerDown={(e) => startAction(e, 'rotate')}
            onClick={(e) => e.stopPropagation()}
            className="absolute -top-3 -left-3 w-6 h-6 bg-amber-400 text-zinc-950 rounded-full flex items-center justify-center shadow-lg cursor-ew-resize"
            title="หมุน"
          >
            <RefreshCcw className="w-3 h-3 stroke-[2.5]" />
          </div>

          <div
            onPointerDown={(e) => startAction(e, 'resize')}
            onClick={(e) => e.stopPropagation()}
            className="absolute -bottom-3 -right-3 w-6 h-6 bg-white text-zinc-950 border-2 border-amber-500 rounded-full flex items-center justify-center shadow-lg cursor-nwse-resize"
            title="ย่อ/ขยาย"
          >
            <Maximize2 className="w-3 h-3 stroke-[2.5]" />
          </div>
        </>
      )}
    </div>
  );
}
