import type { Canvas } from 'fabric';
import { EXTRA_PROPS } from '../types/editor';

interface Snapshot {
  json: string;
  width: number;
  height: number;
}

export class HistoryManager {
  private snapshots: Snapshot[] = [];
  private index = -1;
  private locked = false;
  private readonly max = 40;

  lock(): void {
    this.locked = true;
  }

  unlock(): void {
    this.locked = false;
  }

  get canUndo(): boolean {
    return this.index > 0;
  }

  get canRedo(): boolean {
    return this.index >= 0 && this.index < this.snapshots.length - 1;
  }

  capture(canvas: Canvas): void {
    if (this.locked) return;
    const snapshot: Snapshot = {
      json: JSON.stringify(canvas.toObject([...EXTRA_PROPS])),
      width: canvas.getWidth(),
      height: canvas.getHeight(),
    };
    if (snapshot.json === this.snapshots[this.index]?.json) return;
    this.snapshots = this.snapshots.slice(0, this.index + 1);
    this.snapshots.push(snapshot);
    if (this.snapshots.length > this.max) {
      this.snapshots.shift();
    }
    this.index = this.snapshots.length - 1;
  }

  current(): Snapshot | null {
    return this.snapshots[this.index] ?? null;
  }

  undo(): Snapshot | null {
    if (!this.canUndo) return null;
    this.index -= 1;
    return this.snapshots[this.index] ?? null;
  }

  redo(): Snapshot | null {
    if (!this.canRedo) return null;
    this.index += 1;
    return this.snapshots[this.index] ?? null;
  }

  reset(): void {
    this.snapshots = [];
    this.index = -1;
  }
}
