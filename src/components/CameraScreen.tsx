import { useEffect, useRef, useState } from 'react';
import { Settings, ImagePlus, RefreshCw, Zap, Grid3x3, Timer, QrCode } from 'lucide-react';
import { FilterId, PartyRoom, PhotoItem, ScreenId } from '../types';
import {
  FILTER_PRESETS,
  formatRetroDate,
  getPreset,
  playShutterSound,
  renderFilteredPhoto,
} from '../lib/filters';

interface Props {
  activeRoom: PartyRoom;
  nickname: string;
  photos: PhotoItem[];
  onCapture: (dataUrl: string, filterId: FilterId) => Promise<void>;
  onOpenInvite: () => void;
  onNavigate: (screen: ScreenId) => void;
}

export function CameraScreen({ activeRoom, nickname, photos, onCapture, onOpenInvite, onNavigate }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [filterId, setFilterId] = useState<FilterId>(activeRoom.presetId);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [flashOn, setFlashOn] = useState(true);
  const [gridOn, setGridOn] = useState(false);
  const [dateStamp, setDateStamp] = useState(true);
  const [timerSec, setTimerSec] = useState<0 | 3 | 5>(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isFlashing, setIsFlashing] = useState(false);
  const [camReady, setCamReady] = useState(false);
  const [camError, setCamError] = useState('');
  const [busy, setBusy] = useState(false);

  const preset = getPreset(filterId);

  // Sync camera filter whenever room preset changes
  useEffect(() => {
    setFilterId(activeRoom.presetId);
  }, [activeRoom.code, activeRoom.presetId]);

  useEffect(() => {
    let active = true;
    async function startCamera() {
      setCamError('');
      try {
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 960 } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setCamReady(true);
      } catch {
        setCamReady(false);
        setCamError('Kamera browser tidak aktif. Kamu tetap bisa unggah foto dari galeri.');
      }
    }
    startCamera();
    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [facing]);

  const executeCapture = async () => {
    if (busy) return;
    setBusy(true);
    playShutterSound();
    if (flashOn) {
      setIsFlashing(true);
      setTimeout(() => setIsFlashing(false), 300);
    }

    try {
      let dataUrl = '';
      if (camReady && videoRef.current && videoRef.current.videoWidth > 0) {
        dataUrl = renderFilteredPhoto(videoRef.current, filterId, {
          showDateStamp: dateStamp,
          timestampLabel: formatRetroDate(),
        });
      } else {
        // Trigger file upload fallback if camera isn't available
        fileInputRef.current?.click();
        setBusy(false);
        return;
      }
      if (dataUrl) await onCapture(dataUrl, filterId);
    } finally {
      setBusy(false);
    }
  };

  const handleShutterClick = () => {
    if (timerSec === 0) {
      void executeCapture();
      return;
    }
    let left = timerSec;
    setCountdown(left);
    const interval = window.setInterval(() => {
      left -= 1;
      if (left <= 0) {
        window.clearInterval(interval);
        setCountdown(null);
        void executeCapture();
      } else {
        setCountdown(left);
      }
    }, 1000);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        playShutterSound();
        const dataUrl = renderFilteredPhoto(img, filterId, {
          showDateStamp: dateStamp,
          timestampLabel: formatRetroDate(),
        });
        await onCapture(dataUrl, filterId);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const latestThumb = photos[0]?.dataUrl;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: '14px 16px 20px', gap: 12 }}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        style={{ display: 'none' }}
      />

      {/* Top Tactile Controls */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <button className="cam-icon-btn" title="Pengaturan Room" onClick={() => onNavigate('party')}>
          <Settings size={18} />
        </button>
        <button className="cam-icon-btn" title="Undang Teman (QR Code)" onClick={onOpenInvite}>
          <QrCode size={18} />
        </button>
        <button className="cam-icon-btn" title="Upload dari Galeri" onClick={() => fileInputRef.current?.click()}>
          <ImagePlus size={18} />
        </button>
        <button
          className="cam-icon-btn"
          title="Balik Kamera"
          onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))}
        >
          <RefreshCw size={18} />
        </button>
        <button
          className={`cam-icon-btn ${flashOn ? 'active' : ''}`}
          title="Flash Layar"
          onClick={() => setFlashOn((v) => !v)}
        >
          <Zap size={18} />
        </button>
      </div>

      {/* Room Status Pill */}
      <button
        onClick={onOpenInvite}
        title="Tap untuk bagikan QR Code room"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          padding: '7px 12px',
          borderRadius: 999,
          background: 'var(--pt-charcoal-950)',
          border: '1px solid rgba(107, 94, 87, 0.5)',
          cursor: 'pointer',
        }}
      >
        <span className="mono" style={{ fontSize: 10, fontWeight: 700, color: 'var(--pt-success)' }}>
          ● {activeRoom.code} · @{nickname.trim() || 'Guest'}
        </span>
        <span className="mono" style={{ fontSize: 9, fontWeight: 700, color: 'var(--pt-amber-500)' }}>
          {activeRoom.mode === 'film_roll'
            ? `ROLL ${photos.length}/${activeRoom.maxShotsPerUser}`
            : `FILTER: ${preset.shortLabel.toUpperCase()}`}
        </span>
      </button>

      {/* Recessed Viewfinder Bezel */}
      <div
        style={{
          background: 'var(--pt-charcoal-950)',
          border: '3px solid var(--pt-charcoal-900)',
          borderRadius: 20,
          padding: 10,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          flex: 1,
          minHeight: 360,
        }}
      >
        <div
          style={{
            position: 'relative',
            flex: 1,
            borderRadius: 12,
            overflow: 'hidden',
            background: 'linear-gradient(180deg, #F9D89C 0%, #E0743A 55%, #2B1F1B 100%)',
          }}
        >
          <video
            ref={videoRef}
            playsInline
            muted
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: camReady ? 'block' : 'none',
              filter: preset.cssFilter,
              transform: facing === 'user' ? 'scaleX(-1)' : 'none',
            }}
          />

          {/* Fallback when webcam not available */}
          {!camReady && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 20,
                textAlign: 'center',
                gap: 10,
                background: 'linear-gradient(180deg, #F9D89C 0%, #E0743A 55%, #2B1F1B 100%)',
              }}
            >
              <span className="mono" style={{ fontSize: 11, fontWeight: 700, color: '#261A15', background: 'rgba(245,223,176,0.85)', padding: '5px 10px', borderRadius: 999 }}>
                MODE UPLOAD GALERI
              </span>
              <p style={{ margin: 0, fontSize: 12.5, color: '#FDF8EE', textShadow: '0 1px 6px rgba(0,0,0,0.6)' }}>
                {camError}
              </p>
              <button
                className="btn btn-primary btn-md"
                style={{ width: 'auto' }}
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus size={16} /> Pilih Foto Galeri
              </button>
            </div>
          )}

          {/* Color tint & grain */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: preset.tintColor,
              opacity: preset.tintOpacity,
              pointerEvents: 'none',
            }}
          />
          <div className="grain-overlay" style={{ opacity: preset.grain }} />
          <div className="vignette-overlay" style={{ opacity: preset.vignette }} />

          {/* Grid 3x3 */}
          {gridOn && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                backgroundImage:
                  'linear-gradient(to right, rgba(255,255,255,0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.28) 1px, transparent 1px)',
                backgroundSize: '33.33% 33.33%',
              }}
            />
          )}

          {/* HUD overlays */}
          <span
            className="mono"
            style={{
              position: 'absolute',
              top: 10,
              left: 10,
              fontSize: 9,
              fontWeight: 700,
              padding: '4px 8px',
              borderRadius: 999,
              color: 'var(--pt-cream-500)',
              background: 'rgba(26, 21, 19, 0.68)',
            }}
          >
            ● REC · LIVE
          </span>
          <span
            className="mono"
            style={{
              position: 'absolute',
              top: 10,
              left: '50%',
              transform: 'translateX(-50%)',
              fontSize: 10,
              fontWeight: 700,
              padding: '2px 8px',
              borderRadius: 4,
              color: '#F7F1E3',
              border: '1px solid rgba(247, 241, 227, 0.65)',
              background: 'rgba(26, 21, 19, 0.5)',
            }}
          >
            3:4
          </span>
          <span
            className="mono"
            style={{
              position: 'absolute',
              top: 10,
              right: 10,
              fontSize: 10,
              fontWeight: 700,
              padding: '3px 7px',
              borderRadius: 999,
              background: 'rgba(247, 241, 227, 0.85)',
              color: '#1A1513',
            }}
          >
            1x
          </span>

          {/* Countdown overlay */}
          {countdown !== null && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 72,
                fontWeight: 800,
                color: '#F2A818',
                textShadow: '0 4px 20px rgba(0,0,0,0.65)',
                zIndex: 15,
              }}
            >
              {countdown}
            </div>
          )}

          {/* Timestamp */}
          {dateStamp && (
            <span
              className="mono"
              style={{
                position: 'absolute',
                bottom: 10,
                right: 12,
                fontSize: 13,
                fontWeight: 700,
                color: 'var(--pt-amber-500)',
                textShadow: '0 1px 4px rgba(0,0,0,0.7)',
              }}
            >
              {formatRetroDate()}
            </span>
          )}

          {isFlashing && <div className="shutter-flash" />}
        </div>

        {/* LCD Parameter Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 6px 2px' }}>
          <div style={{ textAlign: 'center' }}>
            <div className="mono" style={{ fontSize: 9, color: 'var(--pt-sand-400)' }}>WB</div>
            <div className="mono" style={{ fontSize: 11, fontWeight: 700 }}>Auto</div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div className="mono" style={{ fontSize: 9, color: 'var(--pt-sand-400)' }}>EV</div>
            <div className="mono" style={{ fontSize: 11, fontWeight: 700 }}>0.0</div>
          </div>
          <button
            onClick={() => setDateStamp((v) => !v)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', textAlign: 'center', color: 'inherit' }}
          >
            <div className="mono" style={{ fontSize: 9, color: 'var(--pt-sand-400)' }}>DATE</div>
            <div className="mono" style={{ fontSize: 11, fontWeight: 700, color: dateStamp ? 'var(--pt-amber-500)' : 'var(--pt-sand-400)' }}>
              {dateStamp ? 'ON' : 'OFF'}
            </div>
          </button>
          <button
            onClick={() => setGridOn((v) => !v)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', textAlign: 'center', color: 'inherit' }}
          >
            <div className="mono" style={{ fontSize: 9, color: 'var(--pt-sand-400)', display: 'flex', alignItems: 'center', gap: 2 }}>
              <Grid3x3 size={9} /> GRID
            </div>
            <div className="mono" style={{ fontSize: 11, fontWeight: 700, color: gridOn ? 'var(--pt-amber-500)' : 'var(--pt-sand-50)' }}>
              {gridOn ? 'ON' : 'OFF'}
            </div>
          </button>
          <button
            onClick={() => setTimerSec((t) => (t === 0 ? 3 : t === 3 ? 5 : 0))}
            style={{ background: 'none', border: 'none', cursor: 'pointer', textAlign: 'center', color: 'inherit' }}
          >
            <div className="mono" style={{ fontSize: 9, color: 'var(--pt-sand-400)', display: 'flex', alignItems: 'center', gap: 2 }}>
              <Timer size={9} /> TMR
            </div>
            <div className="mono" style={{ fontSize: 11, fontWeight: 700, color: timerSec > 0 ? 'var(--pt-amber-500)' : 'var(--pt-sand-50)' }}>
              {timerSec === 0 ? 'OFF' : `${timerSec}s`}
            </div>
          </button>
        </div>
      </div>

      {/* Filter Selector Strip */}
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 2 }}>
        {FILTER_PRESETS.map((f) => {
          const active = f.id === filterId;
          return (
            <button
              key={f.id}
              onClick={() => setFilterId(f.id)}
              className="mono"
              style={{
                flexShrink: 0,
                padding: '6px 12px',
                borderRadius: 999,
                fontSize: 10,
                fontWeight: 700,
                cursor: 'pointer',
                border: active ? '1.5px solid var(--pt-amber-500)' : '1px solid rgba(107, 94, 87, 0.5)',
                background: active ? 'var(--pt-amber-500)' : 'var(--pt-charcoal-900)',
                color: active ? 'var(--pt-espresso-900)' : 'var(--pt-sand-200)',
              }}
            >
              {f.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Bottom Tactile Deck */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 12px 0' }}>
        <button
          onClick={() => onNavigate('gallery')}
          title="Buka Galeri Bersama"
          style={{
            width: 56,
            height: 56,
            borderRadius: 10,
            border: '2px solid var(--pt-sand-200)',
            background: latestThumb ? `url(${latestThumb}) center/cover` : 'linear-gradient(135deg, #DF611C, #26201D)',
            position: 'relative',
            cursor: 'pointer',
          }}
        >
          <span
            className="mono"
            style={{
              position: 'absolute',
              top: -6,
              right: -6,
              background: 'var(--pt-red-500)',
              color: '#FDF8EE',
              fontSize: 9,
              fontWeight: 700,
              padding: '2px 6px',
              borderRadius: 999,
            }}
          >
            {photos.length}
          </span>
        </button>

        <button className="shutter-outer" onClick={handleShutterClick} title="Jepret Foto">
          <div className="shutter-inner" />
        </button>

        <button className="menu-knob" onClick={() => onNavigate('home')}>
          MENU
        </button>
      </div>
    </div>
  );
}
