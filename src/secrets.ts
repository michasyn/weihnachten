import type { CountdownCopy } from './i18n/types';

export type SecretId =
  | 'moon-aurora'
  | 'shooting-star'
  | 'mehr-lametta'
  | 'santa-laugh'
  | 'all-lights'
  | 'angel-choir'
  | 'sleigh-flyby'
  | 'shake-bulldozer'
  | 'tree-fire'
  | 'snowball-snowman';

export interface SecretDefinition {
  id: SecretId;
  title: string;
  discoveredText: string;
  hint: string;
}

export const CHRISTMAS_SECRETS: SecretDefinition[] = [
  {
    id: 'moon-aurora',
    title: 'Polarlicht am Mond',
    discoveredText: 'Du hast das magische Polarlicht über dem Nachthimmel heraufbeschworen.',
    hint: 'Tippe mehrmals auf den Mond am Nachthimmel.',
  },
  {
    id: 'shooting-star',
    title: 'Sternschnuppe gefangen',
    discoveredText: 'Du hast eine goldene Sternschnuppe gefangen – ein Wunsch geht in Erfüllung!',
    hint: 'Achte auf den Nachthimmel und tippe schnell auf eine fallende Sternschnuppe.',
  },
  {
    id: 'mehr-lametta',
    title: 'Früher war mehr Lametta!',
    discoveredText: 'Du hast die legendäre goldene Lametta-Girlande entdeckt.',
    hint: 'Wechsle unten die Girlanden durch, bis echtes Gold glitzert.',
  },
  {
    id: 'santa-laugh',
    title: 'Weihnachtsmann gekitzelt',
    discoveredText:
      'Du hast den Weihnachtsmann zum Lachen gebracht und sein magisches Wackel-Geschenk erhalten!',
    hint: 'Tippe den Weihnachtsmann an, wenn er unten links vorbeischaut.',
  },
  {
    id: 'all-lights',
    title: 'Heiligabend-Glanz',
    discoveredText: 'Alle 12 Kerzen und der Weihnachtsstern erstrahlen gleichzeitig.',
    hint: 'Entzünde jede einzelne Kerze und den Stern an der Spitze.',
  },
  {
    id: 'angel-choir',
    title: 'Hallelujah!',
    discoveredText: 'Drei kleine Engel haben ihren festlichen Chor angestimmt.',
    hint: 'Hänge mindestens drei kleine Engel in die Zweige des Baumes.',
  },
  {
    id: 'sleigh-flyby',
    title: 'Schlitten vor dem Mond',
    discoveredText: 'Der Weihnachtsschlitten samt Rentieren ist vor dem Mond vorbeigezogen.',
    hint: 'Schmücke den Baum mit allen sechs Schmuck-Arten gleichzeitig.',
  },
  {
    id: 'shake-bulldozer',
    title: 'Wichtel-Bulldozer',
    discoveredText: 'Du hast den geschmückten Baum geschüttelt und den Wichtel-Bulldozer gerufen.',
    hint: 'Schüttle dein Handy kräftig (oder wedle schnell mit der Maus), wenn der Baum geschmückt ist.',
  },
  {
    id: 'tree-fire',
    title: 'Feuerwehr-Weihnachtsmann',
    discoveredText: 'Du hast den Baum entflammt – zum Glück kamen Feuerwehr-Weihnachtsmann & Engel!',
    hint: 'Was wohl passiert, wenn man sehr hastig viele Kerzen hintereinander anzündet?',
  },
  {
    id: 'snowball-snowman',
    title: 'Frecher Schneemann',
    discoveredText: 'Du hast den frechen Schneemann im Schnee entdeckt – voll getroffen!',
    hint: 'Tippe links neben dem Baum in den Schnee – und dann auf deinen neuen Winterfreund.',
  },
];

const SECRETS_STORAGE_KEY = 'weihnachtsbaum-discovered-secrets-v1';

const VALID_SECRET_IDS = new Set<string>(CHRISTMAS_SECRETS.map((s) => s.id));

export function loadDiscoveredSecrets(): SecretId[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SECRETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is SecretId => typeof item === 'string' && VALID_SECRET_IDS.has(item));
  } catch {
    return [];
  }
}

export function saveDiscoveredSecrets(ids: SecretId[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SECRETS_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export interface ChristmasCountdownInfo {
  headline: string;
  detail: string;
  isHoliday: boolean;
}

const DEFAULT_COUNTDOWN_COPY: CountdownCopy = {
  christmasEveHeadline: 'Heute ist Heiligabend!',
  christmasEveDetail: 'Wundervolle & lichterfüllte Weihnachten',
  christmasDaysHeadline: 'Frohe Weihnachten!',
  christmasDaysDetail: 'Genieße die gemütlichen Festtage',
  formatDaysHeadline: (days) => `Noch ${days} ${days === 1 ? 'Tag' : 'Tage'}`,
  formatDaysDetail: (hours, minutes) => `${hours} Std. · ${minutes} Min. bis zur Heiligen Nacht`,
  formatHoursHeadline: (hours, minutes) =>
    hours > 0 ? `Noch ${hours} Std., ${minutes} Min.` : `Noch ${minutes} Min.`,
  hoursDetail: 'Bis zur Heiligen Nacht',
};

/**
 * Computes a localized countdown to Christmas Eve (December 24, 00:00 local time).
 */
export function getChristmasCountdown(
  now: Date = new Date(),
  copy: CountdownCopy = DEFAULT_COUNTDOWN_COPY
): ChristmasCountdownInfo {
  const month = now.getMonth(); // 0-indexed (11 = December)
  const day = now.getDate();

  if (month === 11 && day === 24) {
    return {
      headline: copy.christmasEveHeadline,
      detail: copy.christmasEveDetail,
      isHoliday: true,
    };
  }

  if (month === 11 && (day === 25 || day === 26)) {
    return {
      headline: copy.christmasDaysHeadline,
      detail: copy.christmasDaysDetail,
      isHoliday: true,
    };
  }

  const targetYear = month === 11 && day > 26 ? now.getFullYear() + 1 : now.getFullYear();
  const target = new Date(targetYear, 11, 24, 0, 0, 0, 0);
  const diffMs = Math.max(0, target.getTime() - now.getTime());
  const totalMinutes = Math.ceil(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days >= 1) {
    return {
      headline: copy.formatDaysHeadline(days),
      detail: copy.formatDaysDetail(hours, minutes),
      isHoliday: false,
    };
  }

  return {
    headline: copy.formatHoursHeadline(hours, minutes),
    detail: copy.hoursDetail,
    isHoliday: false,
  };
}
