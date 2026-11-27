import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, RefreshCcw, X } from 'lucide-react';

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
  });

  const startAction = (e, nextAction) => {
    e.stopPropagation();
    if (e.cancelable) e.preventDefault();
    onSelect();

    const rect = containerRef.current?.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;

    startRef.current = {
      clientX,
      clientY,
      x: sticker.x,
      y: sticker.y,
      scale: sticker.scale || 1,
      rotation: sticker.rotation || 0,
      width: rect?.width || 1,
      height: rect?.height || 1,
    };
    setAction(nextAction);
  };

  const handleMove = useCallback(
    (e) => {
      if (!action) return;
      if (e.cancelable) e.preventDefault();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      const s = startRef.current;

      if (action === 'drag') {
        const dx = ((clientX - s.clientX) / s.width) * 100;
        const dy = ((clientY - s.clientY) / s.height) * 100;
        onUpdate(sticker.id, {
          x: Math.max(3, Math.min(97, Number((s.x + dx).toFixed(2)))),
          y: Math.max(3, Math.min(97, Number((s.y + dy).toFixed(2)))),
        });
      } else if (action === 'resize') {
        const delta = (clientX - s.clientX + (clientY - s.clientY)) / (s.width * 0.65);
        const nextScale = Math.max(0.25, Math.min(3.0, s.scale + delta));
        onUpdate(sticker.id, { scale: Number(nextScale.toFixed(2)) });
      } else if (action === 'rotate' && stickerRef.current) {
        const rect = stickerRef.current.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        let deg = Math.round(Math.atan2(clientY - cy, clientX - cx) * (180 / Math.PI)) + 90;
        if (deg > 180) deg -= 360;
        if (deg < -180) deg += 360;
        onUpdate(sticker.id, { rotation: deg });
      }
    },
    [action, onUpdate, sticker.id]
  );

  const handleEnd = useCallback(() => setAction(null), []);

  useEffect(() => {
    if (!action) return undefined;
    window.addEventListener('mousemove', handleMove, { passive: false });
    window.addEventListener('mouseup', handleEnd);
    window.addEventListener('touchmove', handleMove, { passive: false });
    window.addEventListener('touchend', handleEnd);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleEnd);
    };
  }, [action, handleMove, handleEnd]);

  return (
    <div
      ref={stickerRef}
      onMouseDown={(e) => startAction(e, 'drag')}
      onTouchStart={(e) => startAction(e, 'drag')}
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
        transform: `translate(-50%, -50%) rotate(${sticker.rotation || 0}deg) scale(${sticker.scale || 1})`,
        transformOrigin: 'center center',
        zIndex: isSelected ? 50 : 20,
        fontSize: '12cqw',
        lineHeight: 1,
        touchAction: 'none',
      }}
    >
      <div
        className="flex items-center justify-center pointer-events-none"
        style={{ transform: `scaleX(${sticker.flipH ? -1 : 1})` }}
      >
        {typeof sticker.content === 'string' && sticker.content.startsWith('data:image') ? (
          <img
            src={sticker.content}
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
              padding: sticker.bgPill ? '0.16em 0.45em' : undefined,
              borderRadius: sticker.bgPill ? '9999px' : undefined,
              fontSize: sticker.isText ? '0.42em' : undefined,
              fontWeight: sticker.isText ? 700 : undefined,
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
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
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
            onMouseDown={(e) => startAction(e, 'rotate')}
            onTouchStart={(e) => startAction(e, 'rotate')}
            className="absolute -top-7 left-1/2 -translate-x-1/2 w-6 h-6 bg-amber-400 text-zinc-950 rounded-full flex items-center justify-center shadow-lg cursor-ew-resize"
            title="หมุน"
          >
            <RefreshCcw className="w-3 h-3 stroke-[2.5]" />
          </div>

          <div
            onMouseDown={(e) => startAction(e, 'resize')}
            onTouchStart={(e) => startAction(e, 'resize')}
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
