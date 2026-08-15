import { useState } from 'react';
import { getEngine } from '../editor/engine';
import { useEditorStore } from '../editor/store';
import { Icons } from './icons';

const TYPE_LABEL: Record<string, string> = {
  image: '图片',
  text: '文字',
  shape: '形状',
  sticker: '贴纸',
  brush: '画笔',
};

export function LayerPanel() {
  const layers = useEditorStore((s) => s.layers);
  const selected = useEditorStore((s) => s.selected);
  const [editingId, setEditingId] = useState<string | null>(null);
  const engine = getEngine();

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-white/8 px-3 py-2 text-xs font-semibold text-slate-400">图层</div>
      <div className="min-h-0 flex-1 overflow-auto p-2">
        {layers.length === 0 && <div className="px-1 py-6 text-center text-xs text-slate-500">暂无图层</div>}
        {layers.map((layer) => {
          const active = selected?.id === layer.id;
          return (
            <div
              key={layer.id}
              className={`mb-1 flex items-center gap-1 rounded-md p-1 ${active ? 'bg-amber-400/15' : 'hover:bg-white/5'}`}
              onClick={() => engine.selectById(layer.id)}
            >
              <div className="h-9 w-9 overflow-hidden rounded bg-black/30">
                {layer.thumbnail ? (
                  <img src={layer.thumbnail} alt="" className="h-full w-full object-contain" />
                ) : (
                  <div className="grid h-full place-items-center text-[9px] text-slate-500">
                    {TYPE_LABEL[layer.type] ?? '图层'}
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                {editingId === layer.id ? (
                  <input
                    autoFocus
                    className="h-6 w-full rounded bg-black/30 px-1 text-xs text-white"
                    defaultValue={layer.name}
                    onClick={(event) => event.stopPropagation()}
                    onBlur={(event) => {
                      engine.renameLayer(layer.id, event.target.value || layer.name);
                      setEditingId(null);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') (event.target as HTMLInputElement).blur();
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    className="block w-full truncate text-left text-xs text-slate-100"
                    onDoubleClick={(event) => {
                      event.stopPropagation();
                      setEditingId(layer.id);
                    }}
                  >
                    {layer.name}
                  </button>
                )}
                <div className="text-[10px] text-slate-500">{TYPE_LABEL[layer.type]}</div>
              </div>
              <button
                type="button"
                title={layer.visible ? '隐藏' : '显示'}
                className="h-6 w-6 text-slate-400"
                onClick={(event) => {
                  event.stopPropagation();
                  engine.setVisible(layer.id, !layer.visible);
                }}
              >
                {layer.visible ? <Icons.eye /> : <Icons.eyeOff />}
              </button>
              <button
                type="button"
                title={layer.locked ? '解锁' : '锁定'}
                className="h-6 w-6 text-slate-400"
                onClick={(event) => {
                  event.stopPropagation();
                  engine.setLocked(layer.id, !layer.locked);
                }}
              >
                {layer.locked ? <Icons.lock /> : <Icons.unlock />}
              </button>
              <button
                type="button"
                title="上移"
                className="h-6 w-6 text-slate-400"
                onClick={(event) => {
                  event.stopPropagation();
                  engine.moveLayer(layer.id, 'up');
                }}
              >
                <Icons.up />
              </button>
              <button
                type="button"
                title="下移"
                className="h-6 w-6 text-slate-400"
                onClick={(event) => {
                  event.stopPropagation();
                  engine.moveLayer(layer.id, 'down');
                }}
              >
                <Icons.down />
              </button>
              <button
                type="button"
                title="删除"
                className="h-6 w-6 text-slate-400"
                onClick={(event) => {
                  event.stopPropagation();
                  engine.deleteById(layer.id);
                }}
              >
                <Icons.trash />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
