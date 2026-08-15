import { Canvas } from 'fabric';
import { useEffect, useRef } from 'react';
import { getEngine } from '../editor/engine';
import { useEditorStore } from '../editor/store';

export function CanvasStage() {
  const hostRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const zoom = useEditorStore((s) => s.zoom);
  const width = useEditorStore((s) => s.canvasWidth);
  const height = useEditorStore((s) => s.canvasHeight);
  const bgKind = useEditorStore((s) => s.background.kind);
  const cropOpen = useEditorStore((s) => s.cropOpen);
  const engine = getEngine();

  useEffect(() => {
    const el = hostRef.current;
    const wrap = wrapRef.current;
    if (!el || !wrap) return;
    const canvas = new Canvas(el, {
      width,
      height,
      backgroundColor: '#ffffff',
      preserveObjectStacking: true,
      selection: true,
      stopContextMenu: true,
      fireRightClick: false,
      allowTouchScrolling: false,
      enableRetinaScaling: true,
    });
    engine.attach(canvas, wrap);
    const onResize = () => engine.fitToScreen();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      try {
        canvas.dispose();
      } catch {
        /* ignore */
      }
    };
    // Attach once; later size changes go through the engine.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={wrapRef}
      className="relative z-0 flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-auto p-6"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        if (event.dataTransfer.files.length) void engine.addImageFiles(event.dataTransfer.files);
      }}
    >
      <div
        className={`relative shadow-2xl ${bgKind === 'transparent' ? 'checker' : 'bg-white'}`}
        style={{
          width: width * zoom,
          height: height * zoom,
        }}
      >
        <div
          style={{
            width,
            height,
            transform: `scale(${zoom})`,
            transformOrigin: 'top left',
          }}
        >
          <canvas ref={hostRef} />
        </div>
      </div>

      {cropOpen && (
        <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 gap-2 rounded-full bg-zinc-900/90 p-1 shadow-lg">
          <button
            type="button"
            className="rounded-full px-4 py-1.5 text-sm text-slate-200 hover:bg-white/10"
            onClick={() => engine.cancelCrop()}
          >
            取消裁剪
          </button>
          <button
            type="button"
            className="rounded-full bg-amber-400 px-4 py-1.5 text-sm font-medium text-zinc-900"
            onClick={() => void engine.confirmCrop()}
          >
            确认裁剪
          </button>
        </div>
      )}
    </div>
  );
}
