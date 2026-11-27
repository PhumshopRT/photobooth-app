export function drawVideoCover(ctx, video, x, y, width, height) {
  const sourceWidth = video.videoWidth || width;
  const sourceHeight = video.videoHeight || height;
  const sourceAspect = sourceWidth / sourceHeight;
  const targetAspect = width / height;
  let cropWidth = sourceWidth;
  let cropHeight = sourceHeight;
  let cropX = 0;
  let cropY = 0;

  if (sourceAspect > targetAspect) {
    cropWidth = sourceHeight * targetAspect;
    cropX = (sourceWidth - cropWidth) / 2;
  } else {
    cropHeight = sourceWidth / targetAspect;
    cropY = (sourceHeight - cropHeight) / 2;
  }

  ctx.drawImage(video, cropX, cropY, cropWidth, cropHeight, x, y, width, height);
}

/**
 * Creates a self-contained timelapse video recorder bound to a live <video> and offscreen <canvas>.
 * Preserves compatibility with Cloudinary .webm -> .mp4 delivery.
 */
export function createTimelapseRecorder({ videoEl, canvasEl, targetAspect = 1.33, isMirroredRef }) {
  if (!videoEl || !canvasEl || typeof canvasEl.captureStream !== 'function') {
    return {
      start: () => {},
      stop: async () => null,
    };
  }

  const sourceWidth = videoEl.videoWidth || 1280;
  const sourceHeight = videoEl.videoHeight || 720;
  if (sourceWidth / sourceHeight > targetAspect) {
    canvasEl.height = Math.min(720, sourceHeight);
    canvasEl.width = Math.round(canvasEl.height * targetAspect);
  } else {
    canvasEl.width = Math.min(960, sourceWidth);
    canvasEl.height = Math.round(canvasEl.width / targetAspect);
  }

  const ctx = canvasEl.getContext('2d');
  if (!ctx) {
    return { start: () => {}, stop: async () => null };
  }

  let rafId = null;
  let recorder = null;
  let stream = null;
  let chunks = [];

  const renderLoop = () => {
    if (!videoEl || videoEl.readyState < 2) {
      rafId = requestAnimationFrame(renderLoop);
      return;
    }
    ctx.save();
    if (isMirroredRef?.current) {
      ctx.translate(canvasEl.width, 0);
      ctx.scale(-1, 1);
    }
    drawVideoCover(ctx, videoEl, 0, 0, canvasEl.width, canvasEl.height);
    ctx.restore();
    rafId = requestAnimationFrame(renderLoop);
  };

  const start = () => {
    try {
      chunks = [];
      rafId = requestAnimationFrame(renderLoop);
      stream = canvasEl.captureStream(30);
      let options = { mimeType: 'video/webm' };
      if (typeof MediaRecorder !== 'undefined') {
        if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9')) {
          options = { mimeType: 'video/webm;codecs=vp9' };
        } else if (MediaRecorder.isTypeSupported('video/mp4')) {
          options = { mimeType: 'video/mp4' };
        }
        recorder = new MediaRecorder(stream, options);
        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) chunks.push(event.data);
        };
        recorder.start(500);
      }
    } catch {
      recorder = null;
    }
  };

  const stop = () =>
    new Promise((resolve) => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (recorder && recorder.state === 'recording') {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          const mime = recorder?.mimeType || 'video/webm';
          const blob = chunks.length > 0 ? new Blob(chunks, { type: mime }) : null;
          stream?.getTracks().forEach((t) => t.stop());
          resolve(blob);
        };
        const safetyTimer = setTimeout(finish, 2500);
        recorder.onstop = () => {
          clearTimeout(safetyTimer);
          finish();
        };
        recorder.onerror = () => {
          clearTimeout(safetyTimer);
          finish();
        };
        try {
          recorder.stop();
        } catch {
          clearTimeout(safetyTimer);
          finish();
        }
      } else {
        stream?.getTracks().forEach((t) => t.stop());
        resolve(null);
      }
    });

  return { start, stop };
}
