import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { ToolId } from '../types/editor';
import { getEngine } from '../editor/engine';
import { useEditorStore } from '../editor/store';
import { Icons } from './icons';

const TOOLS: Array<{ id: ToolId; label: string; icon: keyof typeof Icons }> = [
  { id: 'select', label: '选择', icon: 'cursor' },
  { id: 'move', label: '移动', icon: 'move' },
  { id: 'image', label: '图片', icon: 'image' },
  { id: 'text', label: '文字', icon: 'text' },
  { id: 'brush', label: '画笔', icon: 'brush' },
  { id: 'eraser', label: '橡皮擦', icon: 'eraser' },
  { id: 'cutout', label: '抠图', icon: 'cutout' },
  { id: 'crop', label: '裁剪', icon: 'crop' },
  { id: 'shape', label: '形状', icon: 'shape' },
  { id: 'sticker', label: '贴纸', icon: 'sticker' },
];

const SHAPES = [
  { id: 'rect', label: '矩形' },
  { id: 'roundRect', label: '圆角矩形' },
  { id: 'circle', label: '圆形' },
  { id: 'triangle', label: '三角形' },
  { id: 'line', label: '直线' },
  { id: 'star', label: '星形' },
  { id: 'arrow', label: '箭头' },
] as const;

const STICKERS = [
  { id: 'sale', label: '今日特价' },
  { id: 'limited', label: '限时优惠' },
  { id: 'bogo', label: '买一送一' },
  { id: 'new', label: '新品上市' },
  { id: 'hot', label: '爆款推荐' },
  { id: 'freeShip', label: '包邮' },
  { id: 'pack', label: '独立包装' },
  { id: 'portable', label: '方便携带' },
] as const;

function Flyout({
  open,
  anchor,
  children,
}: {
  open: boolean;
  anchor: HTMLElement | null;
  children: ReactNode;
}) {
  if (!open || !anchor) return null;
  const rect = anchor.getBoundingClientRect();
  const top = Math.min(rect.top, Math.max(8, window.innerHeight - 280));
  return createPortal(
    <div
      data-flyout="tool"
      className="fixed z-[200] w-36 rounded-lg border border-white/10 bg-[#1c2029] p-1 shadow-xl"
      style={{ top, left: rect.right + 6 }}
    >
      {children}
    </div>,
    document.body,
  );
}

export function LeftToolbox() {
  const tool = useEditorStore((s) => s.tool);
  const shapeMenuOpen = useEditorStore((s) => s.shapeMenuOpen);
  const stickerMenuOpen = useEditorStore((s) => s.stickerMenuOpen);
  const engine = getEngine();
  const [shapeEl, setShapeEl] = useState<HTMLButtonElement | null>(null);
  const [stickerEl, setStickerEl] = useState<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!shapeMenuOpen && !stickerMenuOpen) return;
    const close = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (shapeEl?.contains(target) || stickerEl?.contains(target)) return;
      if (target.closest('[data-flyout="tool"]')) return;
      useEditorStore.setState({ shapeMenuOpen: false, stickerMenuOpen: false });
    };
    const timer = window.setTimeout(() => window.addEventListener('mousedown', close), 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('mousedown', close);
    };
  }, [shapeMenuOpen, stickerMenuOpen, shapeEl, stickerEl]);

  return (
    <aside className="relative z-40 flex w-14 shrink-0 flex-col items-center gap-1 border-r border-white/8 bg-[#161920] py-2 md:w-16">
      {TOOLS.map((item) => {
        const Icon = Icons[item.icon];
        const active =
          tool === item.id ||
          (item.id === 'shape' && shapeMenuOpen) ||
          (item.id === 'sticker' && stickerMenuOpen);
        const ref =
          item.id === 'shape' ? setShapeEl : item.id === 'sticker' ? setStickerEl : undefined;
        return (
          <button
            key={item.id}
            ref={ref}
            type="button"
            title={item.label}
            onClick={() => engine.setTool(item.id)}
            className={`flex w-12 flex-col items-center rounded-md py-1.5 text-[10px] ${
              active ? 'bg-amber-400/15 text-amber-300' : 'text-slate-300 hover:bg-white/8'
            }`}
          >
            <span className="h-5 w-5">
              <Icon />
            </span>
            {item.label}
          </button>
        );
      })}

      <Flyout open={shapeMenuOpen} anchor={shapeEl}>
        {SHAPES.map((shape) => (
          <button
            key={shape.id}
            type="button"
            className="block w-full rounded px-2 py-1.5 text-left text-xs text-slate-200 hover:bg-white/8"
            onClick={() => engine.addShape(shape.id)}
          >
            {shape.label}
          </button>
        ))}
      </Flyout>

      <Flyout open={stickerMenuOpen} anchor={stickerEl}>
        {STICKERS.map((sticker) => (
          <button
            key={sticker.id}
            type="button"
            className="block w-full rounded px-2 py-1.5 text-left text-xs text-slate-200 hover:bg-white/8"
            onClick={() => engine.addSticker(sticker.id)}
          >
            {sticker.label}
          </button>
        ))}
      </Flyout>
    </aside>
  );
}
