export function createId(prefix = 'obj'): string {
  return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatTimestamp(date = new Date()): string {
  return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}_${pad2(date.getHours())}${pad2(date.getMinutes())}${pad2(date.getSeconds())}`;
}

export function sanitizeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, '_').trim() || '商品';
}

export function defaultExportName(productName: string, ext: string): string {
  return `${sanitizeFileName(productName)}_主图_${formatTimestamp()}.${ext}`;
}
