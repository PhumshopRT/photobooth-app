import React, { useEffect, useRef } from 'react';
import { drawFrameBackground } from '../lib/stripRenderer.js';

export default function FramePatternLayer({ frame, width = 800, height = 2400 }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    canvas.width = width;
    canvas.height = height;
    drawFrameBackground(ctx, width, height, frame);
  }, [frame, width, height]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 z-0 w-full h-full pointer-events-none"
    />
  );
}
