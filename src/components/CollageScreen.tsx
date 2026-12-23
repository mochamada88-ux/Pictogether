import { useMemo, useState } from 'react';
import { ArrowLeft, Shuffle, Download, Share2 } from 'lucide-react';
import { CollageRatio, CollageTemplate, PartyRoom, PhotoItem, ScreenId } from '../types';
import { formatRetroDate } from '../lib/filters';
import { renderCollageDataUrl } from '../lib/collage';

interface Props {
  activeRoom: PartyRoom;
  photos: PhotoItem[];
  selectedIds: string[];
  onNavigate: (screen: ScreenId) => void;
}

export function CollageScreen({ activeRoom, photos, selectedIds, onNavigate }: Props) {
  const [ratio, setRatio] = useState<CollageRatio>('9:16');
  const [template, setTemplate] = useState<CollageTemplate>('scrapbook');
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [stampTitle, setStampTitle] = useState(activeRoom.title);
  const [exporting, setExporting] = useState(false);

  const orderedPhotos = useMemo(() => {
    const base =
      selectedIds.length > 0
        ? photos.filter((p) => selectedIds.includes(p.id))
        : photos.slice(0, 4);
    const list = base.length > 0 ? [...base] : [];
    if (list.length === 0) return [];
    // Rotate deterministically when Shuffle is clicked
    const shift = shuffleSeed % list.length;
    return [...list.slice(shift), ...list.slice(0, shift)];
  }, [photos, selectedIds, shuffleSeed]);

  const participants = useMemo(
    () => [...new Set(orderedPhotos.map((p) => `@${p.author}`))].slice(0, 3).join(' '),
    [orderedPhotos]
  );

  const metaLine = `PICTOGETHER · ${participants || '@GUEST'} · ${formatRetroDate()}`;

  const palette =
    template === 'scrapbook'
      ? { bg: '#F5DFB0', text: '#261A15', sub: '#4A2516' }
      : template === 'polaroid'
        ? { bg: '#FDF8EE', text: '#261A15', sub: '#6B5E57' }
        : { bg: '#1A1513', text: '#F5DFB0', sub: '#F2A818' };

  const handleDownload = async (share = false) => {
    if (orderedPhotos.length === 0) return;
    setExporting(true);
    try {
      const dataUrl = await renderCollageDataUrl(orderedPhotos, ratio, template, stampTitle, metaLine);
      if (share && navigator.share) {
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        const file = new File([blob], `Pictogether_${activeRoom.code}.png`, { type: 'image/png' });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ title: stampTitle, files: [file] });
          return;
        }
      }
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `Pictogether_${activeRoom.code}_${ratio.replace(':', 'x')}.png`;
      a.click();
    } finally {
      setExporting(false);
    }
  };

  const slots = [0, 1, 2, 3].map((i) => orderedPhotos[i % Math.max(1, orderedPhotos.length)]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      <div
        className="scroll-area"
        style={{
          padding: '18px 20px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          alignItems: 'center',
        }}
      >
        {/* Header */}
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button className="cam-icon-btn" onClick={() => onNavigate('gallery')}>
              <ArrowLeft size={18} />
            </button>
            <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: 'var(--pt-cream-500)' }}>
              Studio Kolase
            </h1>
          </div>
          <button
            onClick={() => setShuffleSeed((s) => s + 1)}
            className="pill pill-amber"
            style={{ cursor: 'pointer' }}
          >
            <Shuffle size={12} /> SHUFFLE
          </button>
        </header>

        {/* Live Collage Preview */}
        <div
          style={{
            width: ratio === 'strip' ? 196 : 268,
            aspectRatio: ratio === '9:16' ? '9 / 16' : ratio === '4:5' ? '4 / 5' : '680 / 1920',
            background: palette.bg,
            borderRadius: 16,
            padding: ratio === 'strip' ? '14px 18px' : 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            boxShadow: '0 16px 40px rgba(0,0,0,0.4)',
          }}
        >
          {/* Mini Kodak bar */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', height: 5, flexShrink: 0 }}>
            <span style={{ background: '#C91E1E' }} />
            <span style={{ background: '#DF611C' }} />
            <span style={{ background: '#F2A818' }} />
            <span style={{ background: template === 'film' ? '#F5DFB0' : '#4A2516' }} />
          </div>

          <div
            style={{
              flex: 1,
              display: 'grid',
              gridTemplateColumns: ratio === 'strip' ? '1fr' : '1fr 1fr',
              gridTemplateRows: ratio === 'strip' ? 'repeat(4, 1fr)' : '1fr 1fr',
              gap: 8,
            }}
          >
            {slots.map((item, idx) => (
              <div
                key={idx}
                style={{
                  borderRadius: template === 'polaroid' ? 3 : 6,
                  overflow: 'hidden',
                  background: '#26201D',
                }}
              >
                {item && (
                  <img
                    src={item.dataUrl}
                    alt=""
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                )}
              </div>
            ))}
          </div>

          <div style={{ textAlign: 'center', flexShrink: 0 }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: palette.text }}>
              {stampTitle.toUpperCase()}
            </div>
            <div className="mono" style={{ fontSize: 7.5, fontWeight: 700, color: palette.sub }}>
              {metaLine}
            </div>
          </div>
        </div>

        {/* Editable Stamp Input */}
        <div className="field" style={{ width: '100%' }}>
          <div className="field-box" style={{ height: 40 }}>
            <input
              value={stampTitle}
              onChange={(e) => setStampTitle(e.target.value)}
              placeholder="Judul stempel kolase..."
              style={{ textAlign: 'center', fontSize: 13 }}
            />
          </div>
        </div>

        {/* Ratio Selector */}
        <div style={{ display: 'flex', gap: 8 }}>
          {[
            { id: '9:16' as const, label: '9:16 Story' },
            { id: '4:5' as const, label: '4:5 Feed' },
            { id: 'strip' as const, label: 'Photostrip' },
          ].map((r) => {
            const active = r.id === ratio;
            return (
              <button
                key={r.id}
                onClick={() => setRatio(r.id)}
                style={{
                  padding: '7px 13px',
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: active ? '1px solid var(--pt-amber-500)' : '1px solid rgba(107, 94, 87, 0.45)',
                  background: active ? 'var(--pt-amber-500)' : 'var(--pt-charcoal-900)',
                  color: active ? 'var(--pt-espresso-900)' : 'var(--pt-sand-200)',
                }}
              >
                {r.label}
              </button>
            );
          })}
        </div>

        {/* Template Selector */}
        <div style={{ display: 'flex', gap: 8 }}>
          {[
            { id: 'scrapbook' as const, label: 'Scrapbook' },
            { id: 'polaroid' as const, label: 'Polaroid' },
            { id: 'film' as const, label: 'Film Frame' },
          ].map((t) => {
            const active = t.id === template;
            return (
              <button
                key={t.id}
                onClick={() => setTemplate(t.id)}
                className="mono"
                style={{
                  padding: '6px 12px',
                  borderRadius: 8,
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: 'none',
                  background: active ? 'var(--pt-orange-500)' : 'var(--pt-charcoal-900)',
                  color: active ? '#FDF8EE' : 'var(--pt-sand-400)',
                }}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Actions */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, width: '100%' }}>
          <button className="btn btn-outline btn-md" onClick={() => void handleDownload(false)} disabled={exporting}>
            <Download size={15} /> {exporting ? 'Render...' : 'Download PNG'}
          </button>
          <button className="btn btn-primary btn-md" onClick={() => void handleDownload(true)} disabled={exporting}>
            <Share2 size={15} /> Share Sosmed
          </button>
        </div>
      </div>

      <div className="retro-bar">
        <span /><span /><span /><span />
      </div>
    </div>
  );
}
