/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 zeus */

import type { JSONObject, TagSection } from "@paperback/types";

const MANGAK_DOMAIN_NAME = "mangak.io";

export const MANGAK_DOMAIN = `https://${MANGAK_DOMAIN_NAME}`;

export const MANGAK_API_DOMAIN = `https://api.${MANGAK_DOMAIN_NAME}`;

export const PAGE_SIZE = 24;

/** Every content rating MangaK's API returns, most permissive first. */
export const CONTENT_RATINGS = ["safe", "suggestive", "erotica", "pornographic"] as const;

/** Genres MangaK never uses but that may appear on mis-tagged titles. */
export const BLOCKED_GENRES = ["adult", "mature", "hentai"] as const;

export const SETTINGS_STATE_KEYS = {
  MAXIMUM_CONTENT_RATING: "mangak_maximum_content_rating",
  FILTER_GENRE_CONTENT_RATING: "mangak_filter_genre_content_rating",
} as const;

export const SEARCH_TAG_SECTIONS: TagSection[] = [
  {
    id: "sortBy",
    title: "Sort By",
    tags: [
      { id: "latest", title: "Latest" },
      { id: "newest", title: "Newest" },
      { id: "popular", title: "Most Followed" },
      { id: "rating", title: "Highest Rating" },
      { id: "views_today", title: "Most Viewed: Today" },
      { id: "views_7days", title: "Most Viewed: 7 Days" },
      { id: "views_30days", title: "Most Viewed: 30 Days" },
      { id: "views", title: "Most Viewed: All Time" },
      { id: "chapters", title: "Most Chapters" },
      { id: "alphabetical", title: "A-Z" },
    ],
  },
  {
    id: "contentRating",
    title: "Content Rating",
    tags: [
      { id: "safe", title: "Safe" },
      { id: "suggestive", title: "Suggestive" },
      { id: "erotica", title: "Erotica" },
      { id: "pornographic", title: "Pornographic" },
    ],
  },
  {
    id: "type",
    title: "Type",
    tags: [
      { id: "manga", title: "Manga" },
      { id: "manhwa", title: "Manhwa" },
      { id: "manhua", title: "Manhua" },
    ],
  },
  {
    id: "demographic",
    title: "Demographic",
    tags: [
      { id: "shounen", title: "Shounen" },
      { id: "shoujo", title: "Shoujo" },
      { id: "seinen", title: "Seinen" },
      { id: "josei", title: "Josei" },
    ],
  },
  {
    id: "status",
    title: "Status",
    tags: [
      { id: "ongoing", title: "Ongoing" },
      { id: "completed", title: "Completed" },
      { id: "hiatus", title: "Hiatus" },
      { id: "cancelled", title: "Cancelled" },
    ],
  },
];

export interface SearchMetadata extends JSONObject {
  sort?: string;
  contentRating?: string;
  type?: string[];
  demographic?: string[];
  status?: string[];
  genres?: string[];
  excludedGenres?: string[];
  minCh?: string;
  author?: string;
}

export interface PaginationMetadata extends JSONObject {
  page: number;
}

export interface DiscoverMetadata extends JSONObject {
  page: number;
  seen: string[];
}
