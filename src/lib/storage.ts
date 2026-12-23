import { PartyRoom, PhotoItem } from '../types';
import { formatRetroDate, makeSampleDataUrl } from './filters';

const DB_NAME = 'pictogether_db';
const DB_VERSION = 1;
const STORE_ROOMS = 'rooms';
const STORE_PHOTOS = 'photos';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ROOMS)) {
        db.createObjectStore(STORE_ROOMS, { keyPath: 'code' });
      }
      if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
        const store = db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
        store.createIndex('roomCode', 'roomCode', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAllRooms(): Promise<PartyRoom[]> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_ROOMS, 'readonly');
      const req = tx.objectStore(STORE_ROOMS).getAll();
      req.onsuccess = () => resolve((req.result as PartyRoom[]).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveRoom(room: PartyRoom): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ROOMS, 'readwrite');
    tx.objectStore(STORE_ROOMS).put(room);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getPhotosByRoom(roomCode: string): Promise<PhotoItem[]> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PHOTOS, 'readonly');
      const idx = tx.objectStore(STORE_PHOTOS).index('roomCode');
      const req = idx.getAll(roomCode);
      req.onsuccess = () => resolve((req.result as PhotoItem[]).sort((a, b) => b.capturedAt.localeCompare(a.capturedAt)));
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function savePhoto(photo: PhotoItem): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PHOTOS, 'readwrite');
    tx.objectStore(STORE_PHOTOS).put(photo);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deletePhoto(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PHOTOS, 'readwrite');
    tx.objectStore(STORE_PHOTOS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearLocalData(): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_ROOMS, STORE_PHOTOS], 'readwrite');
      tx.objectStore(STORE_ROOMS).clear();
      tx.objectStore(STORE_PHOTOS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore if IndexedDB is unavailable
  }
}

export async function seedInitialDemo(): Promise<{ room: PartyRoom; photos: PhotoItem[] }> {
  const rooms = await getAllRooms();
  const existing = rooms.find((r) => r.code === 'KOTA26');
  if (existing) {
    const photos = await getPhotosByRoom('KOTA26');
    return { room: existing, photos };
  }

  const now = new Date();
  const expires = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  const room: PartyRoom = {
    id: 'room-kota26',
    code: 'KOTA26',
    title: 'Kota Lama 2026',
    pin: '',
    mode: 'instant',
    presetId: 'ccd2005',
    maxShotsPerUser: 24,
    isRevealed: true,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
  };
  await saveRoom(room);

  const label = formatRetroDate(now);
  const seedPhotos: PhotoItem[] = [
    {
      id: 'seed-1',
      roomCode: 'KOTA26',
      author: 'Naya',
      filterId: 'ccd2005',
      dataUrl: makeSampleDataUrl('#F9D89C', '#DF611C', '#3B1E1A', label, 0.72, 0.34),
      likes: 9,
      likedByMe: true,
      synced: true,
      timestampLabel: label,
      capturedAt: new Date(now.getTime() - 60000 * 18).toISOString(),
    },
    {
      id: 'seed-2',
      roomCode: 'KOTA26',
      author: 'Haru',
      filterId: 'fuji400',
      dataUrl: makeSampleDataUrl('#B7D4C9', '#5A7B6D', '#1E2D29', label, 0.32, 0.3),
      likes: 12,
      likedByMe: true,
      synced: true,
      timestampLabel: label,
      capturedAt: new Date(now.getTime() - 60000 * 14).toISOString(),
    },
    {
      id: 'seed-3',
      roomCode: 'KOTA26',
      author: 'Raka',
      filterId: 'y2kwarm',
      dataUrl: makeSampleDataUrl('#F2A818', '#A3421B', '#261A15', label, 0.55, 0.42),
      likes: 7,
      likedByMe: false,
      synced: true,
      timestampLabel: label,
      capturedAt: new Date(now.getTime() - 60000 * 9).toISOString(),
    },
    {
      id: 'seed-4',
      roomCode: 'KOTA26',
      author: 'Naya',
      filterId: 'ccd2005',
      dataUrl: makeSampleDataUrl('#E5C5C1', '#9E5462', '#2E181E', label, 0.68, 0.28),
      likes: 11,
      likedByMe: false,
      synced: true,
      timestampLabel: label,
      capturedAt: new Date(now.getTime() - 60000 * 4).toISOString(),
    },
  ];

  for (const p of seedPhotos) {
    await savePhoto(p);
  }
  return { room, photos: seedPhotos };
}

export function generateRoomCode(prefix = 'PIC'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 3; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix.slice(0, 3).toUpperCase()}${suffix}`;
}
