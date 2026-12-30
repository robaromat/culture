import { effect } from '@preact/signals';
import { adoptGenres, applyGenres, needsGenres } from '../model/genres';
import { fetchGenres } from '../providers/tmdb';
import { ProviderError } from '../providers/types';
import { settings } from '../settings/settings';
import { showToast } from '../state/ui';
import { engine, mutate } from './store';

// Genres des films et séries : lus sur TMDB en arrière-plan, une seule fois par fiche (anciennes fiches comme nouvelles).
// Des genres choisis à la main ne sont jamais remplacés.

const WORKERS = 4;
const BATCH = 100; // un enregistrement (un commit) par lot
const tried = new Set<string>(); // pas de nouvel essai en boucle dans la même session
let running = false;

async function classify(): Promise<void> {
  if (running) return;
  running = true;
  let done = 0;
  let blocked = false;
  try {
    for (;;) {
      const todo = (engine.value?.data.value?.items ?? []).filter((i) => needsGenres(i) && !tried.has(i.id)).slice(0, BATCH);
      if (!todo.length || blocked) break;
      const found = new Map<string, string[]>();
      const queue = [...todo];
      await Promise.all(
        Array.from({ length: WORKERS }, async () => {
          for (let i = queue.shift(); i && !blocked; i = queue.shift()) {
            try {
              found.set(i.id, await fetchGenres(i.category === 'film' ? 'movie' : 'tv', i.source.id!));
            } catch (e) {
              if (e instanceof ProviderError && /Clé|connexion/i.test(e.message)) {
                blocked = true; // inutile d'insister : on reprendra à la prochaine ouverture
                return;
              }
            }
            tried.add(i.id);
          }
        }),
      );
      if (found.size) mutate((d) => applyGenres(d, found));
      done += found.size;
    }
  } finally {
    running = false;
  }
  if (done > 1) showToast(`Genres mis à jour : ${done} fiches`);
}

/** À lancer après la première synchro : range les anciens tags de genre, puis classe tout ce qui arrive. */
export function watchGenres(): void {
  effect(() => {
    const d = engine.value?.data.value;
    const key = settings.value.tmdbKey;
    if (!d) return;
    const adopt = adoptGenres(d) !== d;
    const todo = !!key && d.items.some((i) => needsGenres(i) && !tried.has(i.id));
    if (adopt || todo)
      queueMicrotask(() => {
        if (adopt) mutate(adoptGenres);
        if (todo) void classify();
      });
  });
}
