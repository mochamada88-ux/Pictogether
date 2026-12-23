import { useEffect, useState } from 'react';
import { FilterId, PartyRoom, PhotoItem, RoomMode, ScreenId } from './types';
import { formatRetroDate } from './lib/filters';
import {
  clearLocalData,
  deletePhoto,
  generateRoomCode,
  getAllRooms,
  getPhotosByRoom,
  savePhoto,
  saveRoom,
  seedInitialDemo,
} from './lib/storage';
import {
  deletePhotoFromCloud,
  fetchPhotosFromCloud,
  fetchRoomFromCloud,
  isSupabaseConfigured,
  revealRoomInCloud,
  subscribeRoomPhotos,
  unsubscribeChannel,
  updatePhotoLikesInCloud,
  uploadPhotoToCloud,
  upsertRoomToCloud,
} from './lib/supabase';
import { hasDriveToken, uploadDataUrlToDrive } from './lib/googleDrive';
import { HomeScreen } from './components/HomeScreen';
import { CameraScreen } from './components/CameraScreen';
import { PartyRoomScreen } from './components/PartyRoomScreen';
import { GalleryScreen } from './components/GalleryScreen';
import { CollageScreen } from './components/CollageScreen';
import { InviteModal } from './components/InviteModal';

export default function App() {
  const [screen, setScreen] = useState<ScreenId>('home');
  const [collageBack, setCollageBack] = useState<ScreenId>('gallery');
  const [showInvite, setShowInvite] = useState(false);
  const [partyTab, setPartyTab] = useState<'create' | 'join'>('create');
  const [activeRoom, setActiveRoom] = useState<PartyRoom | null>(null);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [nickname, setNickname] = useState<string>('');
  const [toast, setToast] = useState<string>('');

  const navigate = (next: ScreenId) => {
    if (next === 'collage' && screen !== 'collage') {
      setCollageBack(screen);
    }
    setScreen(next);
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2600);
  };

  useEffect(() => {
    async function init() {
      // Clear previous local session data on every fresh open/reload
      localStorage.removeItem('pt_nickname');
      await clearLocalData();

      const { room: demoRoom, photos: demoPhotos } = await seedInitialDemo();
      const params = new URLSearchParams(window.location.search);
      const codeFromUrl = params.get('room')?.toUpperCase();

      if (codeFromUrl) {
        // Try Supabase first if configured
        if (isSupabaseConfigured()) {
          const cloudRoom = await fetchRoomFromCloud(codeFromUrl);
          if (cloudRoom) {
            await saveRoom(cloudRoom);
            const cloudPhotos = await fetchPhotosFromCloud(cloudRoom.code);
            setActiveRoom(cloudRoom);
            setPhotos(cloudPhotos);
            setSelectedIds(cloudPhotos.slice(0, 4).map((p) => p.id));
            setPartyTab('join');
            setScreen('party');
            return;
          }
        }
        // Fallback local room lookup
        const all = await getAllRooms();
        const found = all.find((r) => r.code === codeFromUrl);
        if (found) {
          setActiveRoom(found);
          setPhotos(await getPhotosByRoom(found.code));
          setPartyTab('join');
          setScreen('party');
          return;
        }
      }

      setActiveRoom(demoRoom);
      if (isSupabaseConfigured()) {
        const cloudPhotos = await fetchPhotosFromCloud(demoRoom.code);
        if (cloudPhotos.length > 0) {
          setPhotos(cloudPhotos);
          setSelectedIds(cloudPhotos.slice(0, 4).map((p) => p.id));
          return;
        }
      }
      setPhotos(demoPhotos);
      setSelectedIds(demoPhotos.slice(0, 3).map((p) => p.id));
    }
    void init();
  }, []);

  // Live Supabase Realtime subscription for the active room
  useEffect(() => {
    if (!activeRoom || !isSupabaseConfigured()) return;
    const channel = subscribeRoomPhotos(activeRoom.code, {
      onInsert: (incoming) => {
        setPhotos((prev) => (prev.some((p) => p.id === incoming.id) ? prev : [incoming, ...prev]));
      },
      onUpdate: (updated) => {
        setPhotos((prev) =>
          prev.map((p) => (p.id === updated.id ? { ...p, likes: updated.likes } : p))
        );
      },
      onDelete: (deletedId) => {
        setPhotos((prev) => prev.filter((p) => p.id !== deletedId));
        setSelectedIds((prev) => prev.filter((id) => id !== deletedId));
      },
      onRoomReveal: () => {
        setActiveRoom((prev) => (prev ? { ...prev, isRevealed: true } : prev));
        showToast('Host membuka Film Roll! Semua foto terlihat.');
      },
    });
    return () => unsubscribeChannel(channel);
  }, [activeRoom?.code]);

  // Auto-sync queued offline photos to Supabase when browser comes back online
  useEffect(() => {
    const syncPending = async () => {
      if (!isSupabaseConfigured() || !navigator.onLine || !activeRoom) return;
      const pending = photos.filter((p) => !p.synced);
      for (const p of pending) {
        try {
          const uploaded = await uploadPhotoToCloud(p);
          await savePhoto(uploaded);
          setPhotos((prev) => prev.map((x) => (x.id === p.id ? uploaded : x)));
        } catch {
          // keep queued
        }
      }
    };
    window.addEventListener('online', syncPending);
    return () => window.removeEventListener('online', syncPending);
  }, [photos, activeRoom]);

  useEffect(() => {
    // intentionally do not persist nickname across reloads
  }, [nickname]);

  const handleCapture = async (dataUrl: string, filterId: FilterId) => {
    if (!activeRoom) return;
    const now = new Date();
    let photo: PhotoItem = {
      id: `pt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      roomCode: activeRoom.code,
      author: nickname.trim() || 'Guest',
      filterId,
      dataUrl,
      likes: 0,
      likedByMe: false,
      synced: !isSupabaseConfigured(),
      timestampLabel: formatRetroDate(now),
      capturedAt: now.toISOString(),
    };

    // 1. Upload to Supabase Cloud Storage + DB if configured & online
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        await upsertRoomToCloud(activeRoom);
        photo = await uploadPhotoToCloud(photo);
      } catch (err) {
        photo.synced = false;
        const msg = err instanceof Error ? err.message : 'Upload gagal';
        showToast(`Gagal sync: ${msg.slice(0, 42)}`);
      }
    }

    // 2. Optional backup to Google Drive if host connected Drive
    if (activeRoom.driveFolderId && hasDriveToken() && navigator.onLine) {
      try {
        const driveId = await uploadDataUrlToDrive(
          dataUrl,
          `${activeRoom.code}_${photo.author}_${Date.now()}.jpg`,
          activeRoom.driveFolderId
        );
        photo.driveFileId = driveId;
      } catch {
        // ignore optional drive error
      }
    }

    await savePhoto(photo);
    setPhotos((prev) => (prev.some((p) => p.id === photo.id) ? prev : [photo, ...prev]));
    setSelectedIds((prev) => [photo.id, ...prev].slice(0, 4));

    if (isSupabaseConfigured()) {
      showToast(photo.synced ? 'Tersinkron ke Supabase Cloud!' : 'Offline: masuk antrean lokal.');
    } else {
      showToast('Foto tersimpan lokal (IndexedDB)!');
    }
  };

  const handleCreateRoom = async (
    title: string,
    pin: string,
    mode: RoomMode,
    presetId: FilterId,
    drive?: { folderId: string; folderUrl: string }
  ) => {
    const now = new Date();
    const code = generateRoomCode(title.replace(/\s+/g, '') || 'PIC');
    const room: PartyRoom = {
      id: `room-${Date.now()}`,
      code,
      title,
      pin,
      mode,
      presetId,
      maxShotsPerUser: 24,
      isRevealed: mode === 'instant',
      driveFolderId: drive?.folderId,
      driveFolderUrl: drive?.folderUrl,
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString(),
    };
    await saveRoom(room);
    if (isSupabaseConfigured() && navigator.onLine) {
      try {
        await upsertRoomToCloud(room);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal simpan room';
        showToast(`Cloud error: ${msg.slice(0, 40)}`);
      }
    }
    setActiveRoom(room);
    setPhotos([]);
    setSelectedIds([]);
    if (!isSupabaseConfigured()) {
      showToast(`Room ${code} dibuat (Lokal saja — .env belum diisi)`);
    } else {
      showToast(`Room ${code} siap dipakai!`);
    }
  };

  const handleRefreshGallery = async () => {
    if (!activeRoom || !isSupabaseConfigured() || !navigator.onLine) return;
    const cloudPhotos = await fetchPhotosFromCloud(activeRoom.code);
    setPhotos(cloudPhotos);
    showToast(`Galeri diperbarui (${cloudPhotos.length} foto)`);
  };

  // Auto-refresh from Supabase whenever user opens Gallery, returns to tab, or every 4s in Gallery
  useEffect(() => {
    if (!activeRoom || !isSupabaseConfigured() || !navigator.onLine) return;
    if (screen !== 'gallery' && screen !== 'camera') return;

    let cancelled = false;
    const syncFromCloud = async () => {
      try {
        const cloudPhotos = await fetchPhotosFromCloud(activeRoom.code);
        if (cancelled) return;
        setPhotos((prev) => {
          const likedMap = new Map(prev.map((p) => [p.id, p.likedByMe]));
          const merged = cloudPhotos.map((cp) => ({
            ...cp,
            likedByMe: likedMap.get(cp.id) ?? false,
          }));
          // Keep unsynced local offline photos so nothing is ever lost
          const unsyncedLocal = prev.filter((p) => !p.synced && !merged.some((m) => m.id === p.id));
          return [...unsyncedLocal, ...merged];
        });
      } catch {
        // ignore transient network errors
      }
    };

    void syncFromCloud();
    const intervalId = window.setInterval(() => void syncFromCloud(), 4000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void syncFromCloud();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [screen, activeRoom?.code]);

  const handleJoinRoom = async (code: string, pin: string): Promise<string | null> => {
    let found: PartyRoom | null = null;
    if (isSupabaseConfigured() && navigator.onLine) {
      found = await fetchRoomFromCloud(code);
    }
    if (!found) {
      const all = await getAllRooms();
      found = all.find((r) => r.code === code) || null;
    }
    if (!found) {
      return `Room "${code}" tidak ditemukan.`;
    }
    if (found.pin && found.pin !== pin) {
      return 'PIN room salah, coba lagi.';
    }
    await saveRoom(found);
    setActiveRoom(found);
    const list =
      isSupabaseConfigured() && navigator.onLine
        ? await fetchPhotosFromCloud(found.code)
        : await getPhotosByRoom(found.code);
    setPhotos(list);
    setSelectedIds(list.slice(0, 4).map((p) => p.id));
    showToast(`Bergabung ke ${found.title}!`);
    return null;
  };

  const handleToggleLike = async (id: string) => {
    let updatedLikes = 0;
    const next = photos.map((p) => {
      if (p.id !== id) return p;
      updatedLikes = p.likedByMe ? Math.max(0, p.likes - 1) : p.likes + 1;
      return { ...p, likedByMe: !p.likedByMe, likes: updatedLikes };
    });
    setPhotos(next);
    const target = next.find((p) => p.id === id);
    if (target) {
      await savePhoto(target);
      if (isSupabaseConfigured() && navigator.onLine) {
        await updatePhotoLikesInCloud(id, updatedLikes).catch(() => undefined);
      }
    }
  };

  const handleDelete = async (id: string) => {
    const target = photos.find((p) => p.id === id);
    await deletePhoto(id);
    if (isSupabaseConfigured() && navigator.onLine) {
      await deletePhotoFromCloud(id, target?.storagePath).catch(() => undefined);
    }
    setPhotos((prev) => prev.filter((p) => p.id !== id));
    setSelectedIds((prev) => prev.filter((sid) => sid !== id));
    showToast('Foto dihapus.');
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(-4)
    );
  };

  const handleRevealRoll = async () => {
    if (!activeRoom) return;
    const updated = { ...activeRoom, isRevealed: true };
    await saveRoom(updated);
    if (isSupabaseConfigured() && navigator.onLine) {
      await revealRoomInCloud(activeRoom.code).catch(() => undefined);
    }
    setActiveRoom(updated);
    showToast('Roll terbuka! Semua foto siap dilihat.');
  };

  if (!activeRoom) {
    return (
      <div className="app-backdrop">
        <div className="app-shell" style={{ alignItems: 'center', justifyContent: 'center' }}>
          <span className="mono" style={{ color: 'var(--pt-cream-500)', fontSize: 13 }}>
            Memuat Pictogether...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="app-backdrop">
      <main className={`app-shell ${screen === 'camera' ? 'camera-mode' : ''}`}>
        {screen === 'home' && (
          <HomeScreen
            activeRoom={activeRoom}
            photoCount={photos.length}
            onNavigate={navigate}
            onOpenPartyMode={(tab) => {
              setPartyTab(tab);
              navigate('party');
            }}
          />
        )}

        {screen === 'camera' && (
          <CameraScreen
            activeRoom={activeRoom}
            nickname={nickname}
            photos={photos}
            onCapture={handleCapture}
            onOpenInvite={() => setShowInvite(true)}
            onNavigate={navigate}
          />
        )}

        {screen === 'party' && (
          <PartyRoomScreen
            initialTab={partyTab}
            activeRoom={activeRoom}
            nickname={nickname}
            onUpdateNickname={setNickname}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onNavigate={navigate}
          />
        )}

        {screen === 'gallery' && (
          <GalleryScreen
            activeRoom={activeRoom}
            photos={photos}
            selectedIds={selectedIds}
            onToggleSelect={handleToggleSelect}
            onToggleLike={handleToggleLike}
            onDelete={handleDelete}
            onRevealRoll={() => void handleRevealRoll()}
            onRefresh={handleRefreshGallery}
            onOpenInvite={() => setShowInvite(true)}
            onNavigate={navigate}
          />
        )}

        {screen === 'collage' && (
          <CollageScreen
            activeRoom={activeRoom}
            photos={photos}
            selectedIds={selectedIds}
            onBack={() => navigate(collageBack)}
          />
        )}

        {showInvite && activeRoom && (
          <InviteModal room={activeRoom} onClose={() => setShowInvite(false)} />
        )}

        {toast && (
          <div
            className="mono"
            style={{
              position: 'absolute',
              top: 16,
              left: '50%',
              transform: 'translateX(-50%)',
              background: '#1A1513',
              border: '1.5px solid var(--pt-amber-500)',
              color: 'var(--pt-cream-500)',
              padding: '8px 14px',
              borderRadius: 999,
              fontSize: 11,
              fontWeight: 700,
              whiteSpace: 'nowrap',
              zIndex: 50,
              boxShadow: '0 10px 28px rgba(0,0,0,0.45)',
            }}
          >
            {toast}
          </div>
        )}
      </main>
    </div>
  );
}
