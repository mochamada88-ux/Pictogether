export type ScreenId = 'home' | 'camera' | 'party' | 'gallery' | 'collage';

export type FilterId = 'ccd2005' | 'fuji400' | 'y2kwarm' | 'bwgrain';

export type RoomMode = 'instant' | 'film_roll';

export type CollageRatio = '9:16' | '4:5' | 'strip';

export type CollageTemplate = 'scrapbook' | 'polaroid' | 'film';

export interface FilterPreset {
  id: FilterId;
  name: string;
  shortLabel: string;
  cssFilter: string;
  tintColor: string;
  tintOpacity: number;
  grain: number;
  vignette: number;
}

export interface PartyRoom {
  id: string;
  code: string;
  title: string;
  pin: string;
  mode: RoomMode;
  presetId: FilterId;
  maxShotsPerUser: number;
  isRevealed: boolean;
  driveFolderId?: string;
  driveFolderUrl?: string;
  createdAt: string;
  expiresAt: string;
}

export interface PhotoItem {
  id: string;
  roomCode: string;
  author: string;
  filterId: FilterId;
  dataUrl: string;
  storagePath?: string;
  likes: number;
  likedByMe: boolean;
  synced: boolean;
  driveFileId?: string;
  timestampLabel: string;
  capturedAt: string;
}
