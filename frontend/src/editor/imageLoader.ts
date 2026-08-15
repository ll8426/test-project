const MAX_EDGE = 4096;
const LARGE_FILE_BYTES = 8 * 1024 * 1024;

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

export interface LoadedImage {
  blob: Blob;
  objectUrl: string;
  width: number;
  height: number;
  compressed: boolean;
  warning?: string;
}

function isAllowedFile(file: File): boolean {
  if (ALLOWED_TYPES.has(file.type)) return true;
  return /\.(jpe?g|png|webp)$/i.test(file.name);
}

async function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), type, quality);
  });
  if (!blob) throw new Error('图片处理失败');
  return blob;
}

export async function loadAndMaybeCompress(file: File): Promise<LoadedImage> {
  if (!isAllowedFile(file)) {
    throw new Error('仅支持 JPG、PNG、WEBP 格式');
  }

  const bitmap = await createImageBitmap(file);
  const srcW = bitmap.width;
  const srcH = bitmap.height;
  const edge = Math.max(srcW, srcH);
  const scale = edge > MAX_EDGE ? MAX_EDGE / edge : 1;
  const outW = Math.max(1, Math.round(srcW * scale));
  const outH = Math.max(1, Math.round(srcH * scale));
  const tooLarge = file.size > LARGE_FILE_BYTES || scale < 1;

  const keepPng = file.type === 'image/png' || /\.png$/i.test(file.name);
  const type = keepPng ? 'image/png' : 'image/jpeg';
  const quality = keepPng ? 1 : 0.9;

  if (!tooLarge && scale === 1) {
    const objectUrl = URL.createObjectURL(file);
    bitmap.close();
    return {
      blob: file,
      objectUrl,
      width: srcW,
      height: srcH,
      compressed: false,
    };
  }

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('无法处理该图片');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, outW, outH);
  bitmap.close();

  const blob = await canvasToBlob(canvas, type, tooLarge && !keepPng ? 0.86 : quality);
  const objectUrl = URL.createObjectURL(blob);
  const warning = `原图 ${srcW}×${srcH}、${(file.size / 1024 / 1024).toFixed(1)}MB，已压缩为 ${outW}×${outH} 以免页面卡顿`;
  return {
    blob,
    objectUrl,
    width: outW,
    height: outH,
    compressed: true,
    warning,
  };
}

export async function blobFromCanvas(
  canvas: HTMLCanvasElement,
  type: string,
  quality = 0.92,
): Promise<Blob> {
  return canvasToBlob(canvas, type, quality);
}
