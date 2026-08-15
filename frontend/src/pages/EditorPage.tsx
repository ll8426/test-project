import { useEffect } from 'react';
import { getEngine } from '../editor/engine';
import { setStatus, useEditorStore } from '../editor/store';
import { CanvasStage } from '../components/CanvasStage';
import { CutoutWorkspace } from '../components/CutoutWorkspace';
import { Dialogs } from '../components/Dialogs';
import { LeftToolbox } from '../components/LeftToolbox';
import { RightPanel } from '../components/RightPanel';
import { StatusBar } from '../components/StatusBar';
import { TopToolbar } from '../components/TopToolbar';

export function EditorPage() {
  const engine = getEngine();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => engine.handleKey(event);
    const onKeyUp = (event: KeyboardEvent) => engine.handleKeyUp(event);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    fetch('/api/cutout/status')
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data: { enabled?: boolean }) => {
        useEditorStore.setState({ aiCutoutEnabled: Boolean(data.enabled) });
      })
      .catch(() => {
        useEditorStore.setState({ aiCutoutEnabled: false });
      });
    setStatus('idle', '打开图片或从右侧选择模板开始制作主图');
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [engine]);

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-[#12141a] text-slate-100">
      <TopToolbar />
      <div className="relative flex min-h-0 flex-1 overflow-visible">
        <LeftToolbox />
        <CanvasStage />
        <RightPanel />
        <CutoutWorkspace />
      </div>
      <StatusBar />
      <Dialogs />
    </div>
  );
}
