import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { CANVAS_PRESETS } from '../editor/templates';
import { getEngine } from '../editor/engine';
import { defaultExportName } from '../editor/ids';
import { useEditorStore } from '../editor/store';
import type { ExportFormat, ProjectListItem } from '../types/editor';
import { Icons } from './icons';

export function Dialogs() {
  const dialog = useEditorStore((s) => s.dialog);
  if (dialog === 'none') return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
      {dialog === 'newCanvas' && <NewCanvasDialog />}
      {dialog === 'export' && <ExportDialog />}
      {dialog === 'projects' && <ProjectsDialog />}
    </div>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="w-full max-w-lg rounded-xl border border-white/10 bg-[#1c2029] p-4 text-slate-100 shadow-2xl">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-semibold">{title}</h2>
        <button type="button" className="h-7 w-7 text-slate-400" onClick={() => useEditorStore.setState({ dialog: 'none' })}>
          <Icons.close />
        </button>
      </div>
      {children}
    </div>
  );
}

function NewCanvasDialog() {
  const engine = getEngine();
  const [w, setW] = useState(800);
  const [h, setH] = useState(800);
  return (
    <Panel title="新建画布">
      <div className="grid grid-cols-2 gap-2">
        {CANVAS_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className="rounded-lg bg-white/5 p-3 text-left text-sm hover:bg-white/10"
            onClick={() => engine.newCanvas(preset.width, preset.height)}
          >
            <div>{preset.name}</div>
            <div className="text-xs text-slate-500">
              {preset.width}×{preset.height}
            </div>
          </button>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <input
          type="number"
          className="h-9 rounded-md border border-white/10 bg-black/20 px-2"
          value={w}
          onChange={(event) => setW(Number(event.target.value))}
        />
        <input
          type="number"
          className="h-9 rounded-md border border-white/10 bg-black/20 px-2"
          value={h}
          onChange={(event) => setH(Number(event.target.value))}
        />
      </div>
      <button
        type="button"
        className="mt-3 w-full rounded-md bg-amber-400 py-2 text-sm font-medium text-zinc-900"
        onClick={() => engine.newCanvas(w, h)}
      >
        创建空白画布
      </button>
    </Panel>
  );
}

function ExportDialog() {
  const engine = getEngine();
  const productName = useEditorStore((s) => s.productName);
  const [format, setFormat] = useState<ExportFormat>('png');
  const [quality, setQuality] = useState(0.92);
  const [transparent, setTransparent] = useState(true);
  const [fileName, setFileName] = useState(defaultExportName(productName, 'png'));
  const [batch, setBatch] = useState<string[]>([]);

  useEffect(() => {
    setFileName(defaultExportName(productName, format === 'jpg' ? 'jpg' : format));
  }, [format, productName]);

  return (
    <Panel title="导出图片">
      <div className="space-y-3 text-sm">
        <label className="block">
          <div className="mb-1 text-xs text-slate-400">文件名</div>
          <input
            className="h-9 w-full rounded-md border border-white/10 bg-black/20 px-2"
            value={fileName}
            onChange={(event) => setFileName(event.target.value)}
          />
        </label>
        <div className="flex gap-2">
          {(['png', 'jpg', 'webp'] as const).map((item) => (
            <button
              key={item}
              type="button"
              className={`flex-1 rounded-md py-1.5 uppercase ${format === item ? 'bg-amber-400 text-zinc-900' : 'bg-white/8'}`}
              onClick={() => setFormat(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <label className="block">
          <div className="mb-1 text-xs text-slate-400">导出质量 {Math.round(quality * 100)}%</div>
          <input
            type="range"
            min={0.4}
            max={1}
            step={0.02}
            value={quality}
            className="w-full"
            onChange={(event) => setQuality(Number(event.target.value))}
          />
        </label>
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={transparent}
            onChange={(event) => setTransparent(event.target.checked)}
            disabled={format !== 'png'}
          />
          透明背景 PNG（导出时不含选中框）
        </label>
        <button
          type="button"
          className="w-full rounded-md bg-amber-400 py-2 font-medium text-zinc-900"
          onClick={() => {
            void engine.exportImage({ format, quality, transparent, fileName });
            useEditorStore.setState({ dialog: 'none' });
          }}
        >
          导出当前画布
        </button>
        <div className="border-t border-white/8 pt-3 text-xs text-slate-400">批量导出多种尺寸</div>
        <div className="grid grid-cols-2 gap-1">
          {CANVAS_PRESETS.map((preset) => (
            <label key={preset.id} className="flex items-center gap-2 rounded bg-white/5 px-2 py-1 text-xs">
              <input
                type="checkbox"
                checked={batch.includes(preset.id)}
                onChange={(event) => {
                  setBatch((prev) =>
                    event.target.checked ? [...prev, preset.id] : prev.filter((id) => id !== preset.id),
                  );
                }}
              />
              {preset.name}
            </label>
          ))}
        </div>
        <button
          type="button"
          className="w-full rounded-md bg-white/10 py-2"
          onClick={() =>
            void engine.batchExport({
              format,
              quality,
              transparent,
              productName,
              presetIds: batch,
            })
          }
        >
          打包批量导出
        </button>
      </div>
    </Panel>
  );
}

function ProjectsDialog() {
  const engine = getEngine();
  const [items, setItems] = useState<ProjectListItem[]>([]);
  const [name, setName] = useState(useEditorStore.getState().projectName);
  const loaded = useMemo(() => items, [items]);

  useEffect(() => {
    void engine.listProjects().then(setItems);
  }, [engine]);

  return (
    <Panel title="项目">
      <div className="mb-3 flex gap-2">
        <input
          className="h-9 flex-1 rounded-md border border-white/10 bg-black/20 px-2 text-sm"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <button
          type="button"
          className="rounded-md bg-amber-400 px-3 text-sm text-zinc-900"
          onClick={() => {
            useEditorStore.setState({ projectName: name });
            void engine.saveProject(name).then(() => engine.listProjects().then(setItems));
          }}
        >
          保存当前
        </button>
      </div>
      <div className="max-h-80 space-y-2 overflow-auto">
        {loaded.length === 0 && <div className="text-sm text-slate-500">还没有已保存的项目</div>}
        {loaded.map((item) => (
          <div key={item.id} className="flex items-center gap-2 rounded-lg bg-white/5 p-2">
            {item.thumbnailUrl ? (
              <img src={item.thumbnailUrl} alt="" className="h-12 w-12 rounded object-cover" />
            ) : (
              <div className="h-12 w-12 rounded bg-black/30" />
            )}
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm">{item.name}</div>
              <div className="text-[11px] text-slate-500">
                {item.width}×{item.height} · {new Date(item.updatedAt).toLocaleString()}
              </div>
            </div>
            <button
              type="button"
              className="rounded bg-white/10 px-2 py-1 text-xs"
              onClick={() => void engine.loadProject(item.id)}
            >
              打开
            </button>
            <button
              type="button"
              className="rounded bg-red-500/20 px-2 py-1 text-xs text-red-200"
              onClick={() => void engine.deleteProject(item.id).then(() => engine.listProjects().then(setItems))}
            >
              删除
            </button>
          </div>
        ))}
      </div>
    </Panel>
  );
}
