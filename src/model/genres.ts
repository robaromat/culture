import { fold } from './filter';
import { TAG_COLORS } from './ops';
import type { DataFile, Item, Tag } from './types';

// Genres (comédie, polar…) : des tags marqués kind = 'genre', gérés à part des tags personnels (« en famille », « Robin only »…).
// Pour les films et séries, ils viennent de TMDB.

/** Noms des genres d'après les identifiants TMDB (films et séries). Un genre absent d'ici garde le nom donné par TMDB. */
const TMDB_GENRES: Record<number, string[]> = {
  28: ['action'], 12: ['aventure'], 16: ['animation'], 35: ['comédie'], 80: ['polar'], 99: ['documentaire'], 18: ['drame'],
  10751: ['jeunesse'], 14: ['fantastique'], 36: ['historique'], 27: ['horreur'], 10402: ['musical'], 9648: ['mystère'],
  10770: ['téléfilm'], 10749: ['romance'], 878: ['science-fiction'], 53: ['thriller'], 10752: ['guerre'], 37: ['western'],
  // Séries
  10759: ['action', 'aventure'], 10762: ['jeunesse'], 10765: ['science-fiction', 'fantastique'], 10766: ['romance'], 10768: ['guerre'],
  10763: ['actualités'], 10764: ['téléréalité'], 10767: ['talk-show'],
};
const KNOWN = [...new Set(Object.values(TMDB_GENRES).flat())];

export const isGenre = (t: Tag) => t.kind === 'genre';
export const genreNames = (genres: readonly { id: number; name?: string }[]): string[] => [
  ...new Set(genres.flatMap((g) => TMDB_GENRES[g.id] ?? (g.name?.trim() ? [g.name.trim().toLocaleLowerCase('fr')] : []))),
];

/** Classement actuel. « tmdb » = premier classement (v1.4.0), où quelques genres étaient ignorés : à refaire une fois. */
const DONE = 'tmdb-2' as const;
const settled = (i: Item) => i.genresFrom === 'manual' || i.genresFrom === DONE;

/** Film ou série TMDB dont les genres n'ont pas encore été fixés (ni par TMDB, ni à la main). */
export const needsGenres = (i: Item) => (i.category === 'film' || i.category === 'serie') && i.source.provider === 'tmdb' && !!i.source.id && !settled(i);

/** Tags d'avant la séparation : ceux qui portent un nom de genre (« comédie », « documentaire ») deviennent des genres. */
export function adoptGenres(d: DataFile): DataFile {
  const adopt = (t: Tag) => !t.kind && KNOWN.some((n) => fold(n) === fold(t.name));
  return d.tags.some(adopt) ? { ...d, tags: d.tags.map((t) => (adopt(t) ? { ...t, kind: 'genre' as const } : t)) } : d;
}

/**
 * Pose les genres trouvés (fiche → noms) : ils remplacent les genres de la fiche, jamais ses tags personnels.
 * Liste vide = TMDB ne sait pas : les genres présents restent. updatedAt ne change pas (ce n'est pas une modification de ta part).
 */
export function applyGenres(d0: DataFile, found: ReadonlyMap<string, string[]>): DataFile {
  const d = adoptGenres(d0);
  const tags = [...d.tags];
  const byName = new Map(tags.filter(isGenre).map((t) => [fold(t.name), t.id]));
  const idOf = (name: string) => {
    const k = fold(name);
    let id = byName.get(k);
    if (!id) {
      id = `g_${k.replace(/[^a-z0-9]+/g, '-')}`; // le même sur tous les appareils
      if (!tags.some((t) => t.id === id)) tags.push({ id, name, color: TAG_COLORS[tags.length % TAG_COLORS.length]!, kind: 'genre' });
      byName.set(k, id);
    }
    return id;
  };
  const items = d.items.map((i) => {
    const names = found.get(i.id);
    if (!names || settled(i)) return i;
    const genres = new Set(byName.values());
    const next = names.length ? [...i.tags.filter((t) => !genres.has(t)), ...names.map(idOf)] : i.tags;
    return { ...i, tags: next, genresFrom: DONE };
  });
  return { ...d, tags, items };
}
