/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 zeus */

import {
  BasicRateLimiter,
  type AdvancedSearchForm,
  type Chapter,
  type ChapterDetails,
  type DiscoverSection,
  type DiscoverSectionItem,
  type ExtensionImpl,
  type PagedResults,
  type SearchQuery,
  type SearchResultItem,
  type SortingOption,
  type SourceManga,
  type Tag,
} from "@paperback/types";

import { AsuraAdvancedSearchForm } from "./forms/search";
import {
  AS_API_DOMAIN,
  PAGE_SIZE,
  TAG_SECTION_IDS,
  type ChapterData,
  type ChaptersData,
  type CreatorsData,
  type DiscoverMetadata,
  type GenresData,
  type SearchMetadata,
  type SeriesData,
  type SeriesDetailsData,
  type SeriesSearchMetadata,
} from "./models";
import { AsuraInterceptor, URLBuilder, fetchApiJson } from "./network";
import {
  HOME_SECTIONS,
  cleanTagId,
  getTagsOfSection,
  parseChapterDetails,
  parseChapters,
  parseFeaturedItems,
  parseLatestUpdatesItems,
  parseMangaDetails,
  parseSearchResults,
  parseTags,
  parseTopRatedItems,
  pickTag,
} from "./parsers";
import type AsuraScansConfig from "./pbconfig";

function toSearchTags(searchMetadata: SearchMetadata | undefined): Tag[] {
  const tags: Tag[] = [];
  const addTag = (id: string | undefined): void => {
    if (id) {
      tags.push({ id, title: id });
    }
  };

  for (const id of searchMetadata?.genres ?? []) {
    tags.push({ id, title: id });
  }
  addTag(searchMetadata?.status);
  addTag(searchMetadata?.type);
  addTag(searchMetadata?.order);
  addTag(searchMetadata?.author);
  addTag(searchMetadata?.artist);

  return tags;
}

export class AsuraScansExtension implements ExtensionImpl<typeof AsuraScansConfig> {
  globalRateLimiter = new BasicRateLimiter("asuraScansRateLimiter", {
    numberOfRequests: 4,
    bufferInterval: 1,
    ignoreImages: true,
  });

  asuraInterceptor = new AsuraInterceptor("asuraScans");

  async initialise(): Promise<void> {
    this.globalRateLimiter.registerInterceptor();
    this.asuraInterceptor.registerInterceptor();
  }

  /** Chapters requested alongside the details, which the app asks for next. */
  private prefetchedChapters?: { mangaId: string; request: Promise<ChaptersData> };

  async getMangaDetails(mangaId: string): Promise<SourceManga> {
    const request = fetchApiJson<ChaptersData>(`${AS_API_DOMAIN}/series/${mangaId}/chapters`);
    request.catch(() => undefined);
    this.prefetchedChapters = { mangaId, request };

    const data = await fetchApiJson<SeriesDetailsData>(`${AS_API_DOMAIN}/series/${mangaId}`);
    return parseMangaDetails(data.series, mangaId);
  }

  async getChapters(sourceManga: SourceManga): Promise<Chapter[]> {
    const prefetched = this.prefetchedChapters;
    this.prefetchedChapters = undefined;
    const data = await (prefetched?.mangaId === sourceManga.mangaId
      ? prefetched.request
      : fetchApiJson<ChaptersData>(`${AS_API_DOMAIN}/series/${sourceManga.mangaId}/chapters`));
    return parseChapters(data.data, sourceManga);
  }

  async getChapterDetails(chapter: Chapter): Promise<ChapterDetails> {
    const mangaId = chapter.sourceManga.mangaId;
    const data = await fetchApiJson<ChapterData>(
      `${AS_API_DOMAIN}/series/${mangaId}/chapters/${chapter.chapterId}`,
    );
    return parseChapterDetails(data.data, mangaId, chapter.chapterId);
  }

  async getDiscoverSections(): Promise<DiscoverSection[]> {
    return HOME_SECTIONS;
  }

  async getDiscoverSectionItems(
    section: DiscoverSection,
    metadata: DiscoverMetadata | undefined,
  ): Promise<PagedResults<DiscoverSectionItem>> {
    const offset = metadata?.offset ?? 0;
    const fetchSeries = (sort: string) =>
      fetchApiJson<SeriesData>(
        `${AS_API_DOMAIN}/series?sort=${sort}&limit=${PAGE_SIZE}&offset=${offset}`,
      );
    const next = (data: SeriesData): DiscoverMetadata | undefined =>
      data.meta.has_more ? { offset: offset + PAGE_SIZE } : undefined;

    switch (section.id) {
      case "featured": {
        const data = await fetchSeries("latest");
        return { items: parseFeaturedItems((data.data ?? []).filter((item) => item.is_pinned)) };
      }
      case "latest_updates": {
        // Pinned series lead the first page and are already shown as featured.
        const data = await fetchSeries("latest");
        const items = (data.data ?? []).filter((item) => !item.is_pinned);
        return { items: parseLatestUpdatesItems(items), metadata: next(data) };
      }
      case "top_rated": {
        const data = await fetchSeries("rating");
        return { items: parseTopRatedItems(data.data ?? []), metadata: next(data) };
      }
      default:
        throw new Error(`Not implemented for ${section.id}`);
    }
  }

  async getAdvancedSearchForm(
    searchQuery: SearchQuery<SearchMetadata>,
  ): Promise<AdvancedSearchForm> {
    const [genres, creators] = await Promise.all([
      fetchApiJson<GenresData>(`${AS_API_DOMAIN}/genres`),
      fetchApiJson<CreatorsData>(`${AS_API_DOMAIN}/creators`),
    ]);

    return new AsuraAdvancedSearchForm(searchQuery, parseTags(genres.data, creators));
  }

  async getSearchResults(
    searchQuery: SearchQuery<SearchMetadata>,
    metadata: SeriesSearchMetadata | undefined,
    _sortingOption: SortingOption | undefined,
  ): Promise<PagedResults<SearchResultItem>> {
    const page = metadata?.page ?? 1;

    const urlBuilder = new URLBuilder(AS_API_DOMAIN).addPathComponent("series");

    if (searchQuery.title) {
      urlBuilder.addQueryParameter("search", encodeURIComponent(searchQuery.title));
    }

    const tags = toSearchTags(searchQuery.metadata);

    const typeTag = pickTag(tags, TAG_SECTION_IDS.TYPES, 1, "Type");
    if (typeTag) {
      urlBuilder.addQueryParameter("type", cleanTagId(typeTag.id));
    }

    const statusTag = pickTag(tags, TAG_SECTION_IDS.STATUS, 1, "Status");
    if (statusTag) {
      urlBuilder.addQueryParameter("status", cleanTagId(statusTag.id));
    }

    urlBuilder
      .addQueryParameter("sort", "latest")
      .addQueryParameter("order", cleanTagId(pickTag(tags, TAG_SECTION_IDS.ORDER)?.id ?? "desc"))
      .addQueryParameter("limit", PAGE_SIZE)
      .addQueryParameter("offset", (page - 1) * PAGE_SIZE);

    const genreTags = getTagsOfSection(tags, TAG_SECTION_IDS.GENRES);
    if (genreTags.length > 0) {
      const genreIds = genreTags.map((tag) => cleanTagId(tag.id));
      urlBuilder.addQueryParameter("genres", genreIds.join(","));
    }

    const authorTag = pickTag(tags, TAG_SECTION_IDS.AUTHORS, 1, "Authors");
    const artistTag = pickTag(tags, TAG_SECTION_IDS.ARTISTS, 1, "Artists");
    if (authorTag && artistTag) {
      throw new Error("Please select either Author or Artist tags, not both.");
    } else if (authorTag) {
      urlBuilder.addQueryParameter(
        "author",
        encodeURIComponent(decodeURIComponent(cleanTagId(authorTag.id))),
      );
    } else if (artistTag) {
      urlBuilder.addQueryParameter(
        "artist",
        encodeURIComponent(decodeURIComponent(cleanTagId(artistTag.id))),
      );
    }

    const minChapters = searchQuery.metadata?.minChapters;
    if (minChapters) {
      const value = Number(minChapters);
      if (isNaN(value)) {
        throw new Error("Invalid input for Minimum Chapters. Please enter a valid number.");
      }

      urlBuilder.addQueryParameter("min_chapters", value);
    }

    const seriesData = await fetchApiJson<SeriesData>(urlBuilder.buildUrl());
    if (seriesData.data === null) {
      return { items: [] };
    }

    return {
      items: parseSearchResults(seriesData.data, searchQuery.title),
      metadata: seriesData.meta.has_more ? { ...seriesData.meta, page: page + 1 } : undefined,
    };
  }
}

export const AsuraScans_zeus = new AsuraScansExtension();
