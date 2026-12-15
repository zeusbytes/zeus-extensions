/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 zeus */

import {
  BasicRateLimiter,
  DiscoverSectionType,
  type AdvancedSearchForm,
  type Chapter,
  type ChapterDetails,
  type DiscoverSection,
  type DiscoverSectionItem,
  type ExtensionImpl,
  type Form,
  type PagedResults,
  type SearchQuery,
  type SearchResultItem,
  type SortingOption,
  type SourceManga,
  type Tag,
  type TagSection,
} from "@paperback/types";
import Fuse from "fuse.js/basic";

import { MangaKAdvancedSearchForm } from "./forms/search";
import { MangaKSettingsForm } from "./forms/settings";
import type {
  ChapterResponse,
  ChaptersResponse,
  GenresResponse,
  HomeResponse,
  MangaContent,
  MangaItem,
  SearchResponse,
} from "./interfaces";
import {
  BLOCKED_GENRES,
  CONTENT_RATINGS,
  PAGE_SIZE,
  SEARCH_TAG_SECTIONS,
  SETTINGS_STATE_KEYS,
  type DiscoverMetadata,
  type PaginationMetadata,
  type SearchMetadata,
} from "./models";
import { MangaKInterceptor, URLBuilder, fetchApi, fetchManga } from "./network";
import {
  parseChapters,
  parseFeaturedItems,
  parseLatestItems,
  parseMangaDetails,
  parsePopularItems,
  parseTrendingItems,
  toSearchResultItems,
} from "./parsers";
import type MangaKConfig from "./pbconfig";

const MAX_SKIPPED_PAGES = 2;

const PAGED_SECTIONS: Record<
  string,
  { sort: string; parse: (items: MangaItem[]) => DiscoverSectionItem[] }
> = {
  trending: { sort: "views_today", parse: parseTrendingItems },
  latest: { sort: "latest", parse: parseLatestItems },
};

export class MangaKExtension implements ExtensionImpl<typeof MangaKConfig> {
  globalRateLimiter = new BasicRateLimiter("mangaKRateLimiter", {
    numberOfRequests: 150,
    bufferInterval: 1,
    ignoreImages: true,
  });

  mangaKInterceptor = new MangaKInterceptor();

  async initialise(): Promise<void> {
    this.globalRateLimiter.registerInterceptor();
    this.mangaKInterceptor.registerInterceptor();
  }

  private maximumContentRating(): number {
    const rating = Application.getState(SETTINGS_STATE_KEYS.MAXIMUM_CONTENT_RATING);
    const index = CONTENT_RATINGS.findIndex((option) => option === rating);
    return index < 0 ? CONTENT_RATINGS.length - 1 : index;
  }

  private genreContentRatingFiltering(): boolean {
    return Application.getState(SETTINGS_STATE_KEYS.FILTER_GENRE_CONTENT_RATING) === true;
  }

  private isAllowed(manga: MangaContent, maximum: number, filterGenres: boolean): boolean {
    const rating = manga.content_rating;
    if (rating != null) {
      const index = CONTENT_RATINGS.findIndex((option) => option === rating.toLowerCase());
      // Unrecognized ratings are treated as the most restrictive.
      return (index < 0 ? CONTENT_RATINGS.length - 1 : index) <= maximum;
    }
    // Undetermined rating: the adult flag imposes an erotica floor.
    if (manga.is_adult === true && maximum < 2) return false;
    if (
      filterGenres &&
      manga.genres?.some((genre) =>
        BLOCKED_GENRES.some(
          (blocked) =>
            blocked === genre.name.trim().toLowerCase() ||
            blocked === genre.slug.trim().toLowerCase(),
        ),
      )
    ) {
      return false;
    }
    return true;
  }

  private async filterContent<T extends MangaContent & { id: string }>(items: T[]): Promise<T[]> {
    const maximum = this.maximumContentRating();
    const filterGenres = this.genreContentRatingFiltering();
    if (maximum >= CONTENT_RATINGS.length - 1 && !filterGenres) return items;

    const needsDetails = (item: T): boolean =>
      item.content_rating === undefined ||
      (item.content_rating === null && filterGenres && !item.genres);
    const allowed = await Promise.all(
      items.map(async (item) => {
        // Some listings omit the content rating or genres; validate against the details.
        const manga: MangaContent = needsDetails(item) ? await fetchManga(item.id) : item;
        return this.isAllowed(manga, maximum, filterGenres);
      }),
    );
    return items.filter((_, index) => allowed[index]);
  }

  async getMangaDetails(mangaId: string): Promise<SourceManga> {
    return parseMangaDetails(await fetchManga(mangaId), mangaId);
  }

  async getChapters(sourceManga: SourceManga): Promise<Chapter[]> {
    const data = await fetchApi<ChaptersResponse["data"]>(
      `titles/${encodeURIComponent(sourceManga.mangaId)}/chapters`,
    );
    return parseChapters(data.chapters, sourceManga);
  }

  async getChapterDetails(chapter: Chapter): Promise<ChapterDetails> {
    const mangaId = chapter.sourceManga.mangaId;
    const data = await fetchApi<ChapterResponse["data"]>(
      `titles/${encodeURIComponent(mangaId)}/chapters/${encodeURIComponent(chapter.chapterId)}?include=details`,
    );
    if (!data.chapter.images?.length) {
      throw new Error(`No pages found for chapter ${chapter.chapterId}`);
    }
    return {
      id: chapter.chapterId,
      mangaId,
      pages: data.chapter.images,
    };
  }

  async getDiscoverSections(): Promise<DiscoverSection[]> {
    return [
      { id: "hero", title: "Hot This Week", type: DiscoverSectionType.featured },
      { id: "trending", title: "Trending Today", type: DiscoverSectionType.simpleCarousel },
      { id: "popular", title: "Popular Updates", type: DiscoverSectionType.simpleCarousel },
      { id: "latest", title: "Recently Updated", type: DiscoverSectionType.simpleCarousel },
    ];
  }

  async getDiscoverSectionItems(
    section: DiscoverSection,
    metadata: DiscoverMetadata | undefined,
  ): Promise<PagedResults<DiscoverSectionItem>> {
    if (!metadata) {
      const data = await fetchApi<HomeResponse["data"]>("titles/home");

      switch (section.id) {
        case "hero":
          return { items: parseFeaturedItems(await this.filterContent(data.hero)) };
        case "popular":
          return { items: parsePopularItems(await this.filterContent(data.popular)) };
        case "trending":
          return this.firstDiscoverPage(data.trending, parseTrendingItems, 1);
        case "latest": {
          // The home list is the first page of the "latest" search.
          const { page, has_next } = data.latest.pagination;
          return this.firstDiscoverPage(
            data.latest.items,
            parseLatestItems,
            has_next ? page + 1 : undefined,
          );
        }
        default:
          throw new Error(`Not implemented for ${section.id}`);
      }
    }

    const paged = PAGED_SECTIONS[section.id];
    if (!paged) {
      throw new Error("Invalid homepage section ID");
    }

    // Skip titles already shown so "See more" continues the carousel without repeats.
    const seen = new Set(metadata.seen);
    const { items, nextPage } = await this.firstNonEmptyPage(metadata.page, async (page) => {
      const url = new URLBuilder("titles")
        .addPathComponent("search")
        .addQueryParameter("page", page.toString())
        .addQueryParameter("limit", PAGE_SIZE)
        .addQueryParameter("sort", paged.sort)
        .buildUrl();
      const data = await fetchApi<SearchResponse["data"]>(url);
      const fresh = data.items.filter((item) => !seen.has(item.id));
      for (const item of fresh) {
        seen.add(item.id);
      }
      return {
        items: paged.parse(await this.filterContent(fresh)),
        hasNext: data.pagination.has_next,
      };
    });

    return { items, metadata: nextPage ? { page: nextPage, seen: [...seen] } : undefined };
  }

  /** Pages emptied by the content filter would otherwise end paging early. */
  private async firstNonEmptyPage<T>(
    page: number,
    load: (page: number) => Promise<{ items: T[]; hasNext: boolean }>,
  ): Promise<{ items: T[]; nextPage: number | undefined }> {
    for (let skipped = 0; ; skipped++, page++) {
      const { items, hasNext } = await load(page);
      if (items.length > 0 || !hasNext || skipped === MAX_SKIPPED_PAGES) {
        return { items, nextPage: hasNext ? page + 1 : undefined };
      }
    }
  }

  private async firstDiscoverPage(
    items: MangaItem[],
    parse: (items: MangaItem[]) => DiscoverSectionItem[],
    nextPage: number | undefined,
  ): Promise<PagedResults<DiscoverSectionItem>> {
    return {
      items: parse(await this.filterContent(items)),
      metadata: nextPage ? { page: nextPage, seen: items.map((item) => item.id) } : undefined,
    };
  }

  async getSettingsForm(): Promise<Form> {
    return new MangaKSettingsForm();
  }

  async getAdvancedSearchForm(
    searchQuery: SearchQuery<SearchMetadata>,
  ): Promise<AdvancedSearchForm> {
    const tagSections: TagSection[] = [...SEARCH_TAG_SECTIONS];
    const genresData = await fetchApi<GenresResponse["data"]>("genres");
    const genreTags: Tag[] = [];
    for (const genre of genresData.items) {
      // Skip genres whose slug collides with a static tag id.
      if (tagSections.some((section) => section.tags.some((tag) => tag.id === genre.slug))) {
        continue;
      }
      genreTags.push({ id: genre.slug, title: genre.name });
    }
    tagSections.push({ id: "genres", title: "Genres", tags: genreTags });

    return new MangaKAdvancedSearchForm(searchQuery, tagSections);
  }

  async getSearchResults(
    searchQuery: SearchQuery<SearchMetadata>,
    metadata: PaginationMetadata | undefined,
    _sortingOption: SortingOption | undefined,
  ): Promise<PagedResults<SearchResultItem>> {
    const page = metadata?.page ?? 1;
    const urlBuilder = new URLBuilder("titles")
      .addPathComponent("search")
      .addQueryParameter("page", page.toString())
      .addQueryParameter("limit", PAGE_SIZE);

    const {
      sort,
      contentRating,
      type,
      demographic,
      status,
      genres,
      excludedGenres,
      minCh,
      author,
    } = searchQuery.metadata ?? {};

    if (sort) {
      urlBuilder.addQueryParameter("sort", sort);
    }
    if (contentRating) {
      urlBuilder.addQueryParameter("content_rating", contentRating);
    }
    if (type?.length) {
      urlBuilder.addQueryParameter("type", type.join(","));
    }
    if (demographic?.length) {
      urlBuilder.addQueryParameter("demographic", demographic.join(","));
    }
    if (status?.length) {
      urlBuilder.addQueryParameter("status", status.join(","));
    }
    if (genres?.length) {
      urlBuilder.addQueryParameter("genres", genres.join(","));
    }
    if (excludedGenres?.length) {
      urlBuilder.addQueryParameter("exclude", excludedGenres.join(","));
    }

    if (minCh) {
      const parsedMinChapterCount = Number(minCh);
      if (Number.isNaN(parsedMinChapterCount)) {
        throw new Error("Invalid input for Minimum Chapter Count. Please enter a valid number.");
      }
      urlBuilder.addQueryParameter("min_ch", parsedMinChapterCount.toString());
    }

    const authorName = author?.trim();
    if (authorName) {
      urlBuilder.addQueryParameter("author", encodeURIComponent(authorName));
    }

    // Explicitly reduce to 50 characters to prevent a serverside error constraint.
    const title = searchQuery.title?.trim();
    if (title) {
      urlBuilder.addQueryParameter("q", encodeURIComponent(title.slice(0, 50)));
    }

    const { items, nextPage } = await this.firstNonEmptyPage(page, async (page) => {
      urlBuilder.addQueryParameter("page", page.toString());
      const data = await fetchApi<SearchResponse["data"]>(urlBuilder.buildUrl());

      // Because the native search endpoint does not match nicely,
      // do a second search pass using a local fuzzy search.
      const unsortedResults = toSearchResultItems(await this.filterContent(data.items));
      return {
        items: title
          ? new Fuse(unsortedResults, { keys: ["title"], includeScore: true })
              .search(title)
              .map((result) => result.item)
          : unsortedResults,
        hasNext: data.pagination.has_next,
      };
    });

    return { items, metadata: nextPage ? { page: nextPage } : undefined };
  }
}

export const MangaK_zeus = new MangaKExtension();
