import { createClient, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { FilterId, PartyRoom, PhotoItem, RoomMode } from '../types';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';
const BUCKET = 'pictogether-photos';

export const supabase: SupabaseClient | null =
  SUPABASE_URL && SUPABASE_ANON_KEY
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

export function isSupabaseConfigured(): boolean {
  return Boolean(supabase);
}

interface RoomRow {
  id: string;
  code: string;
  title: string;
  pin: string | null;
  mode: RoomMode;
  preset_id: FilterId;
  max_shots_per_user: number;
  is_revealed: boolean;
  drive_folder_id: string | null;
  drive_folder_url: string | null;
  created_at: string;
  expires_at: string;
}

interface PhotoRow {
  id: string;
  room_code: string;
  author: string;
  filter_id: FilterId;
  storage_path: string;
  public_url: string;
  likes: number;
  timestamp_label: string;
  captured_at: string;
}

function mapRoom(row: RoomRow): PartyRoom {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    pin: row.pin || '',
    mode: row.mode,
    presetId: row.preset_id,
    maxShotsPerUser: row.max_shots_per_user,
    isRevealed: row.is_revealed,
    driveFolderId: row.drive_folder_id || undefined,
    driveFolderUrl: row.drive_folder_url || undefined,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  };
}

function mapPhoto(row: PhotoRow): PhotoItem {
  return {
    id: row.id,
    roomCode: row.room_code,
    author: row.author,
    filterId: row.filter_id,
    dataUrl: row.public_url,
    storagePath: row.storage_path,
    likes: row.likes,
    likedByMe: false,
    synced: true,
    timestampLabel: row.timestamp_label,
    capturedAt: row.captured_at,
  };
}

export async function fetchRoomFromCloud(code: string): Promise<PartyRoom | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('party_rooms')
    .select('*')
    .eq('code', code.toUpperCase())
    .maybeSingle();
  if (error || !data) return null;
  return mapRoom(data as RoomRow);
}

export async function upsertRoomToCloud(room: PartyRoom): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('party_rooms').upsert({
    id: room.id,
    code: room.code.toUpperCase(),
    title: room.title,
    pin: room.pin || '',
    mode: room.mode,
    preset_id: room.presetId,
    max_shots_per_user: room.maxShotsPerUser,
    is_revealed: room.isRevealed,
    drive_folder_id: room.driveFolderId || null,
    drive_folder_url: room.driveFolderUrl || null,
    created_at: room.createdAt,
    expires_at: room.expiresAt,
  });
  if (error) throw error;
}

export async function revealRoomInCloud(code: string): Promise<void> {
  if (!supabase) return;
  await supabase.from('party_rooms').update({ is_revealed: true }).eq('code', code.toUpperCase());
}

export async function fetchPhotosFromCloud(roomCode: string): Promise<PhotoItem[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('photos')
    .select('*')
    .eq('room_code', roomCode.toUpperCase())
    .order('captured_at', { ascending: false });
  if (error || !data) return [];
  return (data as PhotoRow[]).map(mapPhoto);
}

export async function uploadPhotoToCloud(photo: PhotoItem): Promise<PhotoItem> {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');

  // Convert data URL to JPEG Blob
  const blobRes = await fetch(photo.dataUrl);
  const blob = await blobRes.blob();
  const storagePath = `${photo.roomCode.toUpperCase()}/${photo.id}.jpg`;

  const { error: uploadErr } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, blob, { contentType: 'image/jpeg', upsert: true });
  if (uploadErr) throw uploadErr;

  const { data: pubData } = supabase.storage.from(BUCKET).getPublicUrl(storagePath);
  const publicUrl = pubData.publicUrl;

  const { error: dbErr } = await supabase.from('photos').insert({
    id: photo.id,
    room_code: photo.roomCode.toUpperCase(),
    author: photo.author,
    filter_id: photo.filterId,
    storage_path: storagePath,
    public_url: publicUrl,
    likes: photo.likes,
    timestamp_label: photo.timestampLabel,
    captured_at: photo.capturedAt,
  });
  if (dbErr) throw dbErr;

  return {
    ...photo,
    dataUrl: publicUrl,
    storagePath,
    synced: true,
  };
}

export async function updatePhotoLikesInCloud(id: string, likes: number): Promise<void> {
  if (!supabase) return;
  await supabase.from('photos').update({ likes }).eq('id', id);
}

export async function deletePhotoFromCloud(id: string, storagePath?: string): Promise<void> {
  if (!supabase) return;
  if (storagePath) {
    await supabase.storage.from(BUCKET).remove([storagePath]).catch(() => undefined);
  }
  await supabase.from('photos').delete().eq('id', id);
}

export function subscribeRoomPhotos(
  roomCode: string,
  handlers: {
    onInsert: (photo: PhotoItem) => void;
    onUpdate: (photo: PhotoItem) => void;
    onDelete: (id: string) => void;
    onRoomReveal?: () => void;
  }
): RealtimeChannel | null {
  if (!supabase) return null;
  const code = roomCode.toUpperCase();
  const channel = supabase
    .channel(`room-${code}-${Date.now()}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'photos', filter: `room_code=eq.${code}` },
      (payload) => handlers.onInsert(mapPhoto(payload.new as PhotoRow))
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'photos', filter: `room_code=eq.${code}` },
      (payload) => handlers.onUpdate(mapPhoto(payload.new as PhotoRow))
    )
    .on(
      'postgres_changes',
      { event: 'DELETE', schema: 'public', table: 'photos', filter: `room_code=eq.${code}` },
      (payload) => {
        const oldRow = payload.old as { id?: string };
        if (oldRow?.id) handlers.onDelete(oldRow.id);
      }
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'party_rooms', filter: `code=eq.${code}` },
      (payload) => {
        const updated = payload.new as RoomRow;
        if (updated?.is_revealed && handlers.onRoomReveal) handlers.onRoomReveal();
      }
    )
    .subscribe();

  return channel;
}

export function unsubscribeChannel(channel: RealtimeChannel | null): void {
  if (supabase && channel) {
    void supabase.removeChannel(channel);
  }
}
