import {
  Canvas,
  Circle,
  FabricImage,
  FabricObject,
  FabricText,
  Gradient,
  Group,
  Line,
  Path,
  PencilBrush,
  Polygon,
  Rect,
  Shadow,
  Textbox,
  Triangle,
  type FabricObject as FabricObjectType,
} from 'fabric';
import JSZip from 'jszip';
import type {
  ExportFormat,
  LayerInfo,
  LayerType,
  ShapeKind,
  StickerKind,
  ToolId,
} from '../types/editor';
import { EXTRA_PROPS } from '../types/editor';
import { CutoutSession } from './cutout';
import { DEFAULT_FONT } from './fonts';
import { HistoryManager } from './history';
import { createId, defaultExportName } from './ids';
import { blobFromCanvas, loadAndMaybeCompress } from './imageLoader';
import {
  deleteProjectRecord,
  listProjectRecords,
  loadProjectRecord,
  saveProjectRecord,
} from './projectDb';
import { resetBackgroundState, setStatus, useEditorStore } from './store';
import type { SelectedProps } from './store';
import { CANVAS_PRESETS, findPreset, POSTER_TEMPLATES, TEXT_PRESETS } from './templates';

FabricObject.customProperties = [...EXTRA_PROPS];

export interface AppObject extends FabricObjectType {
  id?: string;
  name?: string;
  layerType?: LayerType;
  locked?: boolean;
  assetId?: string;
  isPlaceholder?: boolean;
  isBackground?: boolean;
  cornerRadius?: number;
}

let engine: EditorEngine | null = (globalThis as { __ecomEditor?: EditorEngine }).__ecomEditor ?? null;

export function getEngine(): EditorEngine {
  if (!engine) {
    engine = new EditorEngine();
    (globalThis as { __ecomEditor?: EditorEngine }).__ecomEditor = engine;
  }
  return engine;
}

function isGuide(obj: FabricObjectType): boolean {
  return Boolean((obj as AppObject).name?.startsWith('__'));
}

function visualBox(obj: FabricObjectType): { left: number; top: number; width: number; height: number } {
  const width = obj.getScaledWidth();
  const height = obj.getScaledHeight();
  return {
    left: (obj.left ?? 0) - width / 2,
    top: (obj.top ?? 0) - height / 2,
    width,
    height,
  };
}

function starPoints(spikes: number, outer: number, inner: number): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = [];
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  for (let i = 0; i < spikes; i += 1) {
    pts.push({ x: Math.cos(rot) * outer, y: Math.sin(rot) * outer });
    rot += step;
    pts.push({ x: Math.cos(rot) * inner, y: Math.sin(rot) * inner });
    rot += step;
  }
  return pts;
}

export class EditorEngine {
  canvas: Canvas | null = null;
  history = new HistoryManager();
  private objectUrls = new Set<string>();
  private cropRect: Rect | null = null;
  private cropTarget: FabricImage | null = null;
  private fileInput: HTMLInputElement | null = null;
  private bgInput: HTMLInputElement | null = null;
  private counts: Record<LayerType, number> = {
    image: 0,
    text: 0,
    shape: 0,
    sticker: 0,
    brush: 0,
  };
  private container: HTMLElement | null = null;

  attach(canvas: Canvas, container: HTMLElement): void {
    if (this.canvas && this.canvas !== canvas) {
      try {
        this.canvas.dispose();
      } catch {
        /* already disposed by React StrictMode */
      }
    }
    this.canvas = canvas;
    this.container = container;
    this.ensureFileInputs();
    canvas.preserveObjectStacking = true;
    canvas.selectionColor = 'rgba(245, 185, 74, 0.12)';
    canvas.selectionBorderColor = '#f5b94a';
    canvas.selectionLineWidth = 1;

    canvas.on('selection:created', () => this.syncUi());
    canvas.on('selection:updated', () => this.syncUi());
    canvas.on('selection:cleared', () => this.syncUi());
    canvas.on('object:modified', () => {
      this.capture();
      this.syncUi();
    });
    canvas.on('object:added', (evt) => {
      const target = evt.target as AppObject | undefined;
      if (target && !target.id && !isGuide(target)) {
        this.styleObject(target);
        if (target instanceof Path && !(target as AppObject).layerType) {
          this.tag(target, 'brush', `画笔 ${++this.counts.brush}`);
        }
      }
      this.syncUi();
    });
    canvas.on('path:created', () => {
      this.capture();
      this.syncUi();
    });
    canvas.on('mouse:down', (opt) => this.onMouseDown(opt));

    this.history.reset();
    this.capture();
    this.syncUi();
    this.fitToScreen();
  }

  dispose(): void {
    this.canvas?.dispose();
    this.canvas = null;
    this.cropRect = null;
    this.cropTarget = null;
    this.fileInput?.remove();
    this.bgInput?.remove();
    this.fileInput = null;
    this.bgInput = null;
    for (const url of this.objectUrls) URL.revokeObjectURL(url);
    this.objectUrls.clear();
  }

  private ensureFileInputs(): void {
    if (this.fileInput && this.bgInput) return;
    this.fileInput = document.createElement('input');
    this.fileInput.type = 'file';
    this.fileInput.accept = 'image/jpeg,image/png,image/webp';
    this.fileInput.multiple = true;
    this.fileInput.hidden = true;
    this.fileInput.addEventListener('change', () => {
      const files = this.fileInput?.files;
      if (files && files.length) void this.addImageFiles(files);
      if (this.fileInput) this.fileInput.value = '';
    });
    document.body.appendChild(this.fileInput);

    this.bgInput = document.createElement('input');
    this.bgInput.type = 'file';
    this.bgInput.accept = 'image/jpeg,image/png,image/webp';
    this.bgInput.hidden = true;
    this.bgInput.addEventListener('change', () => {
      const file = this.bgInput?.files?.[0];
      if (file) void this.setBackgroundImage(file);
      if (this.bgInput) this.bgInput.value = '';
    });
    document.body.appendChild(this.bgInput);
  }

  private trackUrl(url: string): void {
    this.objectUrls.add(url);
  }

  private nextName(type: LayerType, label: string): string {
    this.counts[type] += 1;
    return `${label} ${this.counts[type]}`;
  }

  styleObject(obj: FabricObjectType): void {
    obj.set({
      cornerStyle: 'circle',
      cornerColor: '#f5b94a',
      cornerStrokeColor: '#111827',
      borderColor: '#f5b94a',
      cornerSize: 10,
      transparentCorners: false,
      borderScaleFactor: 1.5,
      padding: 3,
    });
  }

  tag(obj: FabricObjectType, type: LayerType, name: string): AppObject {
    const app = obj as AppObject;
    this.styleObject(obj);
    app.set({
      id: app.id ?? createId(type),
      name,
      layerType: type,
      locked: app.locked ?? false,
    });
    return app;
  }

  private onMouseDown(opt: { target?: FabricObjectType | undefined }): void {
    const tool = useEditorStore.getState().tool;
    if (tool === 'text' && !opt.target) {
      this.addText('双击编辑文字');
      useEditorStore.setState({ tool: 'select' });
      this.applySelectMode();
    }
  }

  capture(): void {
    if (!this.canvas) return;
    this.history.capture(this.canvas);
    useEditorStore.setState({
      canUndo: this.history.canUndo,
      canRedo: this.history.canRedo,
    });
  }

  syncUi(): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const layers: LayerInfo[] = canvas
      .getObjects()
      .filter((obj) => !isGuide(obj))
      .map((obj) => {
        const app = obj as AppObject;
        let thumbnail = '';
        try {
          thumbnail = obj.toDataURL({
            format: 'png',
            multiplier: Math.min(0.25, 48 / Math.max(obj.getScaledWidth(), 1)),
          });
        } catch {
          thumbnail = '';
        }
        return {
          id: app.id ?? '',
          name: app.name ?? '图层',
          type: app.layerType ?? 'shape',
          visible: obj.visible !== false,
          locked: Boolean(app.locked),
          thumbnail,
        };
      })
      .reverse();

    const active = canvas.getActiveObject() as AppObject | undefined;
    let selected: SelectedProps | null = null;
    if (active && !isGuide(active)) {
      const box = visualBox(active);
      const shadow = active.shadow as Shadow | null | undefined;
      selected = {
        id: active.id ?? '',
        type: active.type === 'activeselection' ? 'group' : (active.layerType ?? 'shape'),
        name: active.name ?? '图层',
        left: Math.round(box.left),
        top: Math.round(box.top),
        width: Math.round(box.width),
        height: Math.round(box.height),
        angle: Math.round(active.angle ?? 0),
        opacity: Math.round((active.opacity ?? 1) * 100),
        locked: Boolean(active.locked),
        visible: active.visible !== false,
        flipX: Boolean(active.flipX),
        flipY: Boolean(active.flipY),
        cornerRadius: active.cornerRadius ?? 0,
      };
      if (active instanceof Textbox || active instanceof FabricText) {
        selected.text = active.text;
        selected.fontFamily = active.fontFamily;
        selected.fontSize = active.fontSize;
        selected.fill = String(active.fill ?? '#111827');
        selected.fontWeight = String(active.fontWeight ?? 'normal');
        selected.fontStyle = String(active.fontStyle ?? 'normal');
        selected.underline = Boolean(active.underline);
        selected.textAlign = active.textAlign ?? 'left';
        selected.charSpacing = active.charSpacing ?? 0;
        selected.lineHeight = active.lineHeight ?? 1.16;
        selected.stroke = String(active.stroke ?? '#000000');
        selected.strokeWidth = active.strokeWidth ?? 0;
        selected.shadowColor = shadow?.color ?? '#000000';
        selected.shadowBlur = shadow?.blur ?? 0;
        selected.shadowOffsetX = shadow?.offsetX ?? 0;
        selected.shadowOffsetY = shadow?.offsetY ?? 0;
      }
    }

    const bg = canvas.backgroundColor;
    const hasImage = Boolean(canvas.backgroundImage);
    const kind = useEditorStore.getState().background.kind;
    useEditorStore.setState({
      layers,
      selected,
      canvasWidth: canvas.getWidth(),
      canvasHeight: canvas.getHeight(),
      canUndo: this.history.canUndo,
      canRedo: this.history.canRedo,
      background: {
        ...useEditorStore.getState().background,
        hasImage,
        color: typeof bg === 'string' && bg ? bg : useEditorStore.getState().background.color,
        kind: hasImage ? 'image' : kind === 'image' && !hasImage ? 'color' : kind,
      },
    });
  }

  setTool(tool: ToolId): void {
    if (tool === 'shape' || tool === 'sticker') {
      useEditorStore.setState({
        tool,
        shapeMenuOpen: tool === 'shape',
        stickerMenuOpen: tool === 'sticker',
      });
    }
    
    const canvas = this.canvas;
    if (!canvas) return;
    canvas.isDrawingMode = false;
    canvas.selection = tool === 'select';
    canvas.defaultCursor = tool === 'move' ? 'move' : 'default';
    canvas.hoverCursor = tool === 'move' ? 'move' : 'move';

    if (tool === 'brush') {
      canvas.isDrawingMode = true;
      const brush = new PencilBrush(canvas);
      const { brushColor, brushWidth } = useEditorStore.getState();
      brush.color = brushColor;
      brush.width = brushWidth;
      canvas.freeDrawingBrush = brush;
      useEditorStore.setState({ tool, shapeMenuOpen: false, stickerMenuOpen: false });
      return;
    }

    if (tool === 'image') {
      this.fileInput?.click();
      useEditorStore.setState({ tool: 'select', shapeMenuOpen: false, stickerMenuOpen: false });
      this.applySelectMode();
      return;
    }

    if (tool === 'text') {
      this.addText('双击编辑文字');
      useEditorStore.setState({ tool: 'select', shapeMenuOpen: false, stickerMenuOpen: false });
      this.applySelectMode();
      return;
    }

    if (tool === 'eraser' || tool === 'cutout') {
      if (!this.getSelectedImage()) {
        setStatus('error', '请先选择一张图片，再使用抠图或橡皮擦');
        useEditorStore.setState({ tool: 'select' });
        this.applySelectMode();
        return;
      }
      useEditorStore.setState({
        cutoutOpen: true,
        cutoutMode: 'erase',
        tool: 'select',
        shapeMenuOpen: false,
        stickerMenuOpen: false,
      });
      this.applySelectMode();
      return;
    }

    if (tool === 'crop') {
      this.enterCrop();
      useEditorStore.setState({ tool: 'select', shapeMenuOpen: false, stickerMenuOpen: false });
      this.applySelectMode();
      return;
    }

    useEditorStore.setState({
      tool,
      shapeMenuOpen: tool === 'shape',
      stickerMenuOpen: tool === 'sticker',
    });
    this.applySelectMode();
  }

  private applySelectMode(): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const tool = useEditorStore.getState().tool;
    canvas.selection = tool === 'select';
    canvas.isDrawingMode = tool === 'brush';
  }

  updateBrush(): void {
    const canvas = this.canvas;
    if (!canvas?.freeDrawingBrush) return;
    const { brushColor, brushWidth } = useEditorStore.getState();
    canvas.freeDrawingBrush.color = brushColor;
    canvas.freeDrawingBrush.width = brushWidth;
  }

  async addImageFiles(files: FileList | File[]): Promise<void> {
    const list = Array.from(files);
    setStatus('loading', `正在导入 ${list.length} 张图片…`);
    try {
      for (const file of list) {
        const loaded = await loadAndMaybeCompress(file);
        this.trackUrl(loaded.objectUrl);
        await this.addImageUrl(loaded.objectUrl, file.name.replace(/\.[^.]+$/, '') || this.nextName('image', '图片'));
        if (loaded.warning) setStatus('success', loaded.warning);
      }
      this.capture();
      if (list.length === 1 && !useEditorStore.getState().status.message.includes('压缩')) {
        setStatus('success', '图片已添加到画布');
      } else if (list.length > 1) {
        setStatus('success', `已添加 ${list.length} 张图片`);
      }
    } catch (error) {
      setStatus('error', error instanceof Error ? error.message : '图片导入失败');
    }
  }

  async addImageUrl(url: string, name: string): Promise<FabricImage | null> {
    const canvas = this.canvas;
    if (!canvas) return null;
    const img = await FabricImage.fromURL(url, { crossOrigin: 'anonymous' });
    const placeholder = canvas.getObjects().find((obj) => (obj as AppObject).isPlaceholder);
    const maxW = canvas.getWidth() * 0.82;
    const maxH = canvas.getHeight() * 0.82;
    const scale = Math.min(maxW / Math.max(img.width || 1, 1), maxH / Math.max(img.height || 1, 1), 1);
    img.scale(scale);
    if (placeholder) {
      img.set({
        left: placeholder.left,
        top: placeholder.top,
        scaleX: (placeholder.getScaledWidth() / Math.max(img.width || 1, 1)),
        scaleY: (placeholder.getScaledHeight() / Math.max(img.height || 1, 1)),
      });
      canvas.remove(placeholder);
    } else {
      img.set({ left: canvas.getWidth() / 2, top: canvas.getHeight() / 2 });
    }
    this.tag(img, 'image', name);
    canvas.add(img);
    canvas.setActiveObject(img);
    canvas.requestRenderAll();
    return img;
  }

  addText(content = '双击编辑文字', preset?: (typeof TEXT_PRESETS)[number]): Textbox {
    const canvas = this.requireCanvas();
    const text = new Textbox(preset?.text ?? content, {
      left: canvas.getWidth() / 2,
      top: canvas.getHeight() / 2,
      fontSize: preset?.fontSize ?? 40,
      fill: preset?.fill ?? '#111827',
      fontFamily: DEFAULT_FONT,
      fontWeight: 'bold',
      textAlign: 'center',
      width: Math.min(520, canvas.getWidth() * 0.8),
      splitByGrapheme: true,
      stroke: preset?.stroke || undefined,
      strokeWidth: preset?.stroke ? 4 : 0,
      paintFirst: 'stroke',
      backgroundColor: preset?.bg || undefined,
    });
    this.tag(text, 'text', preset?.name ?? this.nextName('text', '文字'));
    canvas.add(text);
    canvas.setActiveObject(text);
    text.enterEditing();
    text.selectAll();
    canvas.requestRenderAll();
    this.capture();
    this.syncUi();
    return text;
  }

  addTextPreset(id: string): void {
    const preset = TEXT_PRESETS.find((item) => item.id === id);
    if (!preset) return;
    this.addText(preset.text, preset);
  }

  addShape(kind: ShapeKind): void {
    const canvas = this.requireCanvas();
    const cx = canvas.getWidth() / 2;
    const cy = canvas.getHeight() / 2;
    let shape: FabricObjectType;
    if (kind === 'rect') {
      shape = new Rect({ left: cx, top: cy, width: 240, height: 160, fill: '#f59e0b' });
    } else if (kind === 'roundRect') {
      shape = new Rect({ left: cx, top: cy, width: 240, height: 160, rx: 24, ry: 24, fill: '#fb7185' });
    } else if (kind === 'circle') {
      shape = new Circle({ left: cx, top: cy, radius: 90, fill: '#38bdf8' });
    } else if (kind === 'triangle') {
      shape = new Triangle({ left: cx, top: cy, width: 180, height: 160, fill: '#34d399' });
    } else if (kind === 'line') {
      shape = new Line([-120, 0, 120, 0], {
        left: cx,
        top: cy,
        stroke: '#f5b94a',
        strokeWidth: 8,
      });
    } else if (kind === 'arrow') {
      const body = new Line([-100, 0, 80, 0], { stroke: '#f97316', strokeWidth: 10, originX: 'center', originY: 'center' });
      const head = new Triangle({ width: 28, height: 28, fill: '#f97316', left: 96, top: 0, angle: 90, originX: 'center', originY: 'center' });
      shape = new Group([body, head], { left: cx, top: cy });
    } else {
      shape = new Polygon(starPoints(5, 80, 38), { left: cx, top: cy, fill: '#fbbf24' });
    }
    const labels: Record<ShapeKind, string> = {
      rect: '矩形',
      roundRect: '圆角矩形',
      circle: '圆形',
      triangle: '三角形',
      line: '直线',
      star: '星形',
      arrow: '箭头',
    };
    this.tag(shape, 'shape', this.nextName('shape', labels[kind]));
    canvas.add(shape);
    canvas.setActiveObject(shape);
    canvas.requestRenderAll();
    useEditorStore.setState({ tool: 'select', shapeMenuOpen: false });
    this.applySelectMode();
    this.capture();
    this.syncUi();
  }

  addSticker(kind: StickerKind): void {
    const canvas = this.requireCanvas();
    const map: Record<StickerKind, { text: string; fill: string; bg: string }> = {
      sale: { text: '今日特价', fill: '#fff', bg: '#e11d48' },
      limited: { text: '限时优惠', fill: '#fff', bg: '#ea580c' },
      bogo: { text: '买一送一', fill: '#fff', bg: '#2563eb' },
      new: { text: '新品上市', fill: '#fff', bg: '#0f766e' },
      hot: { text: '爆款推荐', fill: '#111827', bg: '#f5b94a' },
      freeShip: { text: '包邮', fill: '#fff', bg: '#16a34a' },
      gift: { text: '买一送一', fill: '#fff', bg: '#db2777' },
      pack: { text: '独立包装', fill: '#14532d', bg: '#bbf7d0' },
      portable: { text: '方便携带', fill: '#1e3a8a', bg: '#dbeafe' },
    };
    const item = map[kind];
    const bg = new Rect({
      width: 168,
      height: 52,
      rx: 12,
      ry: 12,
      fill: item.bg,
      originX: 'center',
      originY: 'center',
    });
    const label = new FabricText(item.text, {
      fontSize: 22,
      fill: item.fill,
      fontFamily: DEFAULT_FONT,
      fontWeight: 'bold',
      originX: 'center',
      originY: 'center',
    });
    const group = new Group([bg, label], {
      left: canvas.getWidth() / 2,
      top: 90,
    });
    this.tag(group, 'sticker', item.text);
    canvas.add(group);
    canvas.setActiveObject(group);
    canvas.requestRenderAll();
    useEditorStore.setState({ tool: 'select', stickerMenuOpen: false });
    this.applySelectMode();
    this.capture();
    this.syncUi();
  }

  addPlaceholder(width?: number, height?: number, name = '商品图占位'): Group {
    const canvas = this.requireCanvas();
    const w = width ?? Math.min(520, canvas.getWidth() * 0.62);
    const h = height ?? Math.min(520, canvas.getHeight() * 0.62);
    const rect = new Rect({
      width: w,
      height: h,
      fill: '#f3f4f6',
      stroke: '#cbd5e1',
      strokeDashArray: [10, 6],
      strokeWidth: 2,
      rx: 12,
      ry: 12,
      originX: 'center',
      originY: 'center',
    });
    const text = new FabricText('点击左侧「图片」上传商品', {
      fontSize: 22,
      fill: '#94a3b8',
      fontFamily: DEFAULT_FONT,
      originX: 'center',
      originY: 'center',
    });
    const group = new Group([rect, text], {
      left: canvas.getWidth() / 2,
      top: canvas.getHeight() / 2,
    });
    const tagged = this.tag(group, 'image', name);
    tagged.isPlaceholder = true;
    canvas.add(group);
    return group;
  }

  async applyPosterTemplate(id: string): Promise<void> {
    const tpl = POSTER_TEMPLATES.find((item) => item.id === id);
    if (!tpl) return;
    const preset = findPreset(tpl.presetId);
    if (!preset) return;
    this.newCanvas(preset.width, preset.height, { skipStatus: true });
    const canvas = this.requireCanvas();

    if (id === 'white-main') {
      this.setBackgroundColor('#ffffff');
      this.addPlaceholder();
    } else if (id === 'selling-point') {
      this.setBackgroundColor('#fff7ed');
      const header = new Rect({
        left: canvas.getWidth() / 2,
        top: 90,
        width: canvas.getWidth(),
        height: 180,
        fill: '#ea580c',
      });
      this.tag(header, 'shape', '标题底');
      canvas.add(header);
      this.addText('核心卖点海报', TEXT_PRESETS[1]);
      canvas.getActiveObject()?.set({ top: 90, fontSize: 56, fill: '#fff', stroke: undefined, backgroundColor: undefined });
      const ph = this.addPlaceholder(canvas.getWidth() * 0.7, canvas.getHeight() * 0.42);
      ph.set({ top: canvas.getHeight() * 0.52 });
      this.addText('卖点一 · 品质精选', TEXT_PRESETS[8]);
      canvas.getActiveObject()?.set({ top: canvas.getHeight() - 140, fontSize: 28, fontWeight: 'normal' });
    } else if (id === 'promo-price') {
      this.setBackgroundColor('#fff1f2');
      this.addPlaceholder(420, 420);
      canvas.getActiveObject()?.set({ top: canvas.getHeight() * 0.42 });
      this.addSticker('sale');
      this.addText('¥99.00', TEXT_PRESETS[9]);
      canvas.getActiveObject()?.set({ top: canvas.getHeight() - 130, fontSize: 72 });
    } else if (id === 'center-show') {
      this.setGradientBackground('#ffedd5', '#fdba74', 'vertical');
      this.addPlaceholder();
    } else if (id === 'with-copy') {
      this.setBackgroundColor('#ffffff');
      const ph = this.addPlaceholder(canvas.getWidth() * 0.86, canvas.getHeight() * 0.48);
      ph.set({ top: canvas.getHeight() * 0.32 });
      this.addText('商品标题写在这里', TEXT_PRESETS[7]);
      canvas.getActiveObject()?.set({ top: canvas.getHeight() * 0.64, fontSize: 40 });
      this.addText('核心卖点 · 独立包装 · 方便携带', TEXT_PRESETS[8]);
      canvas.getActiveObject()?.set({ top: canvas.getHeight() * 0.74, fontSize: 26, fontWeight: 'normal' });
      this.addText('¥129.00', TEXT_PRESETS[9]);
      canvas.getActiveObject()?.set({ top: canvas.getHeight() * 0.86 });
    } else if (id === 'with-badge') {
      this.setBackgroundColor('#ffffff');
      this.addPlaceholder();
      this.addSticker('hot');
      canvas.getActiveObject()?.set({ left: canvas.getWidth() - 140, top: 80 });
      this.addSticker('sale');
      canvas.getActiveObject()?.set({ left: 140, top: 80 });
    }

    canvas.discardActiveObject();
    canvas.requestRenderAll();
    this.capture();
    this.syncUi();
    setStatus('success', `已套用模板：${tpl.name}，文字和图片都可以单独修改`);
    useEditorStore.setState({ dialog: 'none' });
  }

  newCanvas(width: number, height: number, options?: { skipStatus?: boolean }): void {
    const canvas = this.requireCanvas();
    this.cancelCrop(true);
    this.history.lock();
    canvas.clear();
    canvas.setDimensions({ width, height });
    canvas.backgroundColor = '#ffffff';
    canvas.backgroundImage = undefined;
    this.history.unlock();
    this.history.reset();
    this.capture();
    useEditorStore.setState({
      canvasWidth: width,
      canvasHeight: height,
      background: resetBackgroundState({ kind: 'color', color: '#ffffff' }),
      productName: useEditorStore.getState().productName,
      projectId: null,
    });
    canvas.requestRenderAll();
    this.syncUi();
    this.fitToScreen();
    if (!options?.skipStatus) setStatus('success', `已新建画布 ${width}×${height}`);
    useEditorStore.setState({ dialog: 'none' });
  }

  setCanvasSize(width: number, height: number): void {
    const canvas = this.requireCanvas();
    canvas.setDimensions({ width, height });
    this.fitToScreen();
    this.capture();
    this.syncUi();
  }

  setBackgroundColor(color: string): void {
    const canvas = this.requireCanvas();
    canvas.backgroundImage = undefined;
    canvas.backgroundColor = color;
    canvas.requestRenderAll();
    useEditorStore.setState({
      background: resetBackgroundState({ kind: 'color', color, hasImage: false }),
    });
    this.capture();
    this.syncUi();
  }

  setTransparentBackground(): void {
    const canvas = this.requireCanvas();
    canvas.backgroundImage = undefined;
    canvas.backgroundColor = '';
    canvas.requestRenderAll();
    useEditorStore.setState({
      background: resetBackgroundState({ kind: 'transparent', color: '#ffffff', hasImage: false }),
    });
    this.capture();
    this.syncUi();
    setStatus('success', '已设为透明背景，导出 PNG 可保留透明');
  }

  setGradientBackground(
    from?: string,
    to?: string,
    direction?: 'vertical' | 'horizontal' | 'diagonal',
  ): void {
    const canvas = this.requireCanvas();
    const state = useEditorStore.getState().background;
    const start = from ?? state.gradientFrom;
    const end = to ?? state.gradientTo;
    const dir = direction ?? state.gradientDirection;
    const w = canvas.getWidth();
    const h = canvas.getHeight();
    const coords =
      dir === 'horizontal'
        ? { x1: 0, y1: 0, x2: w, y2: 0 }
        : dir === 'diagonal'
          ? { x1: 0, y1: 0, x2: w, y2: h }
          : { x1: 0, y1: 0, x2: 0, y2: h };
    canvas.backgroundImage = undefined;
    canvas.backgroundColor = new Gradient({
      type: 'linear',
      gradientUnits: 'pixels',
      coords,
      colorStops: [
        { offset: 0, color: start },
        { offset: 1, color: end },
      ],
    });
    canvas.requestRenderAll();
    useEditorStore.setState({
      background: {
        ...state,
        kind: 'gradient',
        gradientFrom: start,
        gradientTo: end,
        gradientDirection: dir,
        hasImage: false,
      },
    });
    this.capture();
    this.syncUi();
  }

  pickBackgroundImage(): void {
    this.bgInput?.click();
  }

  async setBackgroundImage(file: File): Promise<void> {
    const canvas = this.requireCanvas();
    try {
      setStatus('loading', '正在设置背景图…');
      const loaded = await loadAndMaybeCompress(file);
      this.trackUrl(loaded.objectUrl);
      const img = await FabricImage.fromURL(loaded.objectUrl, { crossOrigin: 'anonymous' });
      const scale = Math.max(
        canvas.getWidth() / Math.max(img.width || 1, 1),
        canvas.getHeight() / Math.max(img.height || 1, 1),
      );
      img.set({
        originX: 'left',
        originY: 'top',
        left: 0,
        top: 0,
        scaleX: scale,
        scaleY: scale,
        selectable: false,
        evented: false,
        lockMovementX: true,
        lockMovementY: true,
        isBackground: true,
        name: '背景图',
      });
      canvas.backgroundImage = img;
      canvas.requestRenderAll();
      useEditorStore.setState({
        background: {
          ...useEditorStore.getState().background,
          kind: 'image',
          hasImage: true,
          imageLocked: true,
        },
      });
      this.capture();
      this.syncUi();
      setStatus('success', '背景图已锁定，不会被误移动');
    } catch (error) {
      setStatus('error', error instanceof Error ? error.message : '背景图设置失败');
    }
  }

  removeBackground(): void {
    const canvas = this.requireCanvas();
    canvas.backgroundImage = undefined;
    canvas.backgroundColor = '#ffffff';
    canvas.requestRenderAll();
    useEditorStore.setState({
      background: resetBackgroundState({ kind: 'color', color: '#ffffff' }),
    });
    this.capture();
    this.syncUi();
    setStatus('success', '已删除背景，恢复为白色');
  }

  getSelectedImage(): FabricImage | null {
    const obj = this.canvas?.getActiveObject();
    if (obj instanceof FabricImage) return obj;
    return null;
  }

  getCutoutSource(): HTMLImageElement | HTMLCanvasElement | null {
    const img = this.getSelectedImage();
    if (!img) return null;
    const el = img.getElement();
    if (el instanceof HTMLImageElement || el instanceof HTMLCanvasElement) return el;
    return null;
  }

  async applyCutoutBlob(blob: Blob): Promise<void> {
    const img = this.getSelectedImage();
    if (!img) return;
    const url = URL.createObjectURL(blob);
    this.trackUrl(url);
    const prevW = img.getScaledWidth();
    const prevH = img.getScaledHeight();
    await img.setSrc(url, { crossOrigin: 'anonymous' });
    const el = img.getElement() as HTMLImageElement;
    const nw = el.naturalWidth || img.width || 1;
    const nh = el.naturalHeight || img.height || 1;
    img.set({
      scaleX: prevW / nw,
      scaleY: prevH / nh,
    });
    img.setCoords();
    this.canvas?.requestRenderAll();
    this.capture();
    this.syncUi();
    setStatus('success', '抠图已应用到图层');
  }

  enterCrop(): void {
    const canvas = this.requireCanvas();
    const img = this.getSelectedImage();
    if (!img) {
      setStatus('error', '请先选择一张图片再裁剪');
      return;
    }
    this.cancelCrop(true);
    const box = visualBox(img);
    const rect = new Rect({
      left: img.left,
      top: img.top,
      width: box.width * 0.86,
      height: box.height * 0.86,
      fill: 'rgba(245, 185, 74, 0.12)',
      stroke: '#f5b94a',
      strokeWidth: 2,
      strokeDashArray: [8, 4],
      name: '__cropRect',
      excludeFromExport: true,
      selectable: true,
    });
    rect.setControlVisible('mtr', false);
    canvas.add(rect);
    canvas.setActiveObject(rect);
    this.cropRect = rect;
    this.cropTarget = img;
    useEditorStore.setState({ cropOpen: true });
    canvas.requestRenderAll();
    setStatus('idle', '拖动裁剪框后点击「确认裁剪」');
  }

  cancelCrop(silent = false): void {
    const canvas = this.canvas;
    if (canvas && this.cropRect) canvas.remove(this.cropRect);
    this.cropRect = null;
    this.cropTarget = null;
    useEditorStore.setState({ cropOpen: false });
    canvas?.requestRenderAll();
    if (!silent) setStatus('idle', '已取消裁剪');
  }

  async confirmCrop(): Promise<void> {
    const canvas = this.requireCanvas();
    const img = this.cropTarget;
    const crop = this.cropRect;
    if (!img || !crop) return;
    try {
      setStatus('loading', '正在裁剪…');
      const source = img.toCanvasElement({ enableRetinaScaling: false });
      const ib = img.getBoundingRect();
      const cb = crop.getBoundingRect();
      const sx = Math.max(0, ((cb.left - ib.left) / Math.max(ib.width, 1)) * source.width);
      const sy = Math.max(0, ((cb.top - ib.top) / Math.max(ib.height, 1)) * source.height);
      const sw = Math.max(1, Math.min(source.width - sx, (cb.width / Math.max(ib.width, 1)) * source.width));
      const sh = Math.max(1, Math.min(source.height - sy, (cb.height / Math.max(ib.height, 1)) * source.height));
      const out = document.createElement('canvas');
      out.width = Math.max(1, Math.round(sw));
      out.height = Math.max(1, Math.round(sh));
      out.getContext('2d')?.drawImage(source, sx, sy, sw, sh, 0, 0, out.width, out.height);
      const blob = await blobFromCanvas(out, 'image/png');
      const url = URL.createObjectURL(blob);
      this.trackUrl(url);
      await img.setSrc(url, { crossOrigin: 'anonymous' });
      img.set({
        angle: 0,
        flipX: false,
        flipY: false,
        scaleX: cb.width / Math.max(img.width || 1, 1),
        scaleY: cb.height / Math.max(img.height || 1, 1),
        left: cb.left + cb.width / 2,
        top: cb.top + cb.height / 2,
      });
      this.cancelCrop(true);
      canvas.setActiveObject(img);
      canvas.requestRenderAll();
      this.capture();
      this.syncUi();
      setStatus('success', '裁剪完成');
    } catch (error) {
      setStatus('error', error instanceof Error ? error.message : '裁剪失败');
    }
  }

  deleteSelected(): void {
    const canvas = this.requireCanvas();
    const active = canvas.getActiveObject();
    if (!active || isGuide(active)) return;
    if ('isEditing' in active && (active as Textbox).isEditing) return;
    if (active.type === 'activeselection' && 'forEachObject' in active) {
      const group = active as unknown as { getObjects: () => FabricObjectType[] };
      for (const obj of group.getObjects()) canvas.remove(obj);
    }
    canvas.remove(active);
    canvas.discardActiveObject();
    canvas.requestRenderAll();
    this.capture();
    this.syncUi();
  }

  duplicateSelected(): void {
    const canvas = this.requireCanvas();
    const active = canvas.getActiveObject() as AppObject | undefined;
    if (!active || isGuide(active)) return;
    void active.clone().then((cloned: FabricObjectType) => {
      cloned.set({
        left: (cloned.left ?? 0) + 24,
        top: (cloned.top ?? 0) + 24,
      });
      const typed = cloned as AppObject;
      typed.id = createId(typed.layerType ?? 'shape');
      typed.name = `${typed.name ?? '图层'} 副本`;
      this.styleObject(cloned);
      canvas.add(cloned);
      canvas.setActiveObject(cloned);
      canvas.requestRenderAll();
      this.capture();
      this.syncUi();
    });
  }

  setLocked(id: string, locked: boolean): void {
    const obj = this.findById(id);
    if (!obj) return;
    obj.locked = locked;
    obj.set({
      lockMovementX: locked,
      lockMovementY: locked,
      lockScalingX: locked,
      lockScalingY: locked,
      lockRotation: locked,
      hasControls: !locked,
    });
    this.canvas?.requestRenderAll();
    this.capture();
    this.syncUi();
  }

  setVisible(id: string, visible: boolean): void {
    const obj = this.findById(id);
    if (!obj) return;
    obj.visible = visible;
    this.canvas?.requestRenderAll();
    this.capture();
    this.syncUi();
  }

  renameLayer(id: string, name: string): void {
    const obj = this.findById(id);
    if (!obj) return;
    obj.name = name;
    this.syncUi();
    this.capture();
  }

  selectById(id: string): void {
    const canvas = this.requireCanvas();
    const obj = this.findById(id);
    if (!obj) return;
    canvas.setActiveObject(obj);
    canvas.requestRenderAll();
    this.syncUi();
  }

  deleteById(id: string): void {
    const canvas = this.requireCanvas();
    const obj = this.findById(id);
    if (!obj) return;
    canvas.remove(obj);
    canvas.discardActiveObject();
    canvas.requestRenderAll();
    this.capture();
    this.syncUi();
  }

  moveLayer(id: string, direction: 'up' | 'down'): void {
    const canvas = this.requireCanvas();
    const obj = this.findById(id);
    if (!obj) return;
    if (direction === 'up') canvas.bringObjectForward(obj);
    else canvas.sendObjectBackwards(obj);
    canvas.requestRenderAll();
    this.capture();
    this.syncUi();
  }

  nudge(dx: number, dy: number): void {
    const obj = this.canvas?.getActiveObject();
    if (!obj || isGuide(obj) || (obj as AppObject).locked) return;
    if ('isEditing' in obj && (obj as Textbox).isEditing) return;
    obj.set({
      left: (obj.left ?? 0) + dx,
      top: (obj.top ?? 0) + dy,
    });
    obj.setCoords();
    this.canvas?.requestRenderAll();
    this.syncUi();
  }

  updateSelected(patch: Partial<SelectedProps>): void {
    const canvas = this.requireCanvas();
    const obj = canvas.getActiveObject() as AppObject | undefined;
    if (!obj || isGuide(obj)) return;
    if (patch.width != null) {
      obj.scaleX = patch.width / Math.max(obj.width || 1, 1);
    }
    if (patch.height != null) {
      obj.scaleY = patch.height / Math.max(obj.height || 1, 1);
    }
    if (patch.left != null || patch.top != null) {
      const box = visualBox(obj);
      const x = patch.left ?? box.left;
      const y = patch.top ?? box.top;
      obj.set({
        left: x + obj.getScaledWidth() / 2,
        top: y + obj.getScaledHeight() / 2,
      });
    }
    if (patch.angle != null) obj.set({ angle: patch.angle });
    if (patch.opacity != null) obj.set({ opacity: patch.opacity / 100 });
    if (patch.flipX != null) obj.set({ flipX: patch.flipX });
    if (patch.flipY != null) obj.set({ flipY: patch.flipY });
    if (patch.cornerRadius != null && obj instanceof FabricImage) {
      this.applyCornerRadius(obj, patch.cornerRadius);
    }
    if (obj instanceof Textbox || obj instanceof FabricText) {
      if (patch.text != null) obj.set('text', patch.text);
      if (patch.fontFamily != null) obj.set('fontFamily', patch.fontFamily);
      if (patch.fontSize != null) obj.set('fontSize', patch.fontSize);
      if (patch.fill != null) obj.set('fill', patch.fill);
      if (patch.fontWeight != null) obj.set('fontWeight', patch.fontWeight);
      if (patch.fontStyle != null) obj.set('fontStyle', patch.fontStyle);
      if (patch.underline != null) obj.set('underline', patch.underline);
      if (patch.textAlign != null) obj.set('textAlign', patch.textAlign);
      if (patch.charSpacing != null) obj.set('charSpacing', patch.charSpacing);
      if (patch.lineHeight != null) obj.set('lineHeight', patch.lineHeight);
      if (patch.stroke != null) obj.set('stroke', patch.stroke);
      if (patch.strokeWidth != null) obj.set('strokeWidth', patch.strokeWidth);
      const blur = patch.shadowBlur ?? (obj.shadow as Shadow | undefined)?.blur ?? 0;
      const sx = patch.shadowOffsetX ?? (obj.shadow as Shadow | undefined)?.offsetX ?? 0;
      const sy = patch.shadowOffsetY ?? (obj.shadow as Shadow | undefined)?.offsetY ?? 0;
      const sc = patch.shadowColor ?? (obj.shadow as Shadow | undefined)?.color ?? '#000000';
      if (patch.shadowBlur != null || patch.shadowOffsetX != null || patch.shadowOffsetY != null || patch.shadowColor != null) {
        if (blur || sx || sy) {
          obj.set('shadow', new Shadow({ color: sc, blur, offsetX: sx, offsetY: sy }));
        } else {
          obj.set('shadow', null);
        }
      }
    }
    obj.setCoords();
    canvas.requestRenderAll();
    this.capture();
    this.syncUi();
  }

  applyCornerRadius(img: FabricImage, radius: number): void {
    const app = img as AppObject;
    app.cornerRadius = radius;
    if (radius <= 0) {
      img.clipPath = undefined;
      return;
    }
    img.clipPath = new Rect({
      width: img.width,
      height: img.height,
      rx: radius,
      ry: radius,
      originX: 'center',
      originY: 'center',
    });
  }

  findById(id: string): AppObject | undefined {
    return this.canvas?.getObjects().find((obj) => (obj as AppObject).id === id) as AppObject | undefined;
  }

  setZoom(zoom: number): void {
    useEditorStore.setState({ zoom: Math.max(0.1, Math.min(4, zoom)) });
  }

  zoomIn(): void {
    this.setZoom(useEditorStore.getState().zoom * 1.15);
  }

  zoomOut(): void {
    this.setZoom(useEditorStore.getState().zoom / 1.15);
  }

  fitToScreen(): void {
    const el = this.container;
    const canvas = this.canvas;
    if (!el || !canvas) return;
    const pad = 72;
    const zoom = Math.min((el.clientWidth - pad) / canvas.getWidth(), (el.clientHeight - pad) / canvas.getHeight(), 1.5);
    this.setZoom(Number.isFinite(zoom) ? zoom : 1);
  }

  async undo(): Promise<void> {
    const snap = this.history.undo();
    if (snap) await this.restoreSnapshot(snap);
  }

  async redo(): Promise<void> {
    const snap = this.history.redo();
    if (snap) await this.restoreSnapshot(snap);
  }

  private async restoreSnapshot(snap: { json: string; width: number; height: number }): Promise<void> {
    const canvas = this.requireCanvas();
    this.history.lock();
    this.cancelCrop(true);
    canvas.setDimensions({ width: snap.width, height: snap.height });
    await canvas.loadFromJSON(JSON.parse(snap.json) as object);
    canvas.discardActiveObject();
    canvas.requestRenderAll();
    this.history.unlock();
    this.syncUi();
  }

  handleKey(event: KeyboardEvent): void {
    const state = useEditorStore.getState();
    if (state.cutoutOpen || state.dialog !== 'none') return;
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
      return;
    }
    const canvas = this.canvas;
    const editing = canvas?.getActiveObject() instanceof Textbox && (canvas.getActiveObject() as Textbox).isEditing;
    const meta = event.ctrlKey || event.metaKey;
    if (meta && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) void this.redo();
      else void this.undo();
      return;
    }
    if (meta && event.key.toLowerCase() === 'y') {
      event.preventDefault();
      void this.redo();
      return;
    }
    if (meta && event.key.toLowerCase() === 'd') {
      event.preventDefault();
      this.duplicateSelected();
      return;
    }
    if (meta && event.key.toLowerCase() === 's') {
      event.preventDefault();
      void this.saveProject();
      return;
    }
    if (!editing && (event.key === 'Delete' || event.key === 'Backspace')) {
      event.preventDefault();
      this.deleteSelected();
      return;
    }
    if (!editing && event.key.startsWith('Arrow')) {
      event.preventDefault();
      const step = event.shiftKey ? 10 : 1;
      const map: Record<string, [number, number]> = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
      };
      const delta = map[event.key];
      if (delta) this.nudge(delta[0], delta[1]);
    }
  }

  handleKeyUp(event: KeyboardEvent): void {
    if (event.key.startsWith('Arrow')) this.capture();
  }

  async exportImage(options: {
    format: ExportFormat;
    quality: number;
    transparent: boolean;
    fileName: string;
  }): Promise<void> {
    setStatus('loading', '正在导出图片…');
    try {
      const blob = await this.renderBlob(options);
      this.downloadBlob(blob, options.fileName);
      setStatus('success', `已导出 ${options.fileName}`);
    } catch (error) {
      setStatus('error', error instanceof Error ? error.message : '导出失败');
    }
  }

  async batchExport(options: {
    format: ExportFormat;
    quality: number;
    transparent: boolean;
    productName: string;
    presetIds: string[];
  }): Promise<void> {
    const presets = CANVAS_PRESETS.filter((item) => options.presetIds.includes(item.id));
    if (presets.length === 0) {
      setStatus('error', '请至少选择一个导出尺寸');
      return;
    }
    setStatus('loading', `正在批量导出 ${presets.length} 张…`);
    try {
      const source = await this.renderCanvasElement({
        format: options.format,
        quality: options.quality,
        transparent: options.transparent,
      });
      const zip = new JSZip();
      for (const preset of presets) {
        const out = document.createElement('canvas');
        out.width = preset.width;
        out.height = preset.height;
        const ctx = out.getContext('2d');
        if (!ctx) continue;
        if (!(options.format === 'png' && options.transparent)) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, out.width, out.height);
        }
        const scale = Math.min(preset.width / source.width, preset.height / source.height);
        const dw = source.width * scale;
        const dh = source.height * scale;
        ctx.drawImage(source, (preset.width - dw) / 2, (preset.height - dh) / 2, dw, dh);
        const mime = options.format === 'jpg' ? 'image/jpeg' : `image/${options.format}`;
        const blob = await blobFromCanvas(out, mime, options.quality);
        zip.file(defaultExportName(`${options.productName}_${preset.name}`, options.format), blob);
      }
      const packed = await zip.generateAsync({ type: 'blob' });
      this.downloadBlob(packed, `${options.productName}_批量导出.zip`);
      setStatus('success', '批量导出完成');
    } catch (error) {
      setStatus('error', error instanceof Error ? error.message : '批量导出失败');
    }
  }

  private async renderBlob(options: {
    format: ExportFormat;
    quality: number;
    transparent: boolean;
  }): Promise<Blob> {
    const el = await this.renderCanvasElement(options);
    const mime = options.format === 'jpg' ? 'image/jpeg' : `image/${options.format}`;
    return blobFromCanvas(el, mime, options.quality);
  }

  private async renderCanvasElement(options: {
    format: ExportFormat;
    quality: number;
    transparent: boolean;
  }): Promise<HTMLCanvasElement> {
    const canvas = this.requireCanvas();
    const active = canvas.getActiveObject();
    this.cancelCrop(true);
    canvas.discardActiveObject();
    const prevBg = canvas.backgroundColor;
    const needFill = options.format !== 'png' || !options.transparent;
    if (needFill && !canvas.backgroundColor && !canvas.backgroundImage) {
      canvas.backgroundColor = '#ffffff';
    }
    canvas.requestRenderAll();
    const el = canvas.toCanvasElement(1);
    canvas.backgroundColor = prevBg;
    if (active && !isGuide(active)) canvas.setActiveObject(active);
    canvas.requestRenderAll();
    void options.quality;
    return el;
  }

  private downloadBlob(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  async saveProject(name?: string): Promise<void> {
    const canvas = this.requireCanvas();
    const state = useEditorStore.getState();
    const projectId = state.projectId ?? createId('proj');
    const projectName = name ?? state.projectName ?? '未命名项目';
    setStatus('loading', '正在保存项目…');
    try {
      const json = canvas.toObject([...EXTRA_PROPS]) as {
        objects?: Array<Record<string, unknown>>;
        backgroundImage?: Record<string, unknown> | null;
      };
      const assets: Array<{ id: string; projectId: string; blob: Blob }> = [];

      const steal = async (obj: Record<string, unknown> | null | undefined) => {
        if (!obj) return;
        const src = obj.src;
        if (typeof src !== 'string' || !src) return;
        const assetId = typeof obj.assetId === 'string' && obj.assetId ? obj.assetId : createId('asset');
        obj.assetId = assetId;
        const blob = await fetch(src).then((res) => res.blob());
        assets.push({ id: assetId, projectId, blob });
        obj.src = '';
      };

      for (const obj of json.objects ?? []) {
        await steal(obj);
        const nested = obj.objects;
        if (Array.isArray(nested)) {
          for (const child of nested as Array<Record<string, unknown>>) await steal(child);
        }
      }
      await steal(json.backgroundImage ?? undefined);

      const thumbEl = canvas.toCanvasElement(0.18);
      const thumbnail = await blobFromCanvas(thumbEl, 'image/png');
      await saveProjectRecord(
        {
          id: projectId,
          name: projectName,
          width: canvas.getWidth(),
          height: canvas.getHeight(),
          json,
          thumbnail,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
        assets,
      );
      useEditorStore.setState({ projectId, projectName });
      setStatus('success', '项目已保存到本机（IndexedDB）');
    } catch (error) {
      setStatus('error', error instanceof Error ? error.message : '保存失败');
    }
  }

  async loadProject(id: string): Promise<void> {
    const canvas = this.requireCanvas();
    setStatus('loading', '正在打开项目…');
    try {
      const packed = await loadProjectRecord(id);
      if (!packed) throw new Error('项目不存在');
      const assetMap = new Map(packed.assets.map((item) => [item.id, item.blob]));
      const json = packed.project.json as {
        objects?: Array<Record<string, unknown>>;
        backgroundImage?: Record<string, unknown> | null;
      };

      const restore = (obj: Record<string, unknown> | null | undefined) => {
        if (!obj) return;
        const assetId = obj.assetId;
        if (typeof assetId === 'string' && assetMap.has(assetId)) {
          const url = URL.createObjectURL(assetMap.get(assetId)!);
          this.trackUrl(url);
          obj.src = url;
        }
        const nested = obj.objects;
        if (Array.isArray(nested)) {
          for (const child of nested as Array<Record<string, unknown>>) restore(child);
        }
      };
      for (const obj of json.objects ?? []) restore(obj);
      restore(json.backgroundImage ?? undefined);

      this.history.lock();
      this.cancelCrop(true);
      canvas.setDimensions({ width: packed.project.width, height: packed.project.height });
      await canvas.loadFromJSON(json);
      canvas.requestRenderAll();
      this.history.unlock();
      this.history.reset();
      this.capture();
      useEditorStore.setState({
        projectId: packed.project.id,
        projectName: packed.project.name,
        dialog: 'none',
      });
      this.syncUi();
      this.fitToScreen();
      setStatus('success', `已打开项目：${packed.project.name}`);
    } catch (error) {
      this.history.unlock();
      setStatus('error', error instanceof Error ? error.message : '打开项目失败');
    }
  }

  async listProjects() {
    return listProjectRecords();
  }

  async deleteProject(id: string): Promise<void> {
    await deleteProjectRecord(id);
    setStatus('success', '项目已删除');
  }

  async autoCutout(): Promise<void> {
    if (!useEditorStore.getState().aiCutoutEnabled) return;
    const source = this.getCutoutSource();
    const img = this.getSelectedImage();
    if (!source || !img) {
      setStatus('error', '请先选择一张图片');
      return;
    }
    setStatus('loading', '正在自动抠图…');
    try {
      const w = 'naturalWidth' in source && source.naturalWidth ? source.naturalWidth : source.width;
      const h = 'naturalHeight' in source && source.naturalHeight ? source.naturalHeight : source.height;
      const board = document.createElement('canvas');
      board.width = w;
      board.height = h;
      board.getContext('2d')?.drawImage(source, 0, 0, w, h);
      const blob = await blobFromCanvas(board, 'image/png');
      const body = new FormData();
      body.append('file', blob, 'image.png');
      const res = await fetch('/api/cutout', { method: 'POST', body });
      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error || '自动抠图失败，请改用手动抠图');
      }
      const out = await res.blob();
      await this.applyCutoutBlob(out);
      setStatus('success', '自动抠图完成，可用手动抠图继续修边');
    } catch (error) {
      setStatus('error', error instanceof Error ? error.message : '自动抠图失败');
    }
  }

  private requireCanvas(): Canvas {
    if (!this.canvas) throw new Error('画布尚未初始化');
    return this.canvas;
  }
}

export { CutoutSession };
