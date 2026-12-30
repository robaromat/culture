// Modèle de data.json (dépôt privé culture-data). Voir le brief, section 4, ajusté après les maquettes :
// deux statuts seulement, et supprimer une fiche l'efface (l'historique reste dans les commits GitHub).

export type Category = 'livre' | 'film' | 'serie' | 'musique' | 'podcast' | 'autre';
/** « en_cours » n'est proposé que pour les séries. */
export type Status = 'a_decouvrir' | 'en_cours' | 'termine';
/** « imdb » = importé depuis une liste IMDb, pas encore complété par TMDB. */
export type Provider = 'tmdb' | 'openlibrary' | 'spotify' | 'imdb' | 'manual';
export type SpotifySubtype = 'album' | 'track' | 'artist' | 'show' | 'episode';

export type TagKind = 'tag' | 'genre';

export interface Tag {
  id: string; // « t_… »
  name: string;
  color: string; // #RRGGBB
  /** « genre » (comédie, polar…) ou tag personnel ; absent = tag créé avant la séparation. */
  kind?: TagKind;
}

export interface Availability {
  /** Fournisseurs suivis où le titre est inclus dans l'abonnement en France (catégorie flatrate). */
  providers: string[];
  checkedAt: string; // ISO 8601
}

export interface Item {
  id: string; // « i_… »
  category: Category;
  title: string;
  creator: string;
  year: number | null;
  cover: string | null; // URL, jamais de fichier stocké
  status: Status;
  rating: number; // 0 à 5, 0 = non noté
  tags: string[]; // ids de Tag (genres compris)
  /** Qui a fixé les genres ; absent = pas encore classée. */
  genresFrom?: 'tmdb' | 'tmdb-2' | 'manual';
  notes: string;
  link: string | null;
  /** id = identifiant chez le fournisseur (TMDB, clé Open Library « /works/… », id Spotify). imdbId sert à repérer les doublons. */
  source: { provider: Provider; id: string | null; subtype: SpotifySubtype | null; imdbId?: string | null };
  recommendedBy: string;
  availability?: Availability; // films et séries uniquement
  addedAt: string;
  updatedAt: string;
  finishedAt: string | null;
}

export interface DataFile {
  schemaVersion: 1;
  tags: Tag[];
  items: Item[];
}
