/**
 * Persönlicher Weihnachtsgruß
 * ------------------------------------------------------------
 * Hier können der Grußtext und der Absender einfach angepasst
 * werden, bevor die Seite auf GitHub Pages veröffentlicht wird.
 */

declare const __APP_VERSION__: string | undefined;

export const APP_VERSION =
  typeof __APP_VERSION__ === 'string' && __APP_VERSION__.length > 0 ? __APP_VERSION__ : '1.12';

export const GREETING_TITLE = 'Frohe Weihnachten';

export const DEFAULT_SENDER_NAME = 'Michael';
export const MAX_SENDER_NAME_LENGTH = 40;

export const GREETING_TEXT = `Wenn draußen leise der Schnee fällt und im warmen Kerzenschein die Zeit für einen Moment stillsteht, möchte ich dir von Herzen danken.

Ich wünsche dir besinnliche, lichterfüllte Weihnachtstage voller Ruhe, Geborgenheit und kleiner Wunder – sowie einen glücklichen, gesunden Start in ein wunderbares neues Jahr.`;

export const GREETING_SENDER = `Herzliche Grüße, ${DEFAULT_SENDER_NAME}`;

export function sanitizeSenderName(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_SENDER_NAME_LENGTH);
}

export function getSenderNameFromUrl(): string {
  if (typeof window === 'undefined') return DEFAULT_SENDER_NAME;
  try {
    const params = new URLSearchParams(window.location.search);
    const fromParam = sanitizeSenderName(params.get('von') ?? params.get('name'));
    return fromParam || DEFAULT_SENDER_NAME;
  } catch {
    return DEFAULT_SENDER_NAME;
  }
}

export function buildPersonalGreetingUrl(senderName: string): string {
  const cleaned = sanitizeSenderName(senderName);
  if (typeof window === 'undefined') {
    return cleaned ? `?von=${encodeURIComponent(cleaned)}` : '';
  }
  const url = new URL(window.location.href);
  url.searchParams.delete('name');
  url.hash = '';
  if (cleaned) {
    url.searchParams.set('von', cleaned);
  } else {
    url.searchParams.delete('von');
  }
  return url.toString();
}

export interface BackgroundMusicTrack {
  id: number;
  label: string;
  src: string;
}

/** Relative Pfade zu den Hintergrundmusik-Stücken (GitHub-Pages-kompatibel) */
export const BACKGROUND_MUSIC_TRACKS: readonly BackgroundMusicTrack[] = [
  {
    id: 1,
    label: 'Leise rieselt der Schnee',
    src: './assets/aistudio/christmas-01_a2f3b4a4.mp3',
  },
  {
    id: 2,
    label: 'Christmas Jazz',
    src: './assets/aistudio/christmas-02_3d3128fa.mp3',
  },
  {
    id: 3,
    label: 'Fröhliche Weihnacht',
    src: './assets/aistudio/christmas-03_9c7ce399.mp3',
  },
  {
    id: 4,
    label: 'Morgen kommt...',
    src: './assets/aistudio/Morgen-Kommt-Der-Weihnachtsmann_96670496.mp3',
  },
  {
    id: 5,
    label: 'Stille Nacht',
    src: './assets/aistudio/Sille-Nacht_fe8618f9.mp3',
  },
  {
    id: 6,
    label: 'Süßer die Glocken',
    src: './assets/aistudio/Su__er-Die-Glocken_63a02238.mp3',
  },
];

/** Standard-Startstück */
export const BACKGROUND_MUSIC_SRC = BACKGROUND_MUSIC_TRACKS[0].src;
