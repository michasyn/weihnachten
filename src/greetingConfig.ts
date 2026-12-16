/**
 * Persönlicher Weihnachtsgruß
 * ------------------------------------------------------------
 * Hier können der Grußtext und der Absender einfach angepasst
 * werden, bevor die Seite auf GitHub Pages veröffentlicht wird.
 */

export const GREETING_TITLE = 'Frohe Weihnachten';

export const GREETING_TEXT = `Wenn draußen leise der Schnee fällt und im warmen Kerzenschein die Zeit für einen Moment stillsteht, möchten wir dir von Herzen danken.

Wir wünschen dir besinnliche, lichterfüllte Weihnachtstage voller Ruhe, Geborgenheit und kleiner Wunder – sowie einen glücklichen, gesunden Start in ein wunderbares neues Jahr.`;

export const GREETING_SENDER = 'Herzliche Grüße, Deine Familie';

export interface BackgroundMusicTrack {
  id: number;
  label: string;
  src: string;
}

/** Relative Pfade zu den drei Hintergrundmusik-Stücken (GitHub-Pages-kompatibel) */
export const BACKGROUND_MUSIC_TRACKS: readonly BackgroundMusicTrack[] = [
  {
    id: 1,
    label: 'Leise rieselt der Schnee - Ambient',
    src: './assets/aistudio/christmas-01_a2f3b4a4.mp3',
  },
  {
    id: 2,
    label: 'Christmas Jazz',
    src: './assets/aistudio/christmas-02_3d3128fa.mp3',
  },
  {
    id: 3,
    label: 'Fröhliche Weihnacht - Chillhop',
    src: './assets/aistudio/christmas-03_9c7ce399.mp3',
  },
];

/** Standard-Startstück */
export const BACKGROUND_MUSIC_SRC = BACKGROUND_MUSIC_TRACKS[0].src;
