import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { ProjectListItem } from '../types/editor';

interface ProjectRecord {
  id: string;
  name: string;
  width: number;
  height: number;
  json: unknown;
  thumbnail: Blob | null;
  createdAt: number;
  updatedAt: number;
}

interface AssetRecord {
  id: string;
  projectId: string;
  blob: Blob;
}

interface EditorDB extends DBSchema {
  projects: {
    key: string;
    value: ProjectRecord;
  };
  assets: {
    key: string;
    value: AssetRecord;
  };
}

const DB_NAME = 'ecom-image-studio';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<EditorDB>> | null = null;

function getDb(): Promise<IDBPDatabase<EditorDB>> {
  if (!dbPromise) {
    dbPromise = openDB<EditorDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('projects')) {
          db.createObjectStore('projects', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('assets')) {
          db.createObjectStore('assets', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function saveProjectRecord(
  project: ProjectRecord,
  assets: AssetRecord[],
): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['projects', 'assets'], 'readwrite');
  await tx.objectStore('projects').put(project);
  const existing = await tx.objectStore('assets').getAll();
  for (const item of existing) {
    if (item.projectId === project.id) {
      await tx.objectStore('assets').delete(item.id);
    }
  }
  for (const asset of assets) {
    await tx.objectStore('assets').put(asset);
  }
  await tx.done;
}

export async function loadProjectRecord(
  id: string,
): Promise<{ project: ProjectRecord; assets: AssetRecord[] } | null> {
  const db = await getDb();
  const project = await db.get('projects', id);
  if (!project) return null;
  const allAssets = await db.getAll('assets');
  return {
    project,
    assets: allAssets.filter((item) => item.projectId === id),
  };
}

export async function listProjectRecords(): Promise<ProjectListItem[]> {
  const db = await getDb();
  const projects = await db.getAll('projects');
  return projects
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((item) => ({
      id: item.id,
      name: item.name,
      width: item.width,
      height: item.height,
      updatedAt: item.updatedAt,
      thumbnailUrl: item.thumbnail ? URL.createObjectURL(item.thumbnail) : undefined,
    }));
}

export async function deleteProjectRecord(id: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['projects', 'assets'], 'readwrite');
  await tx.objectStore('projects').delete(id);
  const existing = await tx.objectStore('assets').getAll();
  for (const item of existing) {
    if (item.projectId === id) {
      await tx.objectStore('assets').delete(item.id);
    }
  }
  await tx.done;
}

export type { ProjectRecord, AssetRecord };
