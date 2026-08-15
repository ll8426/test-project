const MAX_WORKING_EDGE = 2048;
const MAX_HISTORY = 24;

export type CutoutBrushMode = 'erase' | 'restore';

export interface BrushSettings {
  size: number;
  hardness: number;
}

function makeBrush(size: number, hardness: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const dim = Math.max(2, Math.round(size));
  canvas.width = dim;
  canvas.height = dim;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const r = dim / 2;
  const inner = r * Math.min(0.98, Math.max(0, hardness));
  const gradient = ctx.createRadialGradient(r, r, inner, r, r, r);
  gradient.addColorStop(0, 'rgba(0,0,0,1)');
  gradient.addColorStop(0.75, 'rgba(0,0,0,0.85)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, dim, dim);
  return canvas;
}

function copyCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const next = document.createElement('canvas');
  next.width = source.width;
  next.height = source.height;
  next.getContext('2d')?.drawImage(source, 0, 0);
  return next;
}

function blurAlpha(canvas: HTMLCanvasElement, radius: number): void {
  if (radius <= 0) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width, height } = canvas;
  const src = ctx.getImageData(0, 0, width, height);
  const data = src.data;
  const alpha = new Float32Array(width * height);
  for (let i = 0; i < width * height; i += 1) {
    alpha[i] = data[i * 4 + 3];
  }
  const tmp = new Float32Array(width * height);
  const r = Math.round(radius);
  const passes = 2;
  for (let p = 0; p < passes; p += 1) {
    for (let y = 0; y < height; y += 1) {
      let sum = 0;
      for (let x = -r; x <= r; x += 1) {
        const cx = Math.min(width - 1, Math.max(0, x));
        sum += alpha[y * width + cx];
      }
      for (let x = 0; x < width; x += 1) {
        tmp[y * width + x] = sum / (r * 2 + 1);
        const remove = Math.min(width - 1, Math.max(0, x - r));
        const add = Math.min(width - 1, Math.max(0, x + r + 1));
        sum += alpha[y * width + add] - alpha[y * width + remove];
      }
    }
    for (let x = 0; x < width; x += 1) {
      let sum = 0;
      for (let y = -r; y <= r; y += 1) {
        const cy = Math.min(height - 1, Math.max(0, y));
        sum += tmp[cy * width + x];
      }
      for (let y = 0; y < height; y += 1) {
        alpha[y * width + x] = sum / (r * 2 + 1);
        const remove = Math.min(height - 1, Math.max(0, y - r));
        const add = Math.min(height - 1, Math.max(0, y + r + 1));
        sum += tmp[add * width + x] - tmp[remove * width + x];
      }
    }
  }
  for (let i = 0; i < width * height; i += 1) {
    data[i * 4 + 3] = Math.max(0, Math.min(255, alpha[i]));
  }
  ctx.putImageData(src, 0, 0);
}

export class CutoutSession {
  readonly original: HTMLCanvasElement;
  readonly working: HTMLCanvasElement;
  readonly width: number;
  readonly height: number;
  readonly downscaled: boolean;
  private history: HTMLCanvasElement[] = [];
  private redoStack: HTMLCanvasElement[] = [];

  private constructor(
    original: HTMLCanvasElement,
    working: HTMLCanvasElement,
    downscaled: boolean,
  ) {
    this.original = original;
    this.working = working;
    this.width = working.width;
    this.height = working.height;
    this.downscaled = downscaled;
    this.pushHistory();
  }

  static fromElement(el: CanvasImageSource & { width: number; height: number }): CutoutSession {
    const srcW = 'naturalWidth' in el && typeof el.naturalWidth === 'number' && el.naturalWidth
      ? el.naturalWidth
      : el.width;
    const srcH = 'naturalHeight' in el && typeof el.naturalHeight === 'number' && el.naturalHeight
      ? el.naturalHeight
      : el.height;
    const edge = Math.max(srcW, srcH);
    const scale = edge > MAX_WORKING_EDGE ? MAX_WORKING_EDGE / edge : 1;
    const width = Math.max(1, Math.round(srcW * scale));
    const height = Math.max(1, Math.round(srcH * scale));
    const original = document.createElement('canvas');
    original.width = width;
    original.height = height;
    original.getContext('2d')?.drawImage(el, 0, 0, width, height);
    const working = copyCanvas(original);
    return new CutoutSession(original, working, scale < 1);
  }

  get canUndo(): boolean {
    return this.history.length > 1;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  pushHistory(): void {
    this.history.push(copyCanvas(this.working));
    if (this.history.length > MAX_HISTORY) this.history.shift();
    this.redoStack = [];
  }

  undo(): void {
    if (!this.canUndo) return;
    const current = this.history.pop();
    if (current) this.redoStack.push(current);
    const prev = this.history[this.history.length - 1];
    if (!prev) return;
    const ctx = this.working.getContext('2d');
    ctx?.clearRect(0, 0, this.width, this.height);
    ctx?.drawImage(prev, 0, 0);
  }

  redo(): void {
    const next = this.redoStack.pop();
    if (!next) return;
    this.history.push(copyCanvas(next));
    const ctx = this.working.getContext('2d');
    ctx?.clearRect(0, 0, this.width, this.height);
    ctx?.drawImage(next, 0, 0);
  }

  stroke(
    points: Array<{ x: number; y: number }>,
    mode: CutoutBrushMode,
    settings: BrushSettings,
  ): void {
    if (points.length === 0) return;
    const ctx = this.working.getContext('2d');
    if (!ctx) return;
    const brush = makeBrush(settings.size, settings.hardness);
    const r = brush.width / 2;
    const step = Math.max(1, settings.size * 0.28);

    const stamp = (x: number, y: number) => {
      if (mode === 'erase') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.drawImage(brush, x - r, y - r);
        return;
      }
      const stampCanvas = document.createElement('canvas');
      stampCanvas.width = this.width;
      stampCanvas.height = this.height;
      const sctx = stampCanvas.getContext('2d');
      if (!sctx) return;
      sctx.drawImage(this.original, 0, 0);
      sctx.globalCompositeOperation = 'destination-in';
      sctx.drawImage(brush, x - r, y - r);
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(stampCanvas, 0, 0);
    };

    if (points.length === 1) {
      stamp(points[0].x, points[0].y);
      ctx.globalCompositeOperation = 'source-over';
      return;
    }

    for (let i = 1; i < points.length; i += 1) {
      const a = points[i - 1];
      const b = points[i];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const n = Math.max(1, Math.ceil(dist / step));
      for (let k = 0; k <= n; k += 1) {
        const t = k / n;
        stamp(a.x + dx * t, a.y + dy * t);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  applyFeather(radius: number): void {
    this.pushHistory();
    blurAlpha(this.working, radius);
  }

  async toPngBlob(): Promise<Blob> {
    const blob = await new Promise<Blob | null>((resolve) => {
      this.working.toBlob((result) => resolve(result), 'image/png');
    });
    if (!blob) throw new Error('导出透明 PNG 失败');
    return blob;
  }
}
