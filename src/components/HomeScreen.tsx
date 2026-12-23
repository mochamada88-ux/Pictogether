import { Camera, LayoutGrid, ArrowRight, QrCode, PlusCircle } from 'lucide-react';
import { PartyRoom, ScreenId } from '../types';
import { formatRetroDate } from '../lib/filters';
import { isSupabaseConfigured } from '../lib/supabase';

interface Props {
  activeRoom: PartyRoom;
  photoCount: number;
  onNavigate: (screen: ScreenId) => void;
  onOpenPartyMode: (tab: 'create' | 'join') => void;
}

export function HomeScreen({ activeRoom, photoCount, onNavigate, onOpenPartyMode }: Props) {
  const cloudOn = isSupabaseConfigured();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      <div className="scroll-area" style={{ padding: '24px 20px', display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Header */}
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ width: 12, height: 12, borderRadius: 999, background: 'var(--pt-red-500)', display: 'inline-block' }} />
            <span style={{ fontSize: 22, fontWeight: 800, color: 'var(--pt-cream-500)', letterSpacing: '-0.02em' }}>
              Pictogether
            </span>
          </div>
          <span className={`pill ${cloudOn ? 'pill-green' : 'pill-amber'}`}>
            {cloudOn ? '● CLOUD SYNC' : 'LOKAL SAJA'}
          </span>
        </header>

        {/* Tactile Camera Hero Card */}
        <section
          style={{
            background: 'var(--pt-charcoal-900)',
            border: '1.5px solid rgba(220, 211, 198, 0.55)',
            borderRadius: 24,
            padding: 18,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 800, fontSize: 15, color: 'var(--pt-sand-50)', letterSpacing: '0.02em' }}>
              PICTOGETHER 400
            </span>
            <span className="mono" style={{ fontSize: 10, fontWeight: 700, color: 'var(--pt-red-500)' }}>
              ● 36 EXP
            </span>
          </div>

          <div
            onClick={() => onNavigate('camera')}
            style={{
              height: 176,
              borderRadius: 14,
              border: '1.5px solid rgba(184, 170, 158, 0.55)',
              background: 'linear-gradient(180deg, #F6BD47 0%, #DF611C 55%, #3B1E1A 100%)',
              position: 'relative',
              overflow: 'hidden',
              cursor: 'pointer',
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 999,
                background: 'rgba(255, 245, 224, 0.92)',
                position: 'absolute',
                top: 44,
                left: '50%',
                transform: 'translateX(-50%)',
              }}
            />
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                height: 54,
                background: 'rgba(38, 26, 21, 0.78)',
              }}
            />
            <div className="grain-overlay" />
            <span
              className="mono"
              style={{
                position: 'absolute',
                top: 12,
                left: 12,
                padding: '4px 8px',
                borderRadius: 999,
                fontSize: 9,
                fontWeight: 700,
                color: 'var(--pt-cream-500)',
                background: 'rgba(26, 21, 19, 0.7)',
              }}
            >
              CCD 2005 · LIVE
            </span>
            <span
              className="mono"
              style={{
                position: 'absolute',
                bottom: 10,
                right: 12,
                fontSize: 12,
                fontWeight: 700,
                color: 'var(--pt-amber-500)',
              }}
            >
              {formatRetroDate()}
            </span>
          </div>

          <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, color: 'var(--pt-sand-200)' }}>
            Simulasi kamera analog &amp; digicam taktil di browser HP, hunting foto bareng dalam satu Party Room, dan kolase instan siap posting.
          </p>
        </section>

        {/* Main CTAs */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button className="btn btn-primary" onClick={() => onOpenPartyMode('create')}>
            <PlusCircle size={18} />
            Buat Party Room
          </button>
          <button className="btn btn-outline" onClick={() => onOpenPartyMode('join')}>
            <QrCode size={18} />
            Gabung Room (QR / Kode)
          </button>
        </div>

        {/* Quick Tools 2-Col */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <button
            onClick={() => onNavigate('camera')}
            style={{
              textAlign: 'left',
              background: 'var(--pt-charcoal-800)',
              border: '1px solid rgba(107, 94, 87, 0.45)',
              borderRadius: 16,
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              cursor: 'pointer',
              color: 'var(--pt-sand-50)',
            }}
          >
            <Camera size={22} color="#F2A818" />
            <span style={{ fontWeight: 700, fontSize: 14 }}>Solo Shot</span>
            <span style={{ fontSize: 11, color: 'var(--pt-sand-400)' }}>Kamera retro cepat</span>
          </button>

          <button
            onClick={() => onNavigate('collage')}
            style={{
              textAlign: 'left',
              background: 'var(--pt-charcoal-800)',
              border: '1px solid rgba(107, 94, 87, 0.45)',
              borderRadius: 16,
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              cursor: 'pointer',
              color: 'var(--pt-sand-50)',
            }}
          >
            <LayoutGrid size={22} color="#DF611C" />
            <span style={{ fontWeight: 700, fontSize: 14 }}>Studio Kolase</span>
            <span style={{ fontSize: 11, color: 'var(--pt-sand-400)' }}>9:16 &amp; 4:5 siap pos</span>
          </button>
        </div>

        {/* Active Room Card */}
        <button
          onClick={() => onNavigate('gallery')}
          style={{
            background: 'var(--pt-charcoal-900)',
            border: '1px solid rgba(242, 168, 24, 0.4)',
            borderRadius: 14,
            padding: '12px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            cursor: 'pointer',
            textAlign: 'left',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <span className="mono" style={{ fontSize: 9, fontWeight: 700, color: 'var(--pt-success)' }}>
              ● ROOM TERAKHIR · AKTIF
            </span>
            <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--pt-cream-500)' }}>
              {activeRoom.title}
            </span>
            <span style={{ fontSize: 11, color: 'var(--pt-sand-400)' }}>
              {photoCount} foto · Kode {activeRoom.code}
            </span>
          </div>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, fontWeight: 700, color: 'var(--pt-amber-500)' }}>
            Buka <ArrowRight size={15} />
          </span>
        </button>
      </div>

      <div className="retro-bar">
        <span /><span /><span /><span />
      </div>
    </div>
  );
}
