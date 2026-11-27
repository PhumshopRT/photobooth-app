import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  FlipHorizontal,
  Image as ImageIcon,
  RefreshCcw,
  SwitchCamera,
  X,
} from 'lucide-react';
import { playAudioTone } from '../lib/audio.js';
import { createTimelapseRecorder, drawVideoCover } from '../lib/timelapse.js';
import {
  getCaptureAspect,
  getTemplateCaptureCount,
  getTemplateShotCount,
} from '../lib/stripRenderer.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default function CaptureView({ template, timerSeconds = 5, photoConfig, onComplete, onBack }) {
  const videoRef = useRef(null);
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const recordCanvasRef = useRef(null);
  const streamRef = useRef(null);
  const recorderCtrlRef = useRef(null);
  const sequenceRunningRef = useRef(false);
  const isMirroredRef = useRef(true);

  const [stageSize, setStageSize] = useState({ width: 640, height: 480 });
  const [cameraState, setCameraState] = useState('loading'); // 'loading' | 'ready' | 'error'
  const [cameraError, setCameraError] = useState('');
  const [cameraRetryKey, setCameraRetryKey] = useState(0);
  const [videoDevices, setVideoDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [isMirrored, setIsMirrored] = useState(true);

  const [status, setStatus] = useState('idle'); // 'idle' | 'countdown' | 'flashing' | 'done'
  const [count, setCount] = useState(timerSeconds);
  const [shotIndex, setShotIndex] = useState(0);
  const [captured, setCaptured] = useState([]);

  const shotTarget = getTemplateShotCount(template);
  const captureCount = getTemplateCaptureCount(template);
  const captureAspect = getCaptureAspect(template, 0, photoConfig);

  const frameWidth = Math.max(
    180,
    Math.min(stageSize.width, stageSize.height * captureAspect)
  );
  const frameHeight = Math.max(140, frameWidth / captureAspect);

  useEffect(() => {
    isMirroredRef.current = isMirrored;
  }, [isMirrored]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([entry]) => {
      setStageSize({
        width: entry.contentRect.width || 640,
        height: entry.contentRect.height || 480,
      });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let active = true;
    async function initCamera() {
      setCameraState('loading');
      setCameraError('');
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('เบราว์เซอร์นี้ไม่รองรับการใช้งานกล้อง กรุณาเปิดผ่าน HTTPS หรือ localhost');
        }
        const constraints = selectedDeviceId
          ? { deviceId: { exact: selectedDeviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
          : { facingMode: { ideal: 'user' }, width: { ideal: 1920 }, height: { ideal: 1080 } };

        const stream = await navigator.mediaDevices.getUserMedia({ video: constraints, audio: false });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          const video = videoRef.current;
          video.muted = true;
          video.srcObject = stream;
          await video.play().catch(() => {});

          // Wait briefly until the video stream reports non-zero frame dimensions
          const deadline = Date.now() + 2500;
          while (active && video.videoWidth === 0 && Date.now() < deadline) {
            await wait(50);
          }
          if (active) setCameraState('ready');
        }
        if (navigator.mediaDevices?.enumerateDevices) {
          const list = await navigator.mediaDevices.enumerateDevices();
          if (active) setVideoDevices(list.filter((d) => d.kind === 'videoinput'));
        }
      } catch (err) {
        if (!active) return;
        const msg =
          err?.name === 'NotAllowedError'
            ? 'กรุณากดอนุญาตการใช้กล้องในเบราว์เซอร์ แล้วลองใหม่อีกครั้ง'
            : err?.name === 'NotFoundError'
              ? 'ไม่พบกล้องที่เชื่อมต่ออยู่ กรุณาเสียบกล้องแล้วลองใหม่'
              : err?.message || 'เปิดกล้องไม่สำเร็จ';
        setCameraError(msg);
        setCameraState('error');
      }
    }
    initCamera();

    return () => {
      active = false;
      sequenceRunningRef.current = false;
      recorderCtrlRef.current?.stop();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [cameraRetryKey, selectedDeviceId]);

  const snapRawPhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video?.videoWidth || !canvas) {
      throw new Error('สัญญาณกล้องขาดหายระหว่างถ่าย กรุณาลองใหม่');
    }

    const sw = video.videoWidth;
    const sh = video.videoHeight;
    if (sw / sh > captureAspect) {
      canvas.height = sh;
      canvas.width = Math.round(sh * captureAspect);
    } else {
      canvas.width = sw;
      canvas.height = Math.round(sw / captureAspect);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('ไม่สามารถเตรียมแคนวาสสำหรับถ่ายภาพได้');

    // Capture raw unfiltered frame so filters in DecorateView apply once without stacking!
    ctx.save();
    if (isMirroredRef.current) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    drawVideoCover(ctx, video, 0, 0, canvas.width, canvas.height);
    ctx.restore();
    return canvas.toDataURL('image/jpeg', 0.95);
  };

  const startShootingSequence = async () => {
    if (sequenceRunningRef.current || cameraState !== 'ready' || !videoRef.current?.videoWidth) return;
    sequenceRunningRef.current = true;
    const collected = [];
    setCaptured([]);

    const recCtrl = createTimelapseRecorder({
      videoEl: videoRef.current,
      canvasEl: recordCanvasRef.current,
      targetAspect: captureAspect,
      isMirroredRef,
    });
    recorderCtrlRef.current = recCtrl;
    recCtrl.start();

    try {
      for (let i = 0; i < captureCount; i += 1) {
        setShotIndex(i);
        setStatus('countdown');

        for (let sec = timerSeconds; sec > 0; sec -= 1) {
          if (!sequenceRunningRef.current) return;
          setCount(sec);
          playAudioTone('beep');
          await wait(1000);
        }
        if (!sequenceRunningRef.current) return;

        setStatus('flashing');
        playAudioTone('shutter');
        await wait(160);

        const imgData = snapRawPhoto();
        collected.push(imgData);
        setCaptured([...collected]);

        if (i < captureCount - 1) {
          setStatus('idle');
          await wait(750);
        }
      }

      setStatus('done');
      const videoBlob = await recCtrl.stop();
      recorderCtrlRef.current = null;
      await wait(350);
      if (!sequenceRunningRef.current) return;
      onComplete(collected, videoBlob);
    } catch (err) {
      await recCtrl.stop();
      recorderCtrlRef.current = null;
      setCameraError(err?.message || 'ถ่ายรูปไม่สำเร็จ กรุณาลองอีกครั้ง');
      setCameraState('error');
      setStatus('idle');
    } finally {
      sequenceRunningRef.current = false;
    }
  };

  const switchCamera = () => {
    if (videoDevices.length < 2) return;
    const idx = videoDevices.findIndex((d) => d.deviceId === selectedDeviceId);
    const next = videoDevices[(idx + 1) % videoDevices.length];
    if (next) setSelectedDeviceId(next.deviceId);
  };

  return (
    <div className="h-[100dvh] flex flex-col bg-zinc-950 p-3 sm:p-5 select-none overflow-hidden">
      <div className="flex-1 min-h-0 rounded-3xl border border-white/10 bg-black relative overflow-hidden flex flex-col">
        {/* Top Controls Bar */}
        <header className="relative z-30 px-4 pt-4 pb-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            disabled={status === 'countdown' || status === 'flashing'}
            className="px-3.5 py-2 rounded-full bg-zinc-900/85 hover:bg-zinc-800 border border-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 disabled:opacity-40"
          >
            <X className="w-4 h-4" />
            <span>เปลี่ยนเทมเพลต</span>
          </button>

          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-900/85 border border-amber-500/30 text-xs font-mono">
            <span className={`w-2.5 h-2.5 rounded-full ${status !== 'idle' ? 'bg-red-500 animate-pulse' : 'bg-emerald-400'}`} />
            <span className="text-zinc-200 font-semibold">
              {status === 'idle' ? 'TIMELAPSE READY' : 'REC TIMELAPSE'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {videoDevices.length > 1 && (
              <button
                type="button"
                onClick={switchCamera}
                disabled={status !== 'idle'}
                title="สลับกล้อง"
                className="p-2.5 rounded-full bg-zinc-900/85 border border-white/10 text-amber-300 disabled:opacity-40"
              >
                <SwitchCamera className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsMirrored((v) => !v)}
              disabled={status !== 'idle'}
              title={isMirrored ? 'ปิดกระจก' : 'เปิดกระจก'}
              className={`p-2.5 rounded-full border disabled:opacity-40 ${
                isMirrored
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                  : 'bg-zinc-900/85 border-white/10 text-zinc-400'
              }`}
            >
              <FlipHorizontal className="w-4 h-4" />
            </button>
            <div className="px-3.5 py-1.5 rounded-full bg-zinc-900/85 border border-amber-500/30 text-xs font-bold text-amber-300 font-mono">
              {Math.min(shotIndex + 1, captureCount)} / {captureCount}
            </div>
          </div>
        </header>

        {/* Camera Stage */}
        <div ref={stageRef} className="flex-1 min-h-0 flex items-center justify-center p-2 sm:p-4 relative">
          <div
            className="relative rounded-2xl overflow-hidden border border-amber-500/35 bg-zinc-950 shadow-2xl"
            style={{ width: `${frameWidth}px`, height: `${frameHeight}px` }}
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover ${isMirrored ? '-scale-x-100' : ''}`}
            />
            <canvas ref={canvasRef} className="hidden" />
            <canvas ref={recordCanvasRef} className="hidden" />

            {/* Subtle Corner Viewfinder Brackets (never obstruct center) */}
            <div className="absolute inset-5 pointer-events-none z-10">
              <div className="absolute top-0 left-0 w-7 h-7 border-t-2 border-l-2 border-amber-400/75 rounded-tl-lg" />
              <div className="absolute top-0 right-0 w-7 h-7 border-t-2 border-r-2 border-amber-400/75 rounded-tr-lg" />
              <div className="absolute bottom-0 left-0 w-7 h-7 border-b-2 border-l-2 border-amber-400/75 rounded-bl-lg" />
              <div className="absolute bottom-0 right-0 w-7 h-7 border-b-2 border-r-2 border-amber-400/75 rounded-br-lg" />
            </div>

            {/* Shutter Flash */}
            {status === 'flashing' && (
              <div className="absolute inset-0 bg-white z-40 pointer-events-none" />
            )}

            {/* Crisp Corner Countdown Badge (Zero Blur, Unobstructed Center) */}
            {status === 'countdown' && (
              <div className="absolute top-4 right-4 z-30 pointer-events-none">
                <div className="flex items-center gap-3 bg-zinc-950/90 border-2 border-amber-400 rounded-2xl px-4 py-2.5 shadow-[0_0_25px_rgba(245,158,11,0.45)]">
                  <div className="w-12 h-12 rounded-xl bg-amber-400 text-zinc-950 font-bold text-3xl flex items-center justify-center font-mono">
                    {count}
                  </div>
                  <div className="text-left pr-1">
                    <div className="text-xs font-bold text-amber-300">
                      ช็อตที่ {shotIndex + 1} / {captureCount}
                    </div>
                    <div className="text-xs text-zinc-200">โพสท่าได้เลย ({count} วินาที)</div>
                  </div>
                </div>
              </div>
            )}

            {/* Camera Error / Loading Overlay */}
            {cameraState !== 'ready' && (
              <div className="absolute inset-0 bg-zinc-950/90 z-30 flex flex-col items-center justify-center p-6 text-center gap-3">
                {cameraState === 'error' ? (
                  <>
                    <AlertCircle className="w-10 h-10 text-amber-400" />
                    <p className="text-sm text-zinc-200 max-w-sm">{cameraError}</p>
                    <button
                      type="button"
                      onClick={() => setCameraRetryKey((k) => k + 1)}
                      className="px-4 py-2 rounded-xl bg-amber-500 text-zinc-950 font-bold text-xs flex items-center gap-1.5"
                    >
                      <RefreshCcw className="w-4 h-4" /> ลองเปิดกล้องใหม่
                    </button>
                  </>
                ) : (
                  <span className="text-sm text-zinc-400">กำลังเชื่อมต่อกล้อง...</span>
                )}
              </div>
            )}

            {/* Idle Start Trigger */}
            {cameraState === 'ready' && status === 'idle' && captured.length === 0 && (
              <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2.5">
                <button
                  type="button"
                  onClick={startShootingSequence}
                  className="w-20 h-20 rounded-full border-4 border-amber-400 bg-amber-500/25 p-1.5 flex items-center justify-center hover:scale-105 active:scale-95 transition shadow-[0_0_30px_rgba(245,158,11,0.5)]"
                  title="เริ่มถ่ายรูป"
                >
                  <div className="w-full h-full rounded-full bg-gradient-to-tr from-amber-500 to-yellow-400 flex items-center justify-center text-zinc-950">
                    <Camera className="w-8 h-8 stroke-[2.2]" />
                  </div>
                </button>
                <span className="px-4 py-1.5 rounded-full bg-zinc-950/85 border border-amber-500/30 text-xs font-semibold text-amber-200 whitespace-nowrap">
                  แตะเพื่อถ่าย {captureCount} ใบ (คัดเหลือ {shotTarget} ใบ) · นับ {timerSeconds} วิ
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Over-Capture Tray */}
      <div className="h-24 sm:h-28 mt-3 shrink-0 kiosk-card rounded-2xl p-2.5 flex items-center justify-center gap-2.5 overflow-x-auto">
        {Array.from({ length: captureCount }).map((_, i) => {
          const isCurrent = i === shotIndex && status !== 'idle' && status !== 'done';
          return (
            <div
              key={i}
              className={`h-full rounded-xl overflow-hidden border-2 shrink-0 bg-zinc-900 relative transition ${
                isCurrent
                  ? 'border-amber-400 scale-105 shadow-lg'
                  : captured[i]
                    ? 'border-amber-500/40'
                    : 'border-white/10'
              }`}
              style={{ aspectRatio: captureAspect }}
            >
              {captured[i] ? (
                <img src={captured[i]} alt={`ช็อต ${i + 1}`} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-zinc-500 gap-1 px-2">
                  <ImageIcon className="w-4 h-4 opacity-50" />
                  <span className="text-[11px] font-mono">ใบ {i + 1}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
