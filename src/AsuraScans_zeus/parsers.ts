/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 zeus */

import {
  ContentRating,
  DiscoverSectionType,
  type Chapter,
  type ChapterDetails,
  type DiscoverSection,
  type DiscoverSectionItem,
  type SearchResultItem,
  type SourceManga,
  type Tag,
  type TagSection,
} from "@paperback/types";

import { AS_DOMAIN, TAG_SECTION_IDS } from "./models";
import type { ChapterData, CreatorsData, Genre, LatestChapter, Series } from "./models";

const TAG_SEPARATORS = ["|", ":PB:", ":09C:"];

function identifyTagSeparator(tagId: string): string | undefined {
  for (const separator of TAG_SEPARATORS) {
    if (tagId.includes(separator)) {
      return separator;
    }
  }
  return undefined;
}

export function getTagsOfSection(tags: Tag[], section: string): Tag[] {
  return tags.filter((tag) => {
    const separator = identifyTagSeparator(tag.id);
    if (!separator) {
      throw new Error(`Unknown tag format: ${tag.id}`);
    }
    return tag.id.split(separator)[0] === section;
  });
}

export function pickTag(
  tags: Tag[],
  section: string,
  limit?: number,
  tagSectionName?: string,
): Tag | undefined {
  const sectionTags = getTagsOfSection(tags, section);

  if (limit !== undefined && sectionTags.length > limit) {
    throw new Error(
      `Too many tags selected for ${tagSectionName ?? section}. Please select only ${limit}, not ${sectionTags.length}.`,
    );
  }

  return sectionTags[0];
}

export function cleanTagId(tagId: string): string {
  const separator = identifyTagSeparator(tagId);
  if (!separator) {
    return tagId;
  }
  const parts = tagId.split(separator);
  return parts[1] ?? tagId;
}

const STATUS_TAGS: Tag[] = [
  { id: `${TAG_SECTION_IDS.STATUS}:PB:ongoing`, title: "Ongoing" },
  { id: `${TAG_SECTION_IDS.STATUS}:PB:completed`, title: "Completed" },
  { id: `${TAG_SECTION_IDS.STATUS}:PB:hiatus`, title: "Hiatus" },
  { id: `${TAG_SECTION_IDS.STATUS}:PB:dropped`, title: "Dropped" },
];

const TYPE_TAGS: Tag[] = [
  { id: `${TAG_SECTION_IDS.TYPES}:PB:manga`, title: "Manga" },
  { id: `${TAG_SECTION_IDS.TYPES}:PB:manhwa`, title: "Manhwa" },
  { id: `${TAG_SECTION_IDS.TYPES}:PB:manhua`, title: "Manhua" },
];

const ORDER_TAGS: Tag[] = [
  { id: `${TAG_SECTION_IDS.ORDER}:PB:asc`, title: "Ascending" },
  { id: `${TAG_SECTION_IDS.ORDER}:PB:desc`, title: "Descending" },
];

/** `Ch. 12` / `[Early Access] Ch. 12 - Title`, matching the site's labels. */
function chapterLabel(number: number, title: string | undefined, earlyAccess = false): string {
  return `${earlyAccess ? "[Early Access] " : ""}Ch. ${number}${title ? ` - ${Application.decodeHTMLEntities(title)}` : ""}`;
}

function isEarlyAccess(earlyAccessUntil: string | undefined, fallback: boolean): boolean {
  return earlyAccessUntil ? new Date(earlyAccessUntil) > new Date() : fallback;
}

export const HOME_SECTIONS: DiscoverSection[] = [
  {
    id: "featured",
    title: "Featured",
    type: DiscoverSectionType.featured,
  },
  {
    id: "latest_updates",
    title: "Latest Updates",
    type: DiscoverSectionType.chapterUpdates,
  },
  {
    id: "top_rated",
    title: "Top Rated",
    type: DiscoverSectionType.simpleCarousel,
  },
];

function newestChapter(series: Series): LatestChapter | undefined {
  return [...(series.latest_chapters ?? [])].sort(
    (a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime(),
  )[0];
}

export function parseFeaturedItems(series: Series[]): DiscoverSectionItem[] {
  return series.map((item) => ({
    type: "featuredCarouselItem",
    mangaId: item.slug,
    imageUrl: item.cover,
    title: Application.decodeHTMLEntities(item.title),
    supertitle: `★ ${item.rating.toFixed(1)}`,
    contentRating: ContentRating.MATURE,
  }));
}

export function parseLatestUpdatesItems(series: Series[]): DiscoverSectionItem[] {
  return series.flatMap((item): DiscoverSectionItem[] => {
    const chapter = newestChapter(item);
    if (!chapter) {
      return [];
    }
    return [
      {
        type: "chapterUpdatesCarouselItem",
        mangaId: item.slug,
        chapterId: chapter.slug,
        imageUrl: item.cover,
        title: Application.decodeHTMLEntities(item.title),
        subtitle: chapterLabel(
          chapter.number,
          chapter.title,
          isEarlyAccess(chapter.early_access_until, chapter.is_premium),
        ),
        publishDate: new Date(chapter.published_at),
        contentRating: ContentRating.MATURE,
      },
    ];
  });
}

export function parseTopRatedItems(series: Series[]): DiscoverSectionItem[] {
  return series.map((item) => ({
    type: "simpleCarouselItem",
    mangaId: item.slug,
    imageUrl: item.cover,
    title: Application.decodeHTMLEntities(item.title),
    subtitle: `★ ${item.rating.toFixed(1)}`,
    contentRating: ContentRating.MATURE,
  }));
}

function creatorTagSection(section: string, title: string, name: string | undefined): TagSection[] {
  return name
    ? [
        {
          id: section,
          title,
          tags: [{ id: `${section}:PB:${encodeURIComponent(name)}`, title: name }],
        },
      ]
    : [];
}

export function parseMangaDetails(series: Series, mangaId: string): SourceManga {
  const statusTag = STATUS_TAGS.find((tag) => tag.title.toLowerCase() === series.status);
  const typeTag = TYPE_TAGS.find((tag) => tag.title.toLowerCase() === series.type);

  const tagSections: TagSection[] = [
    {
      id: TAG_SECTION_IDS.GENRES,
      title: "Genres",
      tags: series.genres.map((genre) => ({
        id: `${TAG_SECTION_IDS.GENRES}:PB:${genre.slug}`,
        title: genre.name,
      })),
    },
  ];
  if (statusTag) {
    tagSections.push({ id: TAG_SECTION_IDS.STATUS, title: "Status", tags: [statusTag] });
  }
  if (typeTag) {
    tagSections.push({ id: TAG_SECTION_IDS.TYPES, title: "Types", tags: [typeTag] });
  }
  tagSections.push(
    ...creatorTagSection(TAG_SECTION_IDS.AUTHORS, "Authors", series.author),
    ...creatorTagSection(TAG_SECTION_IDS.ARTISTS, "Artists", series.artist),
  );

  const synopsis = (series.description ?? "")
    .replace(/<br\s*\/?>|<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .trim();

  return {
    mangaId,
    mangaInfo: {
      thumbnailUrl: series.cover,
      synopsis: Application.decodeHTMLEntities(synopsis),
      primaryTitle: Application.decodeHTMLEntities(series.title),
      secondaryTitles: (series.alternative_titles ?? "")
        .split("•")
        .map((title) => Application.decodeHTMLEntities(title.trim()))
        .filter((title) => title.length > 0),
      contentRating: ContentRating.MATURE,
      status: statusTag?.title ?? series.status.charAt(0).toUpperCase() + series.status.slice(1),
      author: series.author ?? "",
      artist: series.artist ?? "",
      tagGroups: tagSections,
      shareUrl: `${AS_DOMAIN}/comics/${mangaId}`,
    },
  };
}

export function parseChapters(chapters: LatestChapter[], sourceManga: SourceManga): Chapter[] {
  return chapters
    .filter((chapter) => !isEarlyAccess(chapter.early_access_until, chapter.is_premium))
    .map((chapter) => ({
      chapterId: chapter.slug,
      sourceManga,
      langCode: "🇺🇸",
      chapNum: chapter.number,
      title: chapterLabel(chapter.number, chapter.title),
      publishDate: new Date(chapter.published_at),
    }));
}

export function parseChapterDetails(
  data: ChapterData["data"],
  mangaId: string,
  chapterId: string,
): ChapterDetails {
  if (data.is_locked || !data.chapter.pages.length) {
    throw new Error(`No pages found for ${mangaId} ${chapterId}`);
  }
  return {
    type: "images",
    id: chapterId,
    mangaId,
    pages: data.chapter.pages.map((page) => page.url),
  };
}

export function parseSearchResults(series: Series[], queryTitle: string): SearchResultItem[] {
  const items = series.map((entry): SearchResultItem => {
    const latestChapter = newestChapter(entry);

    return {
      mangaId: entry.slug,
      title: entry.title,
      imageUrl: entry.cover,
      subtitle: latestChapter
        ? chapterLabel(
            latestChapter.number,
            latestChapter.title,
            isEarlyAccess(latestChapter.early_access_until, latestChapter.is_premium),
          )
        : "No chapters",
      contentRating: ContentRating.MATURE,
    };
  });

  // (To make migration user-friendly) Prioritize search results with exact
  // title matches by sorting them to the top.
  if (queryTitle) {
    const query = queryTitle.toLowerCase();
    items.sort((a, b) => {
      const isExactMatchA = a.title.toLowerCase() === query;
      const isExactMatchB = b.title.toLowerCase() === query;

      if (isExactMatchA && !isExactMatchB) {
        return -1;
      }
      if (!isExactMatchA && isExactMatchB) {
        return 1;
      }
      return 0;
    });
  }

  return items;
}

export function parseTags(genres: Genre[], creators: CreatorsData): TagSection[] {
  // encodeURIComponent leaves ', ! and * untouched, so encode them manually.
  const creatorTag = (section: string, name: string): Tag => ({
    id: `${section}:PB:${encodeURIComponent(name)
      .replace("'", "%27")
      .replace("!", "%21")
      .replace("*", "%2A")}`,
    title: name,
  });

  return [
    {
      id: TAG_SECTION_IDS.GENRES,
      title: "Genres",
      tags: genres.map((genre) => ({
        id: `${TAG_SECTION_IDS.GENRES}:PB:${genre.slug}`,
        title: genre.name,
      })),
    },
    {
      id: TAG_SECTION_IDS.STATUS,
      title: "Status",
      tags: STATUS_TAGS,
    },
    {
      id: TAG_SECTION_IDS.TYPES,
      title: "Types",
      tags: TYPE_TAGS,
    },
    {
      id: TAG_SECTION_IDS.ORDER,
      title: "Order",
      tags: ORDER_TAGS,
    },
    {
      id: TAG_SECTION_IDS.ARTISTS,
      title: "Artists",
      tags: creators.data.artists.map((artist) => creatorTag(TAG_SECTION_IDS.ARTISTS, artist)),
    },
    {
      id: TAG_SECTION_IDS.AUTHORS,
      title: "Authors",
      tags: creators.data.authors.map((author) => creatorTag(TAG_SECTION_IDS.AUTHORS, author)),
    },
  ];
}
