import { useState } from 'react';
import { POSTER_TEMPLATES } from '../editor/templates';
import { getEngine } from '../editor/engine';
import { useEditorStore } from '../editor/store';
import { LayerPanel } from './LayerPanel';
import { PropertiesPanel } from './PropertiesPanel';

export function RightPanel() {
  const [tab, setTab] = useState<'props' | 'layers' | 'templates'>('props');
  const mobilePanel = useEditorStore((s) => s.mobilePanel);
  const engine = getEngine();

  return (
    <aside
      className={`z-20 w-72 shrink-0 border-l border-white/8 bg-[#161920] ${
        mobilePanel === 'none' ? 'hidden md:flex' : 'flex'
      } absolute inset-y-12 right-0 flex-col md:static md:inset-auto`}
    >
      <div className="flex border-b border-white/8 text-xs">
        {[
          ['props', '属性'],
          ['layers', '图层'],
          ['templates', '模板'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`flex-1 py-2 ${tab === id ? 'bg-white/8 text-amber-300' : 'text-slate-400'}`}
            onClick={() => setTab(id as typeof tab)}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          className="px-2 text-slate-500 md:hidden"
          onClick={() => useEditorStore.setState({ mobilePanel: 'none' })}
        >
          关闭
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {tab === 'props' && <PropertiesPanel />}
        {tab === 'layers' && <LayerPanel />}
        {tab === 'templates' && (
          <div className="space-y-2 p-3">
            <div className="text-xs text-slate-400">模板中的文字、商品图和背景都可以单独修改。</div>
            {POSTER_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                className="w-full rounded-lg border border-white/8 bg-white/5 p-3 text-left hover:border-amber-400/40"
                onClick={() => void engine.applyPosterTemplate(tpl.id)}
              >
                <div className="text-sm text-slate-100">{tpl.name}</div>
                <div className="mt-1 text-[11px] text-slate-500">{tpl.description}</div>
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
