export type ToolId =
  | 'select'
  | 'move'
  | 'image'
  | 'text'
  | 'brush'
  | 'eraser'
  | 'cutout'
  | 'crop'
  | 'shape'
  | 'sticker';

export type LayerType = 'image' | 'text' | 'shape' | 'sticker' | 'brush';

export type ShapeKind =
  | 'rect'
  | 'roundRect'
  | 'circle'
  | 'triangle'
  | 'line'
  | 'star'
  | 'arrow';

export type StickerKind =
  | 'sale'
  | 'limited'
  | 'bogo'
  | 'new'
  | 'hot'
  | 'freeShip'
  | 'gift'
  | 'pack'
  | 'portable';

export type BackgroundKind = 'color' | 'gradient' | 'image' | 'transparent';

export type ExportFormat = 'png' | 'jpg' | 'webp';

export type StatusTone = 'idle' | 'loading' | 'success' | 'error';

export type DialogId =
  | 'none'
  | 'newCanvas'
  | 'export'
  | 'projects'
  | 'templates';

export interface LayerInfo {
  id: string;
  name: string;
  type: LayerType;
  visible: boolean;
  locked: boolean;
  thumbnail: string;
}

export interface BackgroundState {
  kind: BackgroundKind;
  color: string;
  gradientFrom: string;
  gradientTo: string;
  gradientDirection: 'vertical' | 'horizontal' | 'diagonal';
  imageLocked: boolean;
  hasImage: boolean;
}

export interface StatusState {
  tone: StatusTone;
  message: string;
}

export interface CanvasPreset {
  id: string;
  name: string;
  width: number;
  height: number;
}

export interface ProjectListItem {
  id: string;
  name: string;
  width: number;
  height: number;
  updatedAt: number;
  thumbnailUrl?: string;
}

export interface ExportOptions {
  format: ExportFormat;
  quality: number;
  transparent: boolean;
  fileName: string;
  productName: string;
  batchPresetIds: string[];
}

export const EXTRA_PROPS = [
  'id',
  'name',
  'layerType',
  'locked',
  'assetId',
  'isPlaceholder',
  'isBackground',
  'cornerRadius',
] as const;
