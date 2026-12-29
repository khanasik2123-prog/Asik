export interface PreparedImage {
  id: string;
  mimeType: string;
  base64: string;
  previewUrl: string;
  thumbnailUrl: string;
  label?: string;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('ছবিটি লোড করা যায়নি।'));
    img.src = src;
  });
}

function drawScaled(img: HTMLImageElement, maxDim: number, quality: number): {dataUrl: string; base64: string} {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const scale = Math.min(1, maxDim / Math.max(w, h, 1));
  const targetW = Math.max(1, Math.round(w * scale));
  const targetH = Math.max(1, Math.round(h * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('ক্যানভাস সাপোর্ট পাওয়া যায়নি।');
  }
  ctx.fillStyle = '#0B0E11';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);
  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  const commaIdx = dataUrl.indexOf(',');
  return {
    dataUrl,
    base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
  };
}

export async function prepareImageFromFile(file: File, label?: string): Promise<PreparedImage> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('ফাইল পড়তে সমস্যা হয়েছে।'));
    reader.readAsDataURL(file);
  });

  const img = await loadImageElement(rawUrl);
  const main = drawScaled(img, 1440, 0.86);
  const thumb = drawScaled(img, 360, 0.72);

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    mimeType: 'image/jpeg',
    base64: main.base64,
    previewUrl: main.dataUrl,
    thumbnailUrl: thumb.dataUrl,
    label: label || file.name,
  };
}

export async function prepareImageFromVideo(video: HTMLVideoElement, label?: string): Promise<PreparedImage> {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) {
    throw new Error('ভিডিও ফ্রেম এখনো প্রস্তুত হয়নি। এক সেকেন্ড অপেক্ষা করুন।');
  }

  const scale = Math.min(1, 1440 / Math.max(vw, vh));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(vw * scale));
  canvas.height = Math.max(1, Math.round(vh * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('ফ্রেম ক্যাপচার করা যায়নি।');
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  const mainDataUrl = canvas.toDataURL('image/jpeg', 0.86);
  const commaIdx = mainDataUrl.indexOf(',');

  const thumbScale = Math.min(1, 360 / Math.max(vw, vh));
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = Math.max(1, Math.round(vw * thumbScale));
  thumbCanvas.height = Math.max(1, Math.round(vh * thumbScale));
  const tctx = thumbCanvas.getContext('2d');
  if (tctx) {
    tctx.drawImage(video, 0, 0, thumbCanvas.width, thumbCanvas.height);
  }
  const thumbDataUrl = thumbCanvas.toDataURL('image/jpeg', 0.72);

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    mimeType: 'image/jpeg',
    base64: commaIdx >= 0 ? mainDataUrl.slice(commaIdx + 1) : mainDataUrl,
    previewUrl: mainDataUrl,
    thumbnailUrl: thumbDataUrl,
    label: label || 'লাইভ ক্যাপচার',
  };
}
