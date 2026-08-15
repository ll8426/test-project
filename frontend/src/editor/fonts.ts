export const FONT_STACK =
  '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", "Source Han Sans SC", sans-serif';

export const FONT_OPTIONS = [
  { id: 'noto', label: '思源黑体', value: '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif' },
  { id: 'serif', label: '思源宋体', value: '"Noto Serif SC", "Songti SC", serif' },
  { id: 'you', label: '站酷黄油体', value: '"ZCOOL QingKe HuangYou", "Noto Sans SC", sans-serif' },
  { id: 'kuaile', label: '站酷快乐体', value: '"ZCOOL KuaiLe", "Noto Sans SC", sans-serif' },
  { id: 'xiaowei', label: '站酷小薇', value: '"ZCOOL XiaoWei", "Noto Serif SC", serif' },
  { id: 'mashan', label: '马善政楷书', value: '"Ma Shan Zheng", "KaiTi", cursive' },
  { id: 'system', label: '系统黑体', value: '"PingFang SC", "Microsoft YaHei", sans-serif' },
] as const;

export const DEFAULT_FONT = FONT_OPTIONS[0].value;
