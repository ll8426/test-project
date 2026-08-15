import type { ReactNode } from 'react';
import { getEngine } from '../editor/engine';
import { useEditorStore } from '../editor/store';
import { Icons } from './icons';

function ToolBtn({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-9 items-center gap-1.5 rounded-md px-2.5 text-xs text-slate-200 hover:bg-white/8 disabled:cursor-not-allowed disabled:opacity-35"
    >
      <span className="h-4 w-4">{children}</span>
      <span className="hidden lg:inline">{label}</span>
    </button>
  );
}

export function TopToolbar() {
  const canUndo = useEditorStore((s) => s.canUndo);
  const canRedo = useEditorStore((s) => s.canRedo);
  const zoom = useEditorStore((s) => s.zoom);
  const projectName = useEditorStore((s) => s.projectName);
  const engine = getEngine();

  return (
    <header className="flex h-12 shrink-0 items-center gap-1 border-b border-white/8 bg-[#161920] px-2">
      <div className="mr-2 hidden items-center gap-2 px-2 sm:flex">
        <div className="grid h-7 w-7 place-items-center rounded-md bg-amber-400 text-xs font-black text-zinc-900">
          图
        </div>
        <div className="leading-tight">
          <div className="text-sm font-semibold text-white">电商主图工坊</div>
          <div className="max-w-[140px] truncate text-[10px] text-slate-400">{projectName}</div>
        </div>
      </div>
      <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto">
        <ToolBtn label="新建画布" onClick={() => useEditorStore.setState({ dialog: 'newCanvas' })}>
          <Icons.plus />
        </ToolBtn>
        <ToolBtn label="打开图片" onClick={() => engine.setTool('image')}>
          <Icons.folder />
        </ToolBtn>
        <ToolBtn label="保存项目" onClick={() => void engine.saveProject()}>
          <Icons.save />
        </ToolBtn>
        <div className="mx-1 h-5 w-px bg-white/10" />
        <ToolBtn label="撤销" disabled={!canUndo} onClick={() => void engine.undo()}>
          <Icons.undo />
        </ToolBtn>
        <ToolBtn label="重做" disabled={!canRedo} onClick={() => void engine.redo()}>
          <Icons.redo />
        </ToolBtn>
        <div className="mx-1 h-5 w-px bg-white/10" />
        <ToolBtn label="缩小" onClick={() => engine.zoomOut()}>
          <Icons.zoomOut />
        </ToolBtn>
        <button
          type="button"
          className="min-w-12 rounded-md px-1 text-xs text-slate-300"
          onClick={() => engine.fitToScreen()}
        >
          {Math.round(zoom * 100)}%
        </button>
        <ToolBtn label="放大" onClick={() => engine.zoomIn()}>
          <Icons.zoomIn />
        </ToolBtn>
        <ToolBtn label="适应画布" onClick={() => engine.fitToScreen()}>
          <Icons.fit />
        </ToolBtn>
        <div className="mx-1 h-5 w-px bg-white/10" />
        <ToolBtn
          label="导出图片"
          onClick={() => useEditorStore.setState({ dialog: 'export' })}
        >
          <Icons.download />
        </ToolBtn>
        <ToolBtn
          label="打开项目"
          onClick={() => useEditorStore.setState({ dialog: 'projects' })}
        >
          <Icons.layers />
        </ToolBtn>
      </div>
      <button
        type="button"
        className="ml-auto rounded-md px-2 py-1 text-xs text-slate-300 hover:bg-white/8 md:hidden"
        onClick={() =>
          useEditorStore.setState((s) => ({
            mobilePanel: s.mobilePanel === 'props' ? 'none' : 'props',
          }))
        }
      >
        属性
      </button>
    </header>
  );
}
