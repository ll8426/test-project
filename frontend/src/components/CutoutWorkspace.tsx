import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { CutoutSession } from '../editor/cutout';
import { getEngine } from '../editor/engine';
import { defaultExportName } from '../editor/ids';
import { useEditorStore } from '../editor/store';

export function CutoutWorkspace() {
  const open = useEditorStore((s) => s.cutoutOpen);
  const mode = useEditorStore((s) => s.cutoutMode);
  const size = useEditorStore((s) => s.eraserSize);
  const hardness = useEditorStore((s) => s.eraserHardness);
  const feather = useEditorStore((s) => s.cutoutFeather);
  const productName = useEditorStore((s) => s.productName);
  const engine = getEngine();
  const sessionRef = useRef<CutoutSession | null>(null);
  const viewRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const drawing = useRef(false);
  const points = useRef<Array<{ x: number; y: number }>>([]);

  useEffect(() => {
    if (!open) {
      sessionRef.current = null;
      setReady(false);
      return;
    }
    const source = engine.getCutoutSource();
    if (!source) {
      useEditorStore.setState({ cutoutOpen: false });
      return;
    }
    const session = CutoutSession.fromElement(source);
    sessionRef.current = session;
    setReady(true);
  }, [open, engine]);

  useEffect(() => {
    if (ready) paint();
  }, [ready]);

  const paint = () => {
    const session = sessionRef.current;
    const view = viewRef.current;
    if (!session || !view) return;
    view.width = session.width;
    view.height = session.height;
    const ctx = view.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, view.width, view.height);
    ctx.drawImage(session.working, 0, 0);
  };

  const toLocal = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const view = viewRef.current;
    if (!view) return { x: 0, y: 0 };
    const rect = view.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * view.width;
    const y = ((event.clientY - rect.top) / rect.height) * view.height;
    return { x, y };
  };

  if (!open) return null;

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-[#12141a]">
      <div className="flex flex-wrap items-center gap-2 border-b border-white/8 px-3 py-2 text-sm text-slate-200">
        <div className="font-medium">手动抠图</div>
        <button
          type="button"
          className={`rounded px-2 py-1 text-xs ${mode === 'erase' ? 'bg-amber-400 text-zinc-900' : 'bg-white/8'}`}
          onClick={() => useEditorStore.setState({ cutoutMode: 'erase' })}
        >
          橡皮擦（删背景）
        </button>
        <button
          type="button"
          className={`rounded px-2 py-1 text-xs ${mode === 'restore' ? 'bg-amber-400 text-zinc-900' : 'bg-white/8'}`}
          onClick={() => useEditorStore.setState({ cutoutMode: 'restore' })}
        >
          恢复擦除区域
        </button>
        <label className="flex items-center gap-1 text-xs">
          画笔大小
          <input
            type="range"
            min={8}
            max={160}
            value={size}
            onChange={(event) => useEditorStore.setState({ eraserSize: Number(event.target.value) })}
          />
          {size}
        </label>
        <label className="flex items-center gap-1 text-xs">
          硬度
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={hardness}
            onChange={(event) => useEditorStore.setState({ eraserHardness: Number(event.target.value) })}
          />
        </label>
        <label className="flex items-center gap-1 text-xs">
          边缘羽化
          <input
            type="range"
            min={0}
            max={16}
            value={feather}
            onChange={(event) => useEditorStore.setState({ cutoutFeather: Number(event.target.value) })}
          />
        </label>
        <button
          type="button"
          className="rounded bg-white/8 px-2 py-1 text-xs"
          onClick={() => {
            sessionRef.current?.undo();
            paint();
          }}
        >
          撤销擦除
        </button>
        <button
          type="button"
          className="rounded bg-white/8 px-2 py-1 text-xs"
          onClick={() => {
            sessionRef.current?.redo();
            paint();
          }}
        >
          重做
        </button>
        <button
          type="button"
          className="rounded bg-white/8 px-2 py-1 text-xs"
          onClick={() => {
            if (feather > 0) sessionRef.current?.applyFeather(feather);
            paint();
          }}
        >
          应用羽化
        </button>
        <button
          type="button"
          className="rounded bg-white/8 px-2 py-1 text-xs"
          onClick={() => {
            void (async () => {
              const blob = await sessionRef.current?.toPngBlob();
              if (!blob) return;
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = defaultExportName(`${productName}_透明抠图`, 'png');
              a.click();
            })();
          }}
        >
          导出透明 PNG
        </button>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            className="rounded px-3 py-1 text-xs text-slate-300"
            onClick={() => useEditorStore.setState({ cutoutOpen: false })}
          >
            取消
          </button>
          <button
            type="button"
            className="rounded bg-amber-400 px-3 py-1 text-xs font-medium text-zinc-900"
            onClick={() => {
              void (async () => {
                if (feather > 0) sessionRef.current?.applyFeather(feather);
                const blob = await sessionRef.current?.toPngBlob();
                if (blob) await engine.applyCutoutBlob(blob);
                useEditorStore.setState({ cutoutOpen: false });
              })();
            }}
          >
            应用到画布
          </button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-6">
        <div className="checker max-h-full max-w-full overflow-hidden rounded-lg shadow-2xl">
          {ready && (
            <canvas
              ref={viewRef}
              className="max-h-[70vh] max-w-full touch-none cursor-crosshair"
              onPointerDown={(event) => {
                drawing.current = true;
                points.current = [toLocal(event)];
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerMove={(event) => {
                if (!drawing.current) return;
                points.current.push(toLocal(event));
                sessionRef.current?.stroke(points.current.slice(-2), mode, { size, hardness });
                paint();
              }}
              onPointerUp={() => {
                if (drawing.current) sessionRef.current?.pushHistory();
                drawing.current = false;
                points.current = [];
              }}
            />
          )}
        </div>
      </div>
      <div className="border-t border-white/8 px-4 py-2 text-xs text-slate-400">
        棋盘格表示透明区域。擦除背景后可导出透明 PNG，或点「应用到画布」。
        {sessionRef.current?.downscaled ? ' 当前图片较大，已在预览中缩小处理以防卡顿。' : ''}
      </div>
    </div>
  );
}
