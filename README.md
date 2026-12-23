# Pictogether — Kamera Retro Kolaboratif & Kolase Instan

Website fotografi mobile-first (PWA) dengan filter digicam/analog real-time, **Party Room** via QR/link, sinkronisasi **Supabase (Database + Storage + Realtime)**, fallback lokal **IndexedDB**, ekspor `.ZIP`, integrasi **Google Drive (opsional)**, dan **Studio Kolase** siap posting ke media sosial.

## 1. Menjalankan di Lokal
```bash
npm install
npm run dev
```

## 2. Menghubungkan ke Supabase (Wajib untuk Multi-HP Real-Time)
1. Buat project gratis di [supabase.com](https://supabase.com/).
2. Buka **SQL Editor** → salin & jalankan seluruh isi file [`supabase/schema.sql`](supabase/schema.sql).
   *(Otomatis membuat tabel `party_rooms`, `photos`, bucket `pictogether-photos`, RLS Guest Mode, dan mengaktifkan Realtime.)*
3. Buka **Project Settings → API**, salin **Project URL** dan **anon public key**.
4. Salin `.env.example` menjadi `.env`, lalu isi:
   ```env
   VITE_SUPABASE_URL=https://xxxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGci...
   ```
5. Jalankan ulang `npm run dev` (atau masukkan kedua variable di **Vercel/Netlify → Environment Variables** saat deploy).

> Tanpa `.env` Supabase, aplikasi tetap berjalan lancar menggunakan **IndexedDB lokal** (offline demo room `KOTA26`).

## 3. Build & Deploy (Vercel / Netlify)
```bash
npm run build
```
Push folder ini ke GitHub lalu hubungkan ke **Vercel** atau **Netlify** (`Build command`: `npm run build`, `Output dir`: `dist`). File `vercel.json` dan PWA (`manifest.webmanifest` + `sw.js`) sudah siap pakai.

## 4. Integrasi Google Drive (Opsional)
Jika ingin backup foto otomatis ke Google Drive host, isi juga:
```env
VITE_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
```
