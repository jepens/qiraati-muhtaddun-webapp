import { useEffect, useRef } from 'react';
import { SITE_INFO } from '@/lib/siteInfo';

// Layar kunci dan notifikasi HP (Media Session API): nama surat dan ayat, qari, serta tombol
// putar/jeda/berikutnya/sebelumnya. Tanpa ini HP hanya menampilkan judul halaman, dan tombolnya
// tidak tahu tentang ayat.

export type MediaAction = 'play' | 'pause' | 'stop' | 'nexttrack' | 'previoustrack';

export const MEDIA_ACTIONS: MediaAction[] = ['play', 'pause', 'stop', 'nexttrack', 'previoustrack'];

/** Tombol yang tidak tersedia (mis. "berikutnya" di ayat terakhir) diberi null supaya tersembunyi. */
export type MediaHandlers = Partial<Record<MediaAction, (() => void) | null>>;

export interface MediaTrack {
  title: string;
  artist: string;
  album: string;
}

export type MediaPlaybackState = 'playing' | 'paused' | 'none';

const ARTWORK: MediaImage[] = [
  { src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
  { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
];

/** Judul di layar kunci untuk satu ayat, atau untuk satu surat utuh (ayat null). */
export function quranMediaTrack(options: {
  surahName: string;
  ayat: number | null;
  ayatCount: number;
  qariName: string | undefined;
}): MediaTrack {
  const { surahName, ayat, ayatCount, qariName } = options;
  return {
    title: ayat === null ? `${surahName} · Satu surat` : `${surahName} · Ayat ${ayat} dari ${ayatCount}`,
    artist: qariName?.trim() || 'Murattal',
    album: `Al-Qur'an · ${SITE_INFO.name}`,
  };
}

const getMediaSession = (): MediaSession | null =>
  typeof navigator !== 'undefined' && 'mediaSession' in navigator ? navigator.mediaSession : null;

/**
 * Hubungkan pemutar ke layar kunci. `track` null berarti tidak ada yang diputar atau dijeda:
 * layar kunci dikosongkan. Handler dibaca lewat ref, jadi boleh berganti tiap render; tombol
 * didaftarkan ulang hanya bila ketersediaannya berubah.
 */
export function useMediaSession(track: MediaTrack | null, state: MediaPlaybackState, handlers: MediaHandlers) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  const title = track?.title;
  const artist = track?.artist;
  const album = track?.album;

  useEffect(() => {
    const session = getMediaSession();
    if (!session) return;
    if (title === undefined || typeof MediaMetadata === 'undefined') {
      session.metadata = null;
      return;
    }
    session.metadata = new MediaMetadata({ title, artist, album, artwork: ARTWORK });
  }, [title, artist, album]);

  useEffect(() => {
    const session = getMediaSession();
    if (session) session.playbackState = state;
  }, [state]);

  const available = MEDIA_ACTIONS.map((action) => (handlers[action] ? '1' : '0')).join('');
  useEffect(() => {
    const session = getMediaSession();
    if (!session) return;
    MEDIA_ACTIONS.forEach((action, index) => {
      try {
        session.setActionHandler(action, available[index] === '1' ? () => handlersRef.current[action]?.() : null);
      } catch {
        // Peramban yang tidak mengenal tombol ini: abaikan.
      }
    });
  }, [available]);

  // Meninggalkan halaman baca: jangan tinggalkan kontrol yang tidak bisa berbuat apa-apa.
  useEffect(() => {
    return () => {
      const session = getMediaSession();
      if (!session) return;
      session.metadata = null;
      session.playbackState = 'none';
      for (const action of MEDIA_ACTIONS) {
        try {
          session.setActionHandler(action, null);
        } catch {
          // abaikan
        }
      }
    };
  }, []);
}
