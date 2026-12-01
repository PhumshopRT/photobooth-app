import QRCode from 'qrcode';

export async function uploadDataUrlImageToCloudinary(dataUrl, cloudConfig) {
  if (!cloudConfig?.cloudName || !cloudConfig?.uploadPreset) {
    throw new Error('ยังไม่ได้ตั้งค่า Cloudinary');
  }
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image')) {
    return dataUrl;
  }
  const imgRes = await fetch(dataUrl);
  const blob = await imgRes.blob();
  const formData = new FormData();
  formData.append('file', blob);
  formData.append('upload_preset', cloudConfig.uploadPreset);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudConfig.cloudName.trim())}/image/upload`,
    { method: 'POST', body: formData }
  );
  const data = await res.json();
  if (!res.ok || data.error || !data.secure_url) {
    throw new Error(data.error?.message || 'อัปโหลดรูปขึ้น Cloudinary ไม่สำเร็จ');
  }
  return data.secure_url;
}

export function buildTimelapseDeliveryUrl(secureUrl, speed = 2) {
  if (!secureUrl || typeof secureUrl !== 'string') return '';
  let url = secureUrl.replace(/\.(webm|ogg)$/i, '.mp4');
  const pct = Math.max(-50, Math.min(100, Math.round(((Number(speed) || 1) - 1) * 100)));
  if (pct !== 0 && url.includes('/video/upload/') && !url.includes('/e_accelerate:')) {
    url = url.replace('/video/upload/', `/video/upload/e_accelerate:${pct}/`);
  }
  return url;
}

export async function uploadBoothMedia({
  imageDataUrl,
  videoBlob,
  cloudConfig,
  timelapseSpeed = 2,
}) {
  if (!cloudConfig?.cloudName || !cloudConfig?.uploadPreset) {
    throw new Error('กรุณาตั้งค่า Cloudinary (Cloud Name & Upload Preset) ในหน้าแอดมินเพื่อให้สแกน QR Code ได้');
  }

  const uploadFile = async (file, resourceType) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', cloudConfig.uploadPreset);
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudConfig.cloudName.trim())}/${resourceType}/upload`,
      { method: 'POST', body: formData }
    );
    const data = await res.json();
    if (!res.ok || data.error) {
      throw new Error(data.error?.message || `อัปโหลด ${resourceType} ไม่สำเร็จ`);
    }
    return data.secure_url;
  };

  const imgRes = await fetch(imageDataUrl);
  const imageBlob = await imgRes.blob();
  const imgUrl = await uploadFile(imageBlob, 'image');

  let vidUrl = '';
  if (videoBlob && videoBlob.size > 0) {
    const rawVidUrl = await uploadFile(videoBlob, 'video');
    vidUrl = buildTimelapseDeliveryUrl(rawVidUrl, timelapseSpeed);
  }

  const shareUrl = new URL(window.location.href);
  shareUrl.search = '';
  shareUrl.searchParams.set('download', '1');
  shareUrl.searchParams.set('img', imgUrl);
  if (vidUrl) shareUrl.searchParams.set('vid', vidUrl);

  return {
    imgUrl,
    vidUrl,
    downloadPageUrl: shareUrl.toString(),
  };
}

export async function generateQrDataUrl(targetUrl) {
  try {
    return await QRCode.toDataURL(targetUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#000000', light: '#ffffff' },
    });
  } catch {
    return `https://api.qrserver.com/v1/create-qr-code/?size=320x320&data=${encodeURIComponent(targetUrl)}&bgcolor=ffffff&color=000000`;
  }
}

export async function compositeQrOnImage(baseImageUrl, qrDataUrl) {
  return new Promise((resolve) => {
    const baseImg = new Image();
    baseImg.crossOrigin = 'anonymous';
    baseImg.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = baseImg.width;
      canvas.height = baseImg.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(baseImageUrl);
        return;
      }
      ctx.drawImage(baseImg, 0, 0);

      const qrImg = new Image();
      qrImg.crossOrigin = 'anonymous';
      qrImg.onload = () => {
        const qrSize = Math.round(Math.max(canvas.width * 0.12, 92));
        const pad = Math.round(canvas.width * 0.03);
        const x = canvas.width - qrSize - pad;
        const y = canvas.height - qrSize - pad;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 4, y - 4, qrSize + 8, qrSize + 8);
        ctx.drawImage(qrImg, x, y, qrSize, qrSize);
        try {
          resolve(canvas.toDataURL('image/jpeg', 0.95));
        } catch {
          resolve(baseImageUrl);
        }
      };
      qrImg.onerror = () => resolve(baseImageUrl);
      qrImg.src = qrDataUrl;
    };
    baseImg.onerror = () => resolve(baseImageUrl);
    baseImg.src = baseImageUrl;
  });
}
