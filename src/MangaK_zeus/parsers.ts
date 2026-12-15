/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 zeus */

import {
  ContentRating,
  type Chapter,
  type DiscoverSectionItem,
  type SearchResultItem,
  type SourceManga,
  type TagSection,
} from "@paperback/types";

import { resolveChapterNumbers } from "./chapters";
import type { ChapterItem, MangaDetails, MangaItem } from "./interfaces";
import { MANGAK_DOMAIN } from "./models";

// Convert 1997-12-31T00:00:00.000Z to "Dec 31, 1997" or "Today" or "3 days ago".
export function toShortDisplayDate(dateString?: string | null): string | undefined {
  if (!dateString) return undefined;

  const date = new Date(dateString);
  if (isNaN(date.getTime())) return undefined;

  const now = new Date();
  const diffInMs = now.getTime() - date.getTime();
  const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
  const diffInDays = Math.floor(diffInMinutes / (60 * 24));

  if (diffInMinutes < 1) {
    return "Just now";
  } else if (diffInMinutes < 60) {
    return `${diffInMinutes} minutes ago`;
  } else if (diffInMinutes < 60 * 24) {
    const hours = Math.floor(diffInMinutes / 60);
    return `${hours} hour${hours > 1 ? "s" : ""} ago`;
  } else if (diffInDays === 0) {
    return "Today";
  } else if (diffInDays === 1) {
    return "Yesterday";
  } else if (diffInDays < 7) {
    return `${diffInDays} days ago`;
  } else {
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }
}

function toSimpleItem(item: MangaItem, subtitle?: string): DiscoverSectionItem {
  return {
    type: "simpleCarouselItem",
    mangaId: item.id,
    imageUrl: item.cover,
    title: item.name,
    subtitle,
  };
}

export function parseFeaturedItems(items: MangaItem[]): DiscoverSectionItem[] {
  return items.map((item) => ({
    type: "featuredCarouselItem",
    mangaId: item.id,
    imageUrl: item.cover,
    title: item.name,
  }));
}

export function parseTrendingItems(items: MangaItem[]): DiscoverSectionItem[] {
  return items.map((item) => {
    const views = item.views ?? item.stats?.views;
    const subtitle = [
      item.rating != null ? `⭐ ${item.rating}` : undefined,
      views != null ? `🔥 ${views}` : undefined,
    ]
      .filter(Boolean)
      .join(" ");
    return toSimpleItem(item, subtitle || undefined);
  });
}

export function parsePopularItems(items: MangaItem[]): DiscoverSectionItem[] {
  return items.map((item) => toSimpleItem(item, toShortDisplayDate(item.updated_at)));
}

export function parseLatestItems(items: MangaItem[]): DiscoverSectionItem[] {
  return items.map((item) =>
    toSimpleItem(
      item,
      item.latest_chapters?.[0]?.name ?? toShortDisplayDate(item.updated_at) ?? item.status,
    ),
  );
}

export function toSearchResultItems(items: MangaItem[]): SearchResultItem[] {
  return items.map((item) => ({
    mangaId: item.id,
    title: item.name,
    imageUrl: item.cover,
    subtitle: toItemSubtitle(item),
  }));
}

function toItemSubtitle(item: MangaItem): string | undefined {
  return item.latest_chapters?.[0] ? `Ch. ${item.latest_chapters[0].number}` : item.status;
}

// Mirrors the content filter: unrecognized ratings are the most restrictive,
// and an unset rating with the adult flag has an erotica floor.
function toContentRating(manga: MangaDetails): ContentRating {
  if (manga.content_rating == null) {
    return manga.is_adult === true ? ContentRating.ADULT : ContentRating.MATURE;
  }
  switch (manga.content_rating.toLowerCase()) {
    case "safe":
      return ContentRating.EVERYONE;
    case "suggestive":
      return ContentRating.MATURE;
    default:
      return ContentRating.ADULT;
  }
}

export function parseMangaDetails(manga: MangaDetails, mangaId: string): SourceManga {
  const titles = [manga.name];
  for (const altName of manga.alt_names ?? []) {
    if (!titles.includes(altName.name)) {
      titles.push(altName.name);
    }
  }

  const tagSections: TagSection[] = [];

  if (manga.genres?.length) {
    tagSections.push({
      id: "genres",
      title: "Genres",
      tags: manga.genres.map((genre) => ({ id: genre.slug, title: genre.name })),
    });
  }

  if (manga.tags?.length) {
    tagSections.push({
      id: "tags",
      title: "Tags",
      tags: manga.tags.map((tag) => ({ id: tag.slug, title: tag.name })),
    });
  }

  if (manga.formats?.length) {
    tagSections.push({
      id: "formats",
      title: "Formats",
      tags: manga.formats.map((format) => ({ id: format.slug, title: format.name })),
    });
  }

  if (manga.type) {
    tagSections.push({
      id: "type",
      title: "Type",
      tags: [{ id: manga.type.slug, title: manga.type.name }],
    });
  }

  if (manga.content_rating) {
    tagSections.push({
      id: "contentRating",
      title: "Content Rating",
      tags: [
        {
          id: manga.content_rating,
          title: manga.content_rating.charAt(0).toUpperCase() + manga.content_rating.slice(1),
        },
      ],
    });
  }

  return {
    mangaId,
    mangaInfo: {
      thumbnailUrl: manga.cover,
      synopsis: manga.summary,
      primaryTitle: titles[0],
      secondaryTitles: titles.slice(1),
      contentRating: toContentRating(manga),
      status: manga.status?.toLowerCase() ?? "unknown",
      author: manga.authors?.length
        ? manga.authors.map((author) => author.name).join(", ")
        : "Unknown",
      artist: manga.artists?.length
        ? manga.artists.map((artist) => artist.name).join(", ")
        : "Unknown",
      tagGroups: tagSections,
      artworkUrls: [manga.cover],
      shareUrl: `${MANGAK_DOMAIN}${manga.url}`,
    },
  };
}

export function parseChapters(chapterItems: ChapterItem[], sourceManga: SourceManga): Chapter[] {
  return resolveChapterNumbers(chapterItems).map(({ chapter, chapNum }) => ({
    chapterId: chapter.id,
    sourceManga,
    langCode: "🇬🇧",
    chapNum,
    title: chapter.name,
    publishDate: new Date(chapter.updated_at),
  }));
}
