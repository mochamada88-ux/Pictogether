import { useMemo, useState } from 'react';
import JSZip from 'jszip';
import { ArrowLeft, Heart, Trash2, Check, Download, LayoutGrid, Eye, RefreshCw, QrCode } from 'lucide-react';
import { PartyRoom, PhotoItem, ScreenId } from '../types';
import { isSupabaseConfigured } from '../lib/supabase';

interface Props {
  activeRoom: PartyRoom;
  photos: PhotoItem[];
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onToggleLike: (id: string) => void;
  onDelete: (id: string) => void;
  onRevealRoll: () => void;
  onRefresh: () => Promise<void>;
  onOpenInvite: () => void;
  onNavigate: (screen: ScreenId) => void;
}

export function GalleryScreen({
  activeRoom,
  photos,
  selectedIds,
  onToggleSelect,
  onToggleLike,
  onDelete,
  onRevealRoll,
  onRefresh,
  onOpenInvite,
  onNavigate,
}: Props) {
  const [filter, setFilter] = useState<string>('all');
  const [zipping, setZipping] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const authors = useMemo(() => [...new Set(photos.map((p) => p.author))], [photos]);

  const visiblePhotos = useMemo(() => {
    if (filter === 'fav') return photos.filter((p) => p.likedByMe || p.likes >= 9);
    if (filter.startsWith('@')) return photos.filter((p) => p.author === filter.slice(1));
    return photos;
  }, [photos, filter]);

  const handleExportZip = async () => {
    const target = selectedIds.length > 0 ? photos.filter((p) => selectedIds.includes(p.id)) : photos;
    if (target.length === 0) return;
    setZipping(true);
    try {
      const zip = new JSZip();
      for (let i = 0; i < target.length; i++) {
        const p = target[i];
        const res = await fetch(p.dataUrl);
        const blob = await res.blob();
        zip.file(`${activeRoom.code}_${i + 1}_${p.author}.jpg`, blob);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Pictogether_${activeRoom.code}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setZipping(false);
    }
  };

  const pendingCount = photos.filter((p) => !p.synced).length;
  const locked = activeRoom.mode === 'film_roll' && !activeRoom.isRevealed;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      <div className="scroll-area" style={{ padding: '18px 20px 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Header */}
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button className="cam-icon-btn" title="Kembali ke Kamera" onClick={() => onNavigate('camera')}>
              <ArrowLeft size={18} />
            </button>
            <div>
              <h1 style={{ margin: 0, fontSize: 19, fontWeight: 800, color: 'var(--pt-cream-500)' }}>
                {activeRoom.title}
              </h1>
              <div style={{ fontSize: 11, color: 'var(--pt-sand-400)' }}>
                {photos.length} Foto · {authors.length || 1} Peserta · {activeRoom.code}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              className="cam-icon-btn"
              title="Undang Teman (QR Code)"
              onClick={onOpenInvite}
              style={{ width: 32, height: 32 }}
            >
              <QrCode size={14} />
            </button>
            {isSupabaseConfigured() && (
              <button
                className="cam-icon-btn"
                title="Refresh Galeri Cloud"
                onClick={() => void handleRefresh()}
                style={{ width: 32, height: 32 }}
              >
                <RefreshCw size={14} style={{ opacity: refreshing ? 0.5 : 1 }} />
              </button>
            )}
            <span className={`pill ${!isSupabaseConfigured() || pendingCount > 0 ? 'pill-amber' : 'pill-green'}`}>
              {!isSupabaseConfigured()
                ? 'LOKAL'
                : pendingCount > 0
                  ? `QUEUE (${pendingCount})`
                  : '● CLOUD'}
            </span>
          </div>
        </header>

        {/* Film Roll Reveal Banner */}
        {locked && (
          <div
            style={{
              padding: 14,
              borderRadius: 14,
              background: 'var(--pt-charcoal-900)',
              border: '1.5px solid var(--pt-amber-500)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--pt-amber-500)' }}>
                Film Roll Masih Terkunci
              </div>
              <div style={{ fontSize: 11, color: 'var(--pt-sand-400)' }}>
                Klik Reveal untuk membuka {photos.length} foto serentak.
              </div>
            </div>
            <button className="btn btn-primary btn-md" style={{ width: 'auto' }} onClick={onRevealRoll}>
              <Eye size={15} /> Reveal
            </button>
          </div>
        )}

        {/* Filter Chips */}
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 2 }}>
          {[{ id: 'all', label: `Semua (${photos.length})` }, { id: 'fav', label: '★ Favorit' }, ...authors.map((a) => ({ id: `@${a}`, label: `@${a}` }))].map((c) => {
            const active = filter === c.id;
            return (
              <button
                key={c.id}
                onClick={() => setFilter(c.id)}
                style={{
                  flexShrink: 0,
                  padding: '6px 12px',
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: active ? '1px solid var(--pt-amber-500)' : '1px solid rgba(107, 94, 87, 0.45)',
                  background: active ? 'var(--pt-amber-500)' : 'var(--pt-charcoal-900)',
                  color: active ? 'var(--pt-espresso-900)' : 'var(--pt-sand-200)',
                }}
              >
                {c.label}
              </button>
            );
          })}
        </div>

        {/* 2-Col Photo Grid */}
        {visiblePhotos.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--pt-sand-400)', fontSize: 13 }}>
            Belum ada foto di filter ini. Yuk jepret dulu dari kamera!
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {visiblePhotos.map((p) => {
              const selected = selectedIds.includes(p.id);
              return (
                <div
                  key={p.id}
                  style={{
                    background: 'var(--pt-charcoal-900)',
                    border: selected ? '2px solid var(--pt-amber-500)' : '1px solid rgba(107, 94, 87, 0.4)',
                    borderRadius: 14,
                    padding: 8,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div
                    onClick={() => onToggleSelect(p.id)}
                    style={{
                      position: 'relative',
                      aspectRatio: '3 / 4',
                      borderRadius: 8,
                      overflow: 'hidden',
                      cursor: 'pointer',
                      background: 'var(--pt-charcoal-950)',
                    }}
                  >
                    <img
                      src={p.dataUrl}
                      alt={`Foto oleh ${p.author}`}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        filter: locked ? 'blur(18px) brightness(0.6)' : 'none',
                      }}
                    />
                    {selected && (
                      <span
                        style={{
                          position: 'absolute',
                          top: 8,
                          left: 8,
                          width: 22,
                          height: 22,
                          borderRadius: 999,
                          background: 'var(--pt-amber-500)',
                          color: 'var(--pt-espresso-900)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Check size={13} strokeWidth={3} />
                      </span>
                    )}
                    <button
                      onClick={(e) => { e.stopPropagation(); onDelete(p.id); }}
                      title="Hapus foto"
                      style={{
                        position: 'absolute',
                        top: 8,
                        right: 8,
                        width: 26,
                        height: 26,
                        borderRadius: 999,
                        background: 'rgba(26, 21, 19, 0.72)',
                        border: 'none',
                        color: 'var(--pt-sand-200)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--pt-cream-500)' }}>
                      @{p.author}
                    </span>
                    <button
                      onClick={() => onToggleLike(p.id)}
                      className="mono"
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 11,
                        fontWeight: 700,
                        color: p.likedByMe ? 'var(--pt-orange-500)' : 'var(--pt-sand-400)',
                        cursor: 'pointer',
                      }}
                    >
                      <Heart size={12} fill={p.likedByMe ? '#DF611C' : 'none'} /> {p.likes}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Sticky Action Bar */}
      <div
        style={{
          padding: '12px 16px 14px',
          background: 'var(--pt-charcoal-900)',
          borderTop: '1px solid rgba(107, 94, 87, 0.4)',
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 10,
        }}
      >
        <button className="btn btn-outline btn-md" onClick={handleExportZip} disabled={zipping || photos.length === 0}>
          <Download size={15} /> {zipping ? 'Membuat...' : 'Export .ZIP'}
        </button>
        <button className="btn btn-primary btn-md" onClick={() => onNavigate('collage')}>
          <LayoutGrid size={15} /> Kolase ({selectedIds.length || Math.min(4, photos.length)})
        </button>
      </div>

      <div className="retro-bar">
        <span /><span /><span /><span />
      </div>
    </div>
  );
}
