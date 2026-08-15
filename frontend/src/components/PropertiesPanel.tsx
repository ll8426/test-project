import type { ReactNode } from 'react';
import { FONT_OPTIONS } from '../editor/fonts';
import { CANVAS_PRESETS, TEXT_PRESETS } from '../editor/templates';
import { getEngine } from '../editor/engine';
import { useEditorStore } from '../editor/store';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <div className="mb-1 text-[11px] text-slate-400">{label}</div>
      {children}
    </label>
  );
}

function Num({
  value,
  onChange,
  min,
  max,
  step,
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <input
      type="number"
      className="h-8 w-full rounded-md border border-white/10 bg-black/20 px-2 text-sm text-slate-100"
      value={Number.isFinite(value) ? value : 0}
      min={min}
      max={max}
      step={step ?? 1}
      onChange={(event) => onChange(Number(event.target.value))}
    />
  );
}

function TextInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <input
      className="h-8 w-full rounded-md border border-white/10 bg-black/20 px-2 text-sm text-slate-100"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

export function PropertiesPanel() {
  const selected = useEditorStore((s) => s.selected);
  const background = useEditorStore((s) => s.background);
  const canvasWidth = useEditorStore((s) => s.canvasWidth);
  const canvasHeight = useEditorStore((s) => s.canvasHeight);
  const brushColor = useEditorStore((s) => s.brushColor);
  const brushWidth = useEditorStore((s) => s.brushWidth);
  const tool = useEditorStore((s) => s.tool);
  const productName = useEditorStore((s) => s.productName);
  const aiCutoutEnabled = useEditorStore((s) => s.aiCutoutEnabled);
  const engine = getEngine();

  return (
    <div className="space-y-4 p-3 text-slate-200">
      <div>
        <div className="mb-2 text-xs font-semibold tracking-wide text-slate-400">商品信息</div>
        <Field label="商品名（用于导出文件名）">
          <TextInput
            value={productName}
            onChange={(value) => useEditorStore.setState({ productName: value })}
          />
        </Field>
      </div>

      {tool === 'brush' && (
        <section>
          <div className="mb-2 text-xs font-semibold text-slate-400">画笔</div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="颜色">
              <input
                type="color"
                value={brushColor}
                className="h-8 w-full rounded"
                onChange={(event) => {
                  useEditorStore.setState({ brushColor: event.target.value });
                  engine.updateBrush();
                }}
              />
            </Field>
            <Field label="粗细">
              <Num
                value={brushWidth}
                min={1}
                max={80}
                onChange={(value) => {
                  useEditorStore.setState({ brushWidth: value });
                  engine.updateBrush();
                }}
              />
            </Field>
          </div>
        </section>
      )}

      {selected ? (
        <section className="space-y-3">
          <div className="text-xs font-semibold text-slate-400">
            {selected.type === 'image' && '图片设置'}
            {selected.type === 'text' && '文字设置'}
            {selected.type === 'shape' && '形状设置'}
            {selected.type === 'sticker' && '贴纸设置'}
            {selected.type === 'brush' && '画笔图层'}
            {selected.type === 'group' && '多选对象'}
          </div>
          <Field label="图层名称">
            <TextInput value={selected.name} onChange={(name) => engine.renameLayer(selected.id, name)} />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="宽度">
              <Num value={selected.width} min={1} onChange={(width) => engine.updateSelected({ width })} />
            </Field>
            <Field label="高度">
              <Num value={selected.height} min={1} onChange={(height) => engine.updateSelected({ height })} />
            </Field>
            <Field label="X坐标">
              <Num value={selected.left} onChange={(left) => engine.updateSelected({ left })} />
            </Field>
            <Field label="Y坐标">
              <Num value={selected.top} onChange={(top) => engine.updateSelected({ top })} />
            </Field>
            <Field label="旋转角度">
              <Num value={selected.angle} onChange={(angle) => engine.updateSelected({ angle })} />
            </Field>
            <Field label="透明度">
              <Num
                value={selected.opacity}
                min={0}
                max={100}
                onChange={(opacity) => engine.updateSelected({ opacity })}
              />
            </Field>
          </div>

          {selected.type === 'image' && (
            <>
              <Field label="圆角">
                <Num
                  value={selected.cornerRadius}
                  min={0}
                  max={400}
                  onChange={(cornerRadius) => engine.updateSelected({ cornerRadius })}
                />
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className="rounded-md bg-white/8 py-1.5 text-xs"
                  onClick={() => engine.updateSelected({ flipX: !selected.flipX })}
                >
                  {selected.flipX ? '取消镜像' : '水平镜像'}
                </button>
                <button
                  type="button"
                  className="rounded-md bg-white/8 py-1.5 text-xs"
                  onClick={() => engine.updateSelected({ flipY: !selected.flipY })}
                >
                  {selected.flipY ? '取消翻转' : '垂直翻转'}
                </button>
              </div>
              <button
                type="button"
                className="w-full rounded-md bg-amber-400/20 py-1.5 text-xs text-amber-200"
                onClick={() => engine.setTool('cutout')}
              >
                删除背景（手动抠图）
              </button>
              {aiCutoutEnabled && (
                <button
                  type="button"
                  className="w-full rounded-md bg-sky-500/20 py-1.5 text-xs text-sky-200"
                  onClick={() => void engine.autoCutout()}
                >
                  一键自动抠图
                </button>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="rounded-md bg-white/8 py-1.5 text-xs" onClick={() => engine.setTool('crop')}>
                  裁剪图片
                </button>
                <button type="button" className="rounded-md bg-white/8 py-1.5 text-xs" onClick={() => engine.duplicateSelected()}>
                  复制图层
                </button>
              </div>
            </>
          )}

          {selected.type === 'text' && (
            <>
              <Field label="文本内容">
                <textarea
                  className="min-h-16 w-full rounded-md border border-white/10 bg-black/20 p-2 text-sm"
                  value={selected.text ?? ''}
                  onChange={(event) => engine.updateSelected({ text: event.target.value })}
                />
              </Field>
              <Field label="字体">
                <select
                  className="h-8 w-full rounded-md border border-white/10 bg-black/20 px-2 text-sm"
                  value={selected.fontFamily}
                  onChange={(event) => engine.updateSelected({ fontFamily: event.target.value })}
                >
                  {FONT_OPTIONS.map((font) => (
                    <option key={font.id} value={font.value}>
                      {font.label}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="字号">
                  <Num value={selected.fontSize ?? 40} min={8} max={240} onChange={(fontSize) => engine.updateSelected({ fontSize })} />
                </Field>
                <Field label="文字颜色">
                  <input
                    type="color"
                    className="h-8 w-full"
                    value={selected.fill ?? '#111827'}
                    onChange={(event) => engine.updateSelected({ fill: event.target.value })}
                  />
                </Field>
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  className={`flex-1 rounded py-1 text-xs ${selected.fontWeight === 'bold' ? 'bg-amber-400 text-zinc-900' : 'bg-white/8'}`}
                  onClick={() =>
                    engine.updateSelected({ fontWeight: selected.fontWeight === 'bold' ? 'normal' : 'bold' })
                  }
                >
                  粗体
                </button>
                <button
                  type="button"
                  className={`flex-1 rounded py-1 text-xs ${selected.fontStyle === 'italic' ? 'bg-amber-400 text-zinc-900' : 'bg-white/8'}`}
                  onClick={() =>
                    engine.updateSelected({ fontStyle: selected.fontStyle === 'italic' ? 'normal' : 'italic' })
                  }
                >
                  斜体
                </button>
                <button
                  type="button"
                  className={`flex-1 rounded py-1 text-xs ${selected.underline ? 'bg-amber-400 text-zinc-900' : 'bg-white/8'}`}
                  onClick={() => engine.updateSelected({ underline: !selected.underline })}
                >
                  下划线
                </button>
              </div>
              <div className="flex gap-1">
                {(['left', 'center', 'right'] as const).map((align) => (
                  <button
                    key={align}
                    type="button"
                    className={`flex-1 rounded py-1 text-xs ${selected.textAlign === align ? 'bg-amber-400 text-zinc-900' : 'bg-white/8'}`}
                    onClick={() => engine.updateSelected({ textAlign: align })}
                  >
                    {align === 'left' ? '左对齐' : align === 'center' ? '居中' : '右对齐'}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Field label="字间距">
                  <Num value={selected.charSpacing ?? 0} onChange={(charSpacing) => engine.updateSelected({ charSpacing })} />
                </Field>
                <Field label="行间距">
                  <Num
                    value={Number((selected.lineHeight ?? 1.16).toFixed(2))}
                    step={0.05}
                    min={0.8}
                    max={3}
                    onChange={(lineHeight) => engine.updateSelected({ lineHeight })}
                  />
                </Field>
                <Field label="描边颜色">
                  <input
                    type="color"
                    className="h-8 w-full"
                    value={selected.stroke ?? '#000000'}
                    onChange={(event) => engine.updateSelected({ stroke: event.target.value })}
                  />
                </Field>
                <Field label="描边宽度">
                  <Num value={selected.strokeWidth ?? 0} min={0} max={40} onChange={(strokeWidth) => engine.updateSelected({ strokeWidth })} />
                </Field>
                <Field label="阴影颜色">
                  <input
                    type="color"
                    className="h-8 w-full"
                    value={selected.shadowColor ?? '#000000'}
                    onChange={(event) => engine.updateSelected({ shadowColor: event.target.value })}
                  />
                </Field>
                <Field label="阴影模糊">
                  <Num value={selected.shadowBlur ?? 0} min={0} max={40} onChange={(shadowBlur) => engine.updateSelected({ shadowBlur })} />
                </Field>
              </div>
              <div className="text-[11px] text-slate-500">常用文案</div>
              <div className="flex flex-wrap gap-1">
                {TEXT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className="rounded-full bg-white/8 px-2 py-1 text-[11px]"
                    onClick={() => engine.addTextPreset(preset.id)}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className="rounded-md bg-white/8 py-1.5 text-xs"
              onClick={() => engine.setLocked(selected.id, !selected.locked)}
            >
              {selected.locked ? '解锁' : '锁定'}
            </button>
            <button type="button" className="rounded-md bg-red-500/20 py-1.5 text-xs text-red-200" onClick={() => engine.deleteSelected()}>
              删除
            </button>
          </div>
        </section>
      ) : (
        <div className="text-xs text-slate-500">未选中对象，下面是画布设置。</div>
      )}

      <section className="space-y-3 border-t border-white/8 pt-3">
        <div className="text-xs font-semibold text-slate-400">画布设置</div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="画布宽度">
            <Num value={canvasWidth} min={100} max={4096} onChange={(width) => engine.setCanvasSize(width, canvasHeight)} />
          </Field>
          <Field label="画布高度">
            <Num value={canvasHeight} min={100} max={4096} onChange={(height) => engine.setCanvasSize(canvasWidth, height)} />
          </Field>
        </div>
        <Field label="背景颜色">
          <input
            type="color"
            className="h-8 w-full"
            value={background.color}
            onChange={(event) => engine.setBackgroundColor(event.target.value)}
          />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="渐变起点">
            <input
              type="color"
              className="h-8 w-full"
              value={background.gradientFrom}
              onChange={(event) => engine.setGradientBackground(event.target.value, background.gradientTo, background.gradientDirection)}
            />
          </Field>
          <Field label="渐变终点">
            <input
              type="color"
              className="h-8 w-full"
              value={background.gradientTo}
              onChange={(event) => engine.setGradientBackground(background.gradientFrom, event.target.value, background.gradientDirection)}
            />
          </Field>
        </div>
        <div className="flex gap-1">
          {([
            ['vertical', '纵向'],
            ['horizontal', '横向'],
            ['diagonal', '斜向'],
          ] as const).map(([dir, label]) => (
            <button
              key={dir}
              type="button"
              className="flex-1 rounded bg-white/8 py-1 text-[11px]"
              onClick={() => engine.setGradientBackground(undefined, undefined, dir)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="rounded-md bg-white/8 py-1.5 text-xs" onClick={() => engine.pickBackgroundImage()}>
            上传背景图片
          </button>
          <button type="button" className="rounded-md bg-white/8 py-1.5 text-xs" onClick={() => engine.setTransparentBackground()}>
            透明背景
          </button>
          <button type="button" className="rounded-md bg-white/8 py-1.5 text-xs" onClick={() => engine.removeBackground()}>
            删除背景
          </button>
          <button type="button" className="rounded-md bg-white/8 py-1.5 text-xs" disabled>
            背景图已锁定
          </button>
        </div>
        <div className="text-[11px] text-slate-500">常用比例模板</div>
        <div className="grid grid-cols-2 gap-1">
          {CANVAS_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="rounded-md bg-white/8 px-2 py-1.5 text-left text-[11px] leading-tight"
              onClick={() => engine.newCanvas(preset.width, preset.height)}
            >
              <div>{preset.name}</div>
              <div className="text-slate-500">
                {preset.width}×{preset.height}
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
