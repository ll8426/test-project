import type { CanvasPreset } from '../types/editor';

export const CANVAS_PRESETS: CanvasPreset[] = [
  { id: 'pdd', name: '拼多多主图', width: 800, height: 800 },
  { id: 'detail', name: '电商详情图', width: 750, height: 1000 },
  { id: 'phone', name: '手机海报', width: 1080, height: 1920 },
  { id: 'cover', name: '视频封面', width: 1080, height: 1920 },
  { id: 'landscape', name: '横版海报', width: 1920, height: 1080 },
  { id: 'square', name: '正方形海报', width: 1080, height: 1080 },
];

export const TEXT_PRESETS = [
  { id: 'today', name: '今日特价', text: '今日特价', fill: '#ffffff', stroke: '#9f1239', fontSize: 48, bg: '#e11d48' },
  { id: 'limited', name: '限时优惠', text: '限时优惠', fill: '#fff7ed', stroke: '#9a3412', fontSize: 44, bg: '#ea580c' },
  { id: 'bogo', name: '买一送一', text: '买一送一', fill: '#ffffff', stroke: '#1e3a8a', fontSize: 44, bg: '#2563eb' },
  { id: 'pack', name: '独立包装', text: '独立包装', fill: '#14532d', stroke: '', fontSize: 36, bg: '#bbf7d0' },
  { id: 'portable', name: '方便携带', text: '方便携带', fill: '#1e3a8a', stroke: '', fontSize: 36, bg: '#dbeafe' },
  { id: 'new', name: '新品上市', text: '新品上市', fill: '#ffffff', stroke: '#083344', fontSize: 42, bg: '#0f766e' },
  { id: 'hot', name: '爆款推荐', text: '爆款推荐', fill: '#fffbeb', stroke: '#7c2d12', fontSize: 42, bg: '#f59e0b' },
  { id: 'title', name: '商品标题', text: '商品标题写在这里', fill: '#111827', stroke: '', fontSize: 40, bg: '' },
  { id: 'point', name: '卖点文案', text: '核心卖点 · 品质保证', fill: '#374151', stroke: '', fontSize: 28, bg: '' },
  { id: 'price', name: '价格标签', text: '¥99.00', fill: '#e11d48', stroke: '', fontSize: 56, bg: '' },
  { id: 'tag', name: '优惠标签', text: '满99减20', fill: '#ffffff', stroke: '', fontSize: 24, bg: '#ef4444' },
] as const;

export const POSTER_TEMPLATES = [
  {
    id: 'white-main',
    name: '商品白底主图',
    description: '纯白背景，商品居中，适合平台主图',
    presetId: 'pdd',
  },
  {
    id: 'selling-point',
    name: '商品卖点海报',
    description: '顶部卖点标题 + 居中商品 + 底部说明',
    presetId: 'square',
  },
  {
    id: 'promo-price',
    name: '促销价格海报',
    description: '醒目价格与优惠标签',
    presetId: 'pdd',
  },
  {
    id: 'center-show',
    name: '产品居中展示',
    description: '柔和渐变背景，产品居中',
    presetId: 'pdd',
  },
  {
    id: 'with-copy',
    name: '产品加文字介绍',
    description: '上图下文，适合详情头图',
    presetId: 'detail',
  },
  {
    id: 'with-badge',
    name: '产品加优惠标签',
    description: '商品图叠加促销贴纸',
    presetId: 'pdd',
  },
] as const;

export function findPreset(id: string): CanvasPreset | undefined {
  return CANVAS_PRESETS.find((item) => item.id === id);
}
