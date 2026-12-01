import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Download,
  Loader2,
  Printer,
  QrCode,
  RefreshCcw,
  Smartphone,
} from 'lucide-react';
import StudioBackground from '../components/StudioBackground.jsx';
import {
  compositeQrOnImage,
  generateQrDataUrl,
  uploadBoothMedia,
} from '../lib/cloudinary.js';

export default function ShareView({
  image,
  videoBlob,
  timelapseSpeed = 2,
  cloudConfig,
  landingConfig,
  onDone,
}) {
  const safeSpeed = Number(timelapseSpeed) || 2;
  const [isUploading, setIsUploading] = useState(false);
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [printableImage, setPrintableImage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [remoteVideoUrl, setRemoteVideoUrl] = useState('');
  const [uploadRetryKey, setUploadRetryKey] = useState(0);

  useEffect(() => {
    if (!videoBlob) {
      setVideoUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(videoBlob);
    setVideoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [videoBlob]);

  useEffect(() => {
    if (!image) return undefined;

    if (!cloudConfig?.cloudName || !cloudConfig?.uploadPreset) {
      setErrorMsg(
        'ยังไม่ได้ตั้งค่า Cloudinary ในหน้าแอดมิน (QR Code จะใช้งานได้เมื่อใส่ Cloud Name และ Upload Preset)'
      );
      return undefined;
    }

    let mounted = true;
    async function processUpload() {
      setIsUploading(true);
      setErrorMsg('');
      setRemoteVideoUrl('');
      try {
        const { vidUrl, downloadPageUrl } = await uploadBoothMedia({
          imageDataUrl: image,
          videoBlob,
          cloudConfig,
          timelapseSpeed: safeSpeed,
        });
        if (!mounted) return;
        setRemoteVideoUrl(vidUrl || '');
        const qrData = await generateQrDataUrl(downloadPageUrl);
        if (!mounted) return;
        setQrCodeUrl(qrData);

        const merged = await compositeQrOnImage(image, qrData);
        if (mounted) setPrintableImage(merged);
      } catch (err) {
        if (mounted) {
          setErrorMsg(err?.message || 'อัปโหลดไปยัง Cloudinary ไม่สำเร็จ');
        }
      } finally {
        if (mounted) setIsUploading(false);
      }
    }
    processUpload();
    return () => {
      mounted = false;
    };
  }, [image, videoBlob, cloudConfig, safeSpeed, uploadRetryKey]);

  const handleDownloadImage = () => {
    if (!image) return;
    const link = document.createElement('a');
    link.href = printableImage || image;
    link.download = `photobooth-${Date.now()}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadVideo = async () => {
    if (remoteVideoUrl) {
      try {
        const res = await fetch(remoteVideoUrl);
        if (!res.ok) throw new Error('download failed');
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = `photobooth-timelapse-${Date.now()}.mp4`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
        return;
      } catch {
        window.open(remoteVideoUrl, '_blank');
        return;
      }
    }
    if (!videoUrl) return;
    const link = document.createElement('a');
    link.href = videoUrl;
    link.download = `photobooth-timelapse-${Date.now()}.webm`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const applyPreviewSpeed = (el) => {
    if (!el) return;
    el.defaultPlaybackRate = safeSpeed;
    el.playbackRate = safeSpeed;
  };

  const handlePrint = () => {
    if (!image) return;
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(`
      <html>
        <head>
          <title>Print Photobooth</title>
          <style>
            @page { margin: 0; }
            body { margin: 0; display: flex; justify-content: center; align-items: center; height: 100vh; background: #fff; }
            img { max-width: 100%; max-height: 100%; object-fit: contain; }
          </style>
        </head>
        <body>
          <img src="${printableImage || image}" onload="window.print(); setTimeout(() => window.parent.document.body.removeChild(window.frameElement), 800);" />
        </body>
      </html>
    `);
    doc.close();
  };

  return (
    <div className="min-h-[100dvh] flex items-center justify-center p-4 sm:p-6 md:p-8 relative z-10 overflow-y-auto">
      <StudioBackground config={landingConfig} />

      <div className="relative z-10 max-w-5xl w-full grid md:grid-cols-2 gap-8 md:gap-12 items-center py-4">
        {/* Left: Final Strip + Timelapse */}
        <div className="flex flex-col items-center gap-5">
          <div className="p-3 rounded-3xl glass-panel border border-amber-500/30 shadow-2xl">
            <img
              src={printableImage || image}
              alt="ภาพถ่ายสำเร็จ"
              className="max-h-[54dvh] object-contain rounded-2xl shadow-lg"
            />
          </div>

          {videoUrl && (
            <div className="relative w-full max-w-[280px] p-2.5 rounded-2xl glass-panel border border-amber-500/30">
              <div className="text-[11px] font-bold text-amber-300 mb-1.5 flex items-center justify-between">
                <span>คลิป Timelapse เบื้องหลัง ({safeSpeed}x)</span>
                <button
                  type="button"
                  onClick={handleDownloadVideo}
                  className="px-2 py-0.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 flex items-center gap-1"
                >
                  <Download className="w-3 h-3" /> บันทึกคลิป
                </button>
              </div>
              <video
                src={videoUrl}
                autoPlay
                loop
                muted
                playsInline
                className="w-full rounded-xl"
                ref={applyPreviewSpeed}
                onLoadedMetadata={(e) => applyPreviewSpeed(e.currentTarget)}
                onPlay={(e) => applyPreviewSpeed(e.currentTarget)}
              />
            </div>
          )}
        </div>

        {/* Right: Unified QR Code & Actions */}
        <div className="space-y-5 text-center md:text-left">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold">
              พร้อมดาวน์โหลด
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-white mt-2">
              {landingConfig?.shareTitle || 'รูปภาพของคุณพร้อมแล้ว!'}
            </h2>
            <p className="text-sm text-zinc-400 mt-1.5 leading-relaxed">
              {landingConfig?.shareSubtitle ||
                'สแกน QR Code เพื่อดาวน์โหลดทั้งรูปภาพและคลิป Timelapse ในลิงก์เดียว'}
            </p>
          </div>

          {/* Unified QR Code Box */}
          <div className="glass-panel p-5 rounded-3xl border border-amber-500/30 space-y-4">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start justify-between gap-2 text-left">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
                {cloudConfig?.cloudName && cloudConfig?.uploadPreset && !isUploading && (
                  <button
                    type="button"
                    onClick={() => setUploadRetryKey((k) => k + 1)}
                    className="px-2.5 py-1 rounded-lg bg-amber-500 text-zinc-950 font-bold shrink-0 flex items-center gap-1"
                  >
                    <RefreshCcw className="w-3 h-3" /> ลองใหม่
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center gap-5">
              <div className="w-28 h-28 rounded-2xl bg-white p-2 flex items-center justify-center shrink-0 shadow-xl">
                {isUploading ? (
                  <div className="flex flex-col items-center gap-1.5 text-zinc-700">
                    <Loader2 className="w-6 h-6 animate-spin text-amber-600" />
                    <span className="text-[11px] font-semibold text-center leading-tight">
                      กำลังสร้าง QR...
                    </span>
                  </div>
                ) : qrCodeUrl ? (
                  <img src={qrCodeUrl} alt="QR Code สำหรับดาวน์โหลด" className="w-full h-full object-contain" />
                ) : (
                  <QrCode className="w-10 h-10 text-zinc-400" />
                )}
              </div>

              <div className="flex-1 text-left space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400">
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>QR รวมรูปภาพ + คลิป Timelapse</span>
                </div>
                <h3 className="text-base font-bold text-white">สแกนรับไฟล์ลงมือถือ</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  เปิดกล้องมือถือสแกนเพื่อบันทึกรูปภาพความละเอียดสูงและวิดีโอเบื้องหลังลงเครื่องทันที
                </p>
              </div>
            </div>
          </div>

          {/* Direct Action Buttons */}
          <div className="grid sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleDownloadImage}
              className="py-3.5 px-5 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-zinc-950 font-bold text-sm flex items-center justify-center gap-2 shadow-lg"
            >
              <Download className="w-4 h-4" />
              <span>ดาวน์โหลดรูปภาพ</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="py-3.5 px-5 rounded-2xl bg-zinc-900 hover:bg-zinc-800 border border-amber-500/40 text-amber-200 font-bold text-sm flex items-center justify-center gap-2"
            >
              <Printer className="w-4 h-4" />
              <span>พิมพ์รูปภาพ</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onDone}
            className="w-full py-3 px-5 rounded-2xl bg-zinc-900/70 hover:bg-zinc-800 border border-white/10 text-zinc-300 text-xs font-semibold flex items-center justify-center gap-2"
          >
            <RefreshCcw className="w-4 h-4 text-amber-400" />
            <span>กลับหน้าแรกเพื่อถ่ายรอบใหม่</span>
          </button>
        </div>
      </div>
    </div>
  );
}
