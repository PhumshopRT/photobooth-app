import React from 'react';
import { Download } from 'lucide-react';
import StudioBackground from '../components/StudioBackground.jsx';

export default function DownloadView({ landingConfig }) {
  const params = new URLSearchParams(window.location.search);
  const imgUrl = params.get('img');
  const vidUrl = params.get('vid');

  const downloadFile = async (url, filename) => {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
    } catch {
      window.open(url, '_blank');
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center p-4 sm:p-6 relative z-10 text-center">
      <StudioBackground config={landingConfig} />

      <div className="relative z-10 max-w-md w-full space-y-6 py-6">
        <div>
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold">
            {landingConfig?.brandText || 'STUDIO BOOTH'}
          </span>
          <h1 className="text-3xl font-bold text-white mt-2">ไฟล์ของคุณพร้อมดาวน์โหลดแล้ว!</h1>
          <p className="text-xs text-zinc-400 mt-1">
            แตะปุ่มด้านล่างเพื่อบันทึกรูปภาพและคลิป Timelapse ลงมือถือ
          </p>
        </div>

        {imgUrl && (
          <div className="glass-panel p-4 rounded-3xl border border-amber-500/30 space-y-4">
            <img
              src={imgUrl}
              alt="รูปถ่ายโฟโต้บูธ"
              className="w-64 max-w-full mx-auto rounded-2xl shadow-2xl border border-white/15"
            />
            <button
              type="button"
              onClick={() => downloadFile(imgUrl, `photobooth-${Date.now()}.jpg`)}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-500 text-zinc-950 font-bold text-sm flex items-center justify-center gap-2 shadow-lg"
            >
              <Download className="w-4 h-4" /> ดาวน์โหลดรูปภาพ HD
            </button>
            <p className="text-xs text-zinc-400">
              หากกดปุ่มไม่ติด สามารถแตะค้างที่รูปแล้วเลือก &quot;บันทึกรูปภาพ&quot; ได้เลย
            </p>
          </div>
        )}

        {vidUrl && (
          <div className="glass-panel p-4 rounded-3xl border border-amber-500/30 space-y-4">
            <div className="text-xs font-bold text-amber-300 uppercase tracking-wider">
              วิดีโอ Timelapse
            </div>
            <video
              src={vidUrl}
              autoPlay
              loop
              muted
              playsInline
              className="w-56 max-w-full mx-auto rounded-2xl border border-white/15"
            />
            <button
              type="button"
              onClick={() => downloadFile(vidUrl, `photobooth-timelapse-${Date.now()}.mp4`)}
              className="w-full py-3.5 rounded-2xl bg-zinc-900 hover:bg-zinc-800 border border-amber-500/40 text-amber-200 font-bold text-sm flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" /> ดาวน์โหลดคลิป Timelapse
            </button>
          </div>
        )}
        {!imgUrl && !vidUrl && (
          <div className="glass-panel p-6 rounded-3xl border border-white/10 space-y-4">
            <p className="text-sm text-zinc-300">
              ไม่พบลิงก์รูปภาพหรือวิดีโอใน URL นี้ กรุณาสแกน QR Code จากหน้าบูธใหม่อีกครั้ง
            </p>
            <button
              type="button"
              onClick={() => {
                window.location.href = window.location.pathname;
              }}
              className="px-5 py-2.5 rounded-xl bg-amber-500 text-zinc-950 font-bold text-xs"
            >
              กลับไปหน้าโฟโต้บูธ
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
