import { Camera, LayoutGrid, QrCode, PlusCircle, ArrowRight } from 'lucide-react';
import { PartyRoom, ScreenId } from '../types';
import { isSupabaseConfigured } from '../lib/supabase';

interface Props {
  activeRoom: PartyRoom;
  photoCount: number;
  onNavigate: (screen: ScreenId) => void;
  onOpenPartyMode: (tab: 'create' | 'join') => void;
}

export function HomeScreen({ onNavigate, onOpenPartyMode }: Props) {
  const cloudOn = isSupabaseConfigured();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      <div
        style={{
          flex: 1,
          padding: '22px 26px 28px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        {/* Minimal Header */}
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: 999,
                background: 'var(--pt-red-500)',
                display: 'inline-block',
              }}
            />
            <span
              style={{
                fontSize: 19,
                fontWeight: 800,
                color: 'var(--pt-cream-500)',
                letterSpacing: '-0.02em',
              }}
            >
              Pictogether
            </span>
          </div>
          <span className={`pill ${cloudOn ? 'pill-green' : 'pill-amber'}`}>
            {cloudOn ? '● CLOUD' : 'LOKAL'}
          </span>
        </header>

        {/* Centered Iconic Hero */}
        <section
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: 20,
            padding: '12px 0',
          }}
        >
          {/* Retro Camera Emblem */}
          <div
            onClick={() => onNavigate('camera')}
            title="Mulai Solo Foto"
            style={{
              width: 108,
              height: 108,
              borderRadius: 30,
              background: 'var(--pt-charcoal-900)',
              border: '2px solid rgba(220, 211, 198, 0.8)',
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              boxShadow: '0 16px 36px rgba(0, 0, 0, 0.38)',
            }}
          >
            <span
              style={{
                position: 'absolute',
                top: 14,
                right: 16,
                width: 8,
                height: 8,
                borderRadius: 999,
                background: 'var(--pt-amber-500)',
              }}
            />
            <div
              style={{
                width: 58,
                height: 58,
                borderRadius: 999,
                background: 'var(--pt-sand-200)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 999,
                  background: 'var(--pt-red-500)',
                }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 300 }}>
            <h1
              style={{
                margin: 0,
                fontSize: 36,
                lineHeight: 1.12,
                fontWeight: 800,
                letterSpacing: '-0.03em',
                color: 'var(--pt-cream-500)',
              }}
            >
              Foto bareng,
              <br />
              gaya jadul.
            </h1>
            <p
              style={{
                margin: 0,
                fontSize: 14.5,
                lineHeight: 1.55,
                color: 'var(--pt-sand-200)',
              }}
            >
              Jepret ala digicam, kumpul di satu room, langsung jadi kolase.
            </p>
          </div>
        </section>

        {/* Clear 3-Button Action Stack + Subtle Collage Link */}
        <div
          style={{
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 11 }}>
            <button className="btn btn-primary" onClick={() => onOpenPartyMode('create')}>
              <PlusCircle size={18} />
              Buat Party Room
            </button>
            <button className="btn btn-outline" onClick={() => onOpenPartyMode('join')}>
              <QrCode size={18} />
              Gabung Room
            </button>
            <button className="btn btn-secondary" onClick={() => onNavigate('camera')}>
              <Camera size={18} />
              Solo Foto
            </button>
          </div>

          <button
            onClick={() => onNavigate('collage')}
            style={{
              background: 'none',
              border: 'none',
              padding: '6px 10px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              color: 'var(--pt-cream-500)',
              fontFamily: 'var(--font-sans)',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
              opacity: 0.92,
            }}
          >
            <LayoutGrid size={14} />
            Buka Studio Kolase
            <ArrowRight size={14} />
          </button>
        </div>
      </div>

      <div className="retro-bar">
        <span /><span /><span /><span />
      </div>
    </div>
  );
}
