import { create } from 'zustand';
import type {
  BackgroundState,
  DialogId,
  LayerInfo,
  StatusState,
  ToolId,
} from '../types/editor';
import type { CutoutBrushMode } from './cutout';

export interface SelectedProps {
  id: string;
  type: LayerInfo['type'] | 'group';
  name: string;
  left: number;
  top: number;
  width: number;
  height: number;
  angle: number;
  opacity: number;
  locked: boolean;
  visible: boolean;
  flipX: boolean;
  flipY: boolean;
  cornerRadius: number;
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  fill?: string;
  fontWeight?: string;
  fontStyle?: string;
  underline?: boolean;
  textAlign?: string;
  charSpacing?: number;
  lineHeight?: number;
  stroke?: string;
  strokeWidth?: number;
  shadowColor?: string;
  shadowBlur?: number;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
}

export interface EditorUIState {
  tool: ToolId;
  zoom: number;
  canvasWidth: number;
  canvasHeight: number;
  background: BackgroundState;
  layers: LayerInfo[];
  selected: SelectedProps | null;
  canUndo: boolean;
  canRedo: boolean;
  status: StatusState;
  dialog: DialogId;
  productName: string;
  projectId: string | null;
  projectName: string;
  brushColor: string;
  brushWidth: number;
  cutoutOpen: boolean;
  cropOpen: boolean;
  cutoutMode: CutoutBrushMode;
  eraserSize: number;
  eraserHardness: number;
  cutoutFeather: number;
  aiCutoutEnabled: boolean;
  mobilePanel: 'none' | 'tools' | 'props' | 'layers';
  shapeMenuOpen: boolean;
  stickerMenuOpen: boolean;
}

const initialBackground: BackgroundState = {
  kind: 'color',
  color: '#ffffff',
  gradientFrom: '#fff7ed',
  gradientTo: '#fed7aa',
  gradientDirection: 'vertical',
  imageLocked: true,
  hasImage: false,
};

export const useEditorStore = create<EditorUIState>(() => ({
  tool: 'select',
  zoom: 1,
  canvasWidth: 800,
  canvasHeight: 800,
  background: initialBackground,
  layers: [],
  selected: null,
  canUndo: false,
  canRedo: false,
  status: { tone: 'idle', message: '打开图片或使用模板开始制作主图' },
  dialog: 'none',
  productName: '商品',
  projectId: null,
  projectName: '未命名项目',
  brushColor: '#111827',
  brushWidth: 8,
  cutoutOpen: false,
  cropOpen: false,
  cutoutMode: 'erase',
  eraserSize: 48,
  eraserHardness: 0.65,
  cutoutFeather: 0,
  aiCutoutEnabled: false,
  mobilePanel: 'none',
  shapeMenuOpen: false,
  stickerMenuOpen: false,
}));

export function setStatus(tone: StatusState['tone'], message: string): void {
  useEditorStore.setState({ status: { tone, message } });
}

export function resetBackgroundState(partial?: Partial<BackgroundState>): BackgroundState {
  return { ...initialBackground, ...partial };
}
