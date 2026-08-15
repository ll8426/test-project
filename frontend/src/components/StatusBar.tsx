import { useEditorStore } from '../editor/store';

export function StatusBar() {
  const status = useEditorStore((s) => s.status);
  const width = useEditorStore((s) => s.canvasWidth);
  const height = useEditorStore((s) => s.canvasHeight);
  const tone =
    status.tone === 'error'
      ? 'text-red-300'
      : status.tone === 'success'
        ? 'text-emerald-300'
        : status.tone === 'loading'
          ? 'text-amber-300'
          : 'text-slate-400';

  return (
    <footer className="flex h-8 shrink-0 items-center justify-between border-t border-white/8 bg-[#161920] px-3 text-[11px]">
      <div className={tone}>
        {status.tone === 'loading' ? '处理中：' : ''}
        {status.message}
      </div>
      <div className="text-slate-500">
        画布 {width}×{height} · Delete 删除 · Ctrl+Z 撤销 · 方向键微移
      </div>
    </footer>
  );
}
