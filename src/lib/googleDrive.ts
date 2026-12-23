/**
 * Optional Google Drive Integration Adapter
 * Uses Google Identity Services (OAuth 2.0 Implicit Flow in browser)
 * Requires VITE_GOOGLE_CLIENT_ID in .env to enable live uploads.
 * Without a Client ID, Pictogether runs smoothly in Offline/Local IndexedDB mode.
 */

const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) || '';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

let cachedToken: string | null = null;

export function isDriveConfigured(): boolean {
  return Boolean(CLIENT_ID.trim());
}

export function hasDriveToken(): boolean {
  return Boolean(cachedToken);
}

function loadGisScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if ((window as unknown as { google?: unknown }).google) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Gagal memuat Google Identity Services.'));
    document.head.appendChild(script);
  });
}

export async function connectGoogleDrive(): Promise<string> {
  if (!isDriveConfigured()) {
    throw new Error('VITE_GOOGLE_CLIENT_ID belum diatur di file .env.');
  }
  await loadGisScript();

  return new Promise((resolve, reject) => {
    const google = (window as unknown as {
      google: {
        accounts: {
          oauth2: {
            initTokenClient: (cfg: {
              client_id: string;
              scope: string;
              callback: (resp: { access_token?: string; error?: string }) => void;
            }) => { requestAccessToken: () => void };
          };
        };
      };
    }).google;

    const client = google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: DRIVE_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error || 'Izin Google Drive dibatalkan.'));
          return;
        }
        cachedToken = resp.access_token;
        resolve(resp.access_token);
      },
    });
    client.requestAccessToken();
  });
}

export async function ensureRoomFolder(roomTitle: string, roomCode: string): Promise<{ folderId: string; folderUrl: string }> {
  if (!cachedToken) throw new Error('Google Drive belum terhubung.');
  const folderName = `Pictogether - ${roomTitle} (${roomCode})`;

  const res = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,webViewLink', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cachedToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  if (!res.ok) throw new Error('Gagal membuat folder di Google Drive.');
  const data = (await res.json()) as { id: string; webViewLink?: string };

  // Set anyone with link can view so friends can access easily
  await fetch(`https://www.googleapis.com/drive/v3/files/${data.id}/permissions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cachedToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ role: 'reader', type: 'anyone' }),
  }).catch(() => undefined);

  return {
    folderId: data.id,
    folderUrl: data.webViewLink || `https://drive.google.com/drive/folders/${data.id}`,
  };
}

export async function uploadDataUrlToDrive(
  dataUrl: string,
  fileName: string,
  folderId?: string
): Promise<string> {
  if (!cachedToken) throw new Error('Google Drive belum terhubung.');

  const blobRes = await fetch(dataUrl);
  const blob = await blobRes.blob();

  const metadata: { name: string; mimeType: string; parents?: string[] } = {
    name: fileName,
    mimeType: 'image/jpeg',
  };
  if (folderId) metadata.parents = [folderId];

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', blob);

  const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', {
    method: 'POST',
    headers: { Authorization: `Bearer ${cachedToken}` },
    body: form,
  });
  if (!res.ok) throw new Error('Gagal upload foto ke Google Drive.');
  const data = (await res.json()) as { id: string };
  return data.id;
}
