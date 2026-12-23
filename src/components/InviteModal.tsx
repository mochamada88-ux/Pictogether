import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X, Copy, Check } from 'lucide-react';
import { PartyRoom } from '../types';

interface Props {
  room: PartyRoom;
  onClose: () => void;
}

export function InviteModal({ room, onClose }: Props) {
  const [qrUrl, setQrUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const shareLink = `${window.location.origin}?room=${room.code}`;

  useEffect(() => {
    QRCode.toDataURL(shareLink, {
      width: 240,
      margin: 2,
      color: { dark: '#261A15', light: '#F5DFB0' },
    })
      .then(setQrUrl)
      .catch(() => undefined);
  }, [shareLink]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(shareLink).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'absolute',
        inset: 0,
        background: 'rgba(20, 12, 8, 0.78)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        zIndex: 60,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 340,
          background: 'var(--pt-charcoal-900)',
          border: '1.5px solid var(--pt-amber-500)',
          borderRadius: 22,
          padding: 20,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 14,
          boxShadow: '0 24px 60px rgba(0,0,0,0.55)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
          <div>
            <div className="mono" style={{ fontSize: 10, fontWeight: 700, color: 'var(--pt-amber-500)' }}>
              UNDANG TEMAN
            </div>
            <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--pt-cream-500)' }}>
              {room.title}
            </div>
          </div>
          <button className="cam-icon-btn" onClick={onClose} style={{ width: 34, height: 34 }}>
            <X size={16} />
          </button>
        </div>

        {qrUrl && (
          <img
            src={qrUrl}
            alt={`QR ${room.code}`}
            style={{ width: 200, height: 200, borderRadius: 14 }}
          />
        )}

        <div style={{ textAlign: 'center' }}>
          <div className="mono" style={{ fontSize: 10, color: 'var(--pt-sand-400)' }}>
            KODE ROOM
          </div>
          <div className="mono" style={{ fontSize: 28, fontWeight: 700, letterSpacing: '0.14em', color: 'var(--pt-cream-500)' }}>
            {room.code}
          </div>
          {room.pin && (
            <div className="mono" style={{ fontSize: 11, color: 'var(--pt-amber-500)', marginTop: 2 }}>
              PIN: {room.pin}
            </div>
          )}
        </div>

        <button className="btn btn-primary btn-md" onClick={() => void handleCopy()}>
          {copied ? <Check size={16} /> : <Copy size={16} />}
          {copied ? 'Link Undangan Disalin!' : 'Salin Link Undangan'}
        </button>
      </div>
    </div>
  );
}
