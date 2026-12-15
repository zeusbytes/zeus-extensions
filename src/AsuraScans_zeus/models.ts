/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 zeus */

import type { JSONObject } from "@paperback/types";

const AS_DOMAIN_NAME = "asurascans.com";

export const AS_DOMAIN = `https://${AS_DOMAIN_NAME}`;

export const AS_API_DOMAIN = `https://api.${AS_DOMAIN_NAME}/api`;

export const PAGE_SIZE = 20;

/** Tag section ids; full tag ids are `<sectionId>:PB:<name>`. */
export const TAG_SECTION_IDS = {
  GENRES: "0",
  STATUS: "1",
  TYPES: "2",
  ORDER: "3",
  ARTISTS: "4",
  AUTHORS: "5",
} as const;

export interface Genre {
  id: number;
  name: string;
  slug: string;
}

export interface LatestChapter {
  id: number;
  series_id: number;
  number: number;
  slug: string;
  page_count: number;
  is_premium: boolean;
  comments_enabled: boolean;
  early_access_until?: string;
  published_at: string;
  view_count: number;
  created_at: string;
  title?: string;
}

export interface Series {
  id: number;
  slug: string;
  title: string;
  alternative_titles?: string;
  description?: string;
  cover: string;
  status: string;
  type: string;
  author?: string;
  artist?: string;
  rating: number;
  last_chapter_at?: string;
  genres: Genre[];
  latest_chapters?: LatestChapter[];
  is_pinned?: boolean;
}

export interface SeriesMeta {
  total?: number;
  per_page: number;
  has_more?: boolean;
}

/** `GET {API}/series` response; `data === null` means there is no more. */
export interface SeriesData {
  data: Series[] | null;
  meta: SeriesMeta;
}

/** `GET {API}/series/{slug}` response. */
export interface SeriesDetailsData {
  series: Series;
}

/** `GET {API}/series/{slug}/chapters` response. */
export interface ChaptersData {
  data: LatestChapter[];
}

/** `GET {API}/series/{slug}/chapters/{chapter}` response. */
export interface ChapterData {
  data: {
    is_locked: boolean;
    chapter: LatestChapter & { pages: { url: string }[] };
  };
}

export interface GenresData {
  data: Genre[];
}

export interface CreatorsData {
  data: {
    artists: string[];
    authors: string[];
  };
}

/** Paged discover sections resume from an API offset. */
export interface DiscoverMetadata extends JSONObject {
  offset: number;
}

/** The user's advanced-search selections; tag ids use `<sectionId>:PB:<name>`. */
export interface SearchMetadata extends JSONObject {
  genres?: string[];
  status?: string;
  type?: string;
  order?: string;
  author?: string;
  artist?: string;
  minChapters?: string;
}

export interface SeriesSearchMetadata extends JSONObject, SeriesMeta {
  page: number;
}
