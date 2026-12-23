import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { ArrowLeft, Copy, Check, Cloud, ExternalLink } from 'lucide-react';
import { FilterId, PartyRoom, RoomMode, ScreenId } from '../types';
import { FILTER_PRESETS } from '../lib/filters';
import { connectGoogleDrive, ensureRoomFolder, isDriveConfigured } from '../lib/googleDrive';

interface Props {
  initialTab: 'create' | 'join';
  activeRoom: PartyRoom;
  nickname: string;
  onUpdateNickname: (name: string) => void;
  onCreateRoom: (roomTitle: string, pin: string, mode: RoomMode, presetId: FilterId, drive?: { folderId: string; folderUrl: string }) => Promise<void>;
  onJoinRoom: (code: string, pin: string) => Promise<string | null>;
  onNavigate: (screen: ScreenId) => void;
}

export function PartyRoomScreen({
  initialTab,
  activeRoom,
  nickname,
  onUpdateNickname,
  onCreateRoom,
  onJoinRoom,
  onNavigate,
}: Props) {
  const [tab, setTab] = useState<'create' | 'join'>(initialTab);
  const [roomTitle, setRoomTitle] = useState('Hunting Senja 2026');
  const [joinCode, setJoinCode] = useState(initialTab === 'join' ? '' : activeRoom.code);
  const [pin, setPin] = useState('');
  const [mode, setMode] = useState<RoomMode>('instant');
  const [presetId, setPresetId] = useState<FilterId>(activeRoom.presetId);
  const [qrUrl, setQrUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [driveStatus, setDriveStatus] = useState<'idle' | 'loading' | 'connected'>(
    activeRoom.driveFolderId ? 'connected' : 'idle'
  );
  const [driveInfo, setDriveInfo] = useState<{ folderId: string; folderUrl: string } | undefined>(
    activeRoom.driveFolderId && activeRoom.driveFolderUrl
      ? { folderId: activeRoom.driveFolderId, folderUrl: activeRoom.driveFolderUrl }
      : undefined
  );

  // Sync joinCode if opened from ?room=CODE URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const codeFromUrl = params.get('room')?.toUpperCase();
    if (codeFromUrl && initialTab === 'join') {
      setJoinCode(codeFromUrl);
    }
  }, [initialTab]);

  const shareLink = `${window.location.origin}?room=${activeRoom.code}`;

  useEffect(() => {
    QRCode.toDataURL(shareLink, {
      width: 180,
      margin: 1,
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

  const handleConnectDrive = async () => {
    setError('');
    if (!isDriveConfigured()) {
      setError('Tambahkan VITE_GOOGLE_CLIENT_ID di file .env untuk mengaktifkan upload langsung ke Google Drive.');
      return;
    }
    try {
      setDriveStatus('loading');
      await connectGoogleDrive();
      const folder = await ensureRoomFolder(roomTitle || activeRoom.title, activeRoom.code);
      setDriveInfo(folder);
      setDriveStatus('connected');
    } catch (e) {
      setDriveStatus('idle');
      setError(e instanceof Error ? e.message : 'Gagal terhubung ke Google Drive.');
    }
  };

  const handleSubmit = async () => {
    setError('');
    if (!nickname.trim()) {
      setError('Nama panggilan wajib diisi.');
      return;
    }
    if (tab === 'create') {
      await onCreateRoom(roomTitle.trim() || 'Room Hunting', pin.trim(), mode, presetId, driveInfo);
      onNavigate('camera');
    } else {
      const err = await onJoinRoom(joinCode.trim().toUpperCase(), pin.trim());
      if (err) {
        setError(err);
      } else {
        onNavigate('camera');
      }
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      <div className="scroll-area" style={{ padding: '18px 20px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Header */}
        <header style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="cam-icon-btn" onClick={() => onNavigate('home')}>
            <ArrowLeft size={18} />
          </button>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: 'var(--pt-cream-500)' }}>
            Party Room
          </h1>
        </header>

        {/* Segmented Control */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 4,
            padding: 4,
            background: 'var(--pt-charcoal-900)',
            borderRadius: 12,
          }}
        >
          {(['create', 'join'] as const).map((t) => {
            const active = tab === t;
            return (
              <button
                key={t}
                onClick={() => {
                  setTab(t);
                  setError('');
                  if (t === 'join' && joinCode === 'KOTA26') setJoinCode('');
                }}
                style={{
                  padding: '10px 0',
                  borderRadius: 8,
                  border: 'none',
                  cursor: 'pointer',
                  fontFamily: 'var(--font-sans)',
                  fontSize: 13,
                  fontWeight: 700,
                  background: active ? 'var(--pt-amber-500)' : 'transparent',
                  color: active ? 'var(--pt-espresso-900)' : 'var(--pt-sand-400)',
                }}
              >
                {t === 'create' ? 'Buat Room' : 'Gabung Room'}
              </button>
            );
          })}
        </div>

        {/* Info Banner on Create tab vs QR Card on Join tab */}
        {tab === 'create' ? (
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 14,
              background: 'var(--pt-charcoal-900)',
              border: '1px solid rgba(242, 168, 24, 0.35)',
              fontSize: 12.5,
              lineHeight: 1.5,
              color: 'var(--pt-sand-200)',
            }}
          >
            <strong style={{ color: 'var(--pt-amber-500)' }}>QR Code &amp; link undangan</strong> akan langsung dibuat begitu room selesai dibuat, dan bisa dibuka kapan saja dari layar <strong>Kamera</strong> maupun <strong>Galeri</strong>.
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              gap: 14,
              alignItems: 'center',
              padding: 14,
              borderRadius: 18,
              background: 'var(--pt-charcoal-900)',
              border: '1px solid rgba(245, 223, 176, 0.3)',
            }}
          >
            {qrUrl ? (
              <img src={qrUrl} alt="QR Code Room" style={{ width: 80, height: 80, borderRadius: 10, flexShrink: 0 }} />
            ) : (
              <div style={{ width: 80, height: 80, borderRadius: 10, background: 'var(--pt-cream-500)', flexShrink: 0 }} />
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, flex: 1 }}>
              <span className="mono" style={{ fontSize: 10, fontWeight: 700, color: 'var(--pt-amber-500)' }}>
                ROOM AKTIF SAAT INI
              </span>
              <span className="mono" style={{ fontSize: 20, fontWeight: 700, letterSpacing: '0.1em', color: 'var(--pt-sand-50)' }}>
                {activeRoom.code}
              </span>
              <button
                onClick={handleCopy}
                style={{
                  alignSelf: 'flex-start',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '4px 10px',
                  borderRadius: 999,
                  background: 'var(--pt-charcoal-800)',
                  border: '1px solid var(--pt-charcoal-600)',
                  color: 'var(--pt-cream-500)',
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {copied ? <Check size={12} color="#4CAF6E" /> : <Copy size={12} />}
                {copied ? 'Link Disalin!' : 'Salin Link'}
              </button>
            </div>
          </div>
        )}

        {/* Form Fields */}
        <div className="field">
          <label className="field-label">Nama Panggilan (Guest Mode)</label>
          <div className="field-box">
            <input
              value={nickname}
              onChange={(e) => onUpdateNickname(e.target.value)}
              placeholder="Contoh: Naya"
            />
          </div>
          <span className="field-helper">Tampil sebagai label @{nickname || 'nama'} pada setiap foto.</span>
        </div>

        {tab === 'create' ? (
          <div className="field">
            <label className="field-label">Nama Room Hunting</label>
            <div className="field-box">
              <input
                value={roomTitle}
                onChange={(e) => setRoomTitle(e.target.value)}
                placeholder="Contoh: Kota Lama 2026"
              />
            </div>
          </div>
        ) : (
          <div className="field">
            <label className="field-label">Kode Room (6 Karakter)</label>
            <div className="field-box">
              <input
                className="mono"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="KOTA26"
                maxLength={8}
              />
            </div>
          </div>
        )}

        <div className="field">
          <label className="field-label">PIN Room (Opsional, 4 Digit)</label>
          <div className="field-box">
            <input
              type="password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Kosongkan jika bebas masuk"
              maxLength={6}
            />
          </div>
        </div>

        {tab === 'create' && (
          <>
            {/* Mode Selector */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span className="field-label">Mode Sesi Hunting</span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {[
                  { id: 'instant' as const, title: 'Instant Mode', desc: 'Foto langsung muncul di galeri bersama.' },
                  { id: 'film_roll' as const, title: 'Film Roll Mode', desc: '24 exp, reveal serentak di akhir sesi.' },
                ].map((m) => {
                  const active = mode === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => setMode(m.id)}
                      style={{
                        textAlign: 'left',
                        padding: 12,
                        borderRadius: 12,
                        background: 'var(--pt-charcoal-900)',
                        border: active ? '2px solid var(--pt-amber-500)' : '1px solid rgba(107, 94, 87, 0.45)',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ fontSize: 13, fontWeight: 700, color: active ? 'var(--pt-amber-500)' : 'var(--pt-sand-50)', marginBottom: 4 }}>
                        {m.title}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--pt-sand-400)', lineHeight: 1.4 }}>{m.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Room Preset Lock */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span className="field-label">Room Preset Lock</span>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {FILTER_PRESETS.map((f) => {
                  const active = f.id === presetId;
                  return (
                    <button
                      key={f.id}
                      onClick={() => setPresetId(f.id)}
                      className="mono"
                      style={{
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
            </div>

            {/* Optional Google Drive Connection */}
            <div
              style={{
                padding: 12,
                borderRadius: 12,
                background: 'var(--pt-charcoal-900)',
                border: '1px solid rgba(91, 164, 207, 0.4)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, color: 'var(--pt-cream-500)' }}>
                  <Cloud size={16} color="#5BA4CF" /> Folder Google Drive (Opsional)
                </span>
                <span className="mono" style={{ fontSize: 9, color: driveStatus === 'connected' ? 'var(--pt-success)' : 'var(--pt-sand-400)' }}>
                  {driveStatus === 'connected' ? 'TERHUBUNG' : 'LOKAL / OFFLINE'}
                </span>
              </div>
              {driveStatus === 'connected' && driveInfo?.folderUrl ? (
                <a
                  href={driveInfo.folderUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{ fontSize: 12, color: 'var(--pt-info)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  Buka Folder Bersama <ExternalLink size={12} />
                </a>
              ) : (
                <button className="btn btn-outline btn-md" onClick={handleConnectDrive} disabled={driveStatus === 'loading'}>
                  {driveStatus === 'loading' ? 'Menghubungkan...' : 'Hubungkan Google Drive'}
                </button>
              )}
            </div>
          </>
        )}

        {error && (
          <div className="field-helper error" style={{ fontWeight: 600 }}>
            {error}
          </div>
        )}

        <button className="btn btn-primary" onClick={handleSubmit}>
          {tab === 'create' ? 'Buat Room & Mulai Hunting' : 'Gabung & Buka Kamera'}
        </button>
      </div>

      <div className="retro-bar">
        <span /><span /><span /><span />
      </div>
    </div>
  );
}
