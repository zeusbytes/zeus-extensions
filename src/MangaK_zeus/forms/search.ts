/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 zeus */

import {
  AdvancedSearchForm,
  InputRow,
  Section,
  SelectRow,
  TriStateSelectRow,
  type SearchQuery,
  type Tag,
  type TagSection,
} from "@paperback/types";

import type { SearchMetadata } from "../models";

export class MangaKAdvancedSearchForm extends AdvancedSearchForm {
  private sort: string;
  private contentRating: string;
  private type: string[];
  private demographic: string[];
  private status: string[];
  private genres: Record<string, "included" | "excluded">;
  private minCh: string;
  private author: string;

  private readonly sortOptions: Tag[];
  private readonly contentRatingOptions: Tag[];
  private readonly typeOptions: Tag[];
  private readonly demographicOptions: Tag[];
  private readonly statusOptions: Tag[];
  private readonly genreOptions: Tag[];

  constructor(searchQuery: SearchQuery<SearchMetadata>, tagSections: TagSection[]) {
    super();

    const optionsOf = (sectionId: string): Tag[] =>
      tagSections.find((section) => section.id === sectionId)?.tags ?? [];

    this.sortOptions = optionsOf("sortBy");
    this.contentRatingOptions = optionsOf("contentRating");
    this.typeOptions = optionsOf("type");
    this.demographicOptions = optionsOf("demographic");
    this.statusOptions = optionsOf("status");
    this.genreOptions = optionsOf("genres");

    const meta = searchQuery.metadata ?? {};
    this.sort = meta.sort ?? "";
    this.contentRating = meta.contentRating ?? "";
    this.type = meta.type ?? [];
    this.demographic = meta.demographic ?? [];
    this.status = meta.status ?? [];
    this.genres = {};
    for (const id of meta.genres ?? []) {
      this.genres[id] = "included";
    }
    for (const id of meta.excludedGenres ?? []) {
      this.genres[id] = "excluded";
    }
    this.minCh = meta.minCh ?? "";
    this.author = meta.author ?? "";
  }

  override getSections() {
    return [
      Section("sortBy", [
        SelectRow("sortBy", {
          title: "Sort By",
          layout: "flow",
          value: this.sort ? [this.sort] : [],
          items: this.sortOptions,
          minItemCount: 0,
          maxItemCount: 1,
          onValueChange: Application.Selector(this as MangaKAdvancedSearchForm, "handleSortChange"),
        }),
      ]),
      Section("contentRating", [
        SelectRow("contentRating", {
          title: "Content Rating",
          layout: "flow",
          value: this.contentRating ? [this.contentRating] : [],
          items: this.contentRatingOptions,
          minItemCount: 0,
          maxItemCount: 1,
          onValueChange: Application.Selector(
            this as MangaKAdvancedSearchForm,
            "handleContentRatingChange",
          ),
        }),
      ]),
      Section("type", [
        SelectRow("type", {
          title: "Type",
          layout: "flow",
          value: this.type,
          items: this.typeOptions,
          minItemCount: 0,
          maxItemCount: this.typeOptions.length,
          onValueChange: Application.Selector(this as MangaKAdvancedSearchForm, "handleTypeChange"),
        }),
      ]),
      Section("demographic", [
        SelectRow("demographic", {
          title: "Demographic",
          layout: "flow",
          value: this.demographic,
          items: this.demographicOptions,
          minItemCount: 0,
          maxItemCount: this.demographicOptions.length,
          onValueChange: Application.Selector(
            this as MangaKAdvancedSearchForm,
            "handleDemographicChange",
          ),
        }),
      ]),
      Section("status", [
        SelectRow("status", {
          title: "Status",
          layout: "flow",
          value: this.status,
          items: this.statusOptions,
          minItemCount: 0,
          maxItemCount: this.statusOptions.length,
          onValueChange: Application.Selector(
            this as MangaKAdvancedSearchForm,
            "handleStatusChange",
          ),
        }),
      ]),
      Section("genres", [
        TriStateSelectRow("genres", {
          title: "Genres",
          layout: "flow",
          value: this.genres,
          items: this.genreOptions,
          allowExclusion: true,
          allowEmptySelection: true,
          onValueChange: Application.Selector(
            this as MangaKAdvancedSearchForm,
            "handleGenresChange",
          ),
        }),
      ]),
      Section("min_ch", [
        InputRow("min_ch", {
          title: "Minimum Chapter Count",
          value: this.minCh,
          onValueChange: Application.Selector(
            this as MangaKAdvancedSearchForm,
            "handleMinChChange",
          ),
        }),
      ]),
      Section("author", [
        InputRow("author", {
          title: "Authors",
          value: this.author,
          onValueChange: Application.Selector(
            this as MangaKAdvancedSearchForm,
            "handleAuthorChange",
          ),
        }),
      ]),
    ];
  }

  async handleSortChange(value: string[]): Promise<void> {
    this.sort = value[0] ?? "";
  }

  async handleContentRatingChange(value: string[]): Promise<void> {
    this.contentRating = value[0] ?? "";
  }

  async handleTypeChange(value: string[]): Promise<void> {
    this.type = value;
  }

  async handleDemographicChange(value: string[]): Promise<void> {
    this.demographic = value;
  }

  async handleStatusChange(value: string[]): Promise<void> {
    this.status = value;
  }

  async handleGenresChange(value: Record<string, "included" | "excluded">): Promise<void> {
    this.genres = value;
  }

  async handleMinChChange(value: string): Promise<void> {
    this.minCh = value;
  }

  async handleAuthorChange(value: string): Promise<void> {
    this.author = value;
  }

  override getSearchQueryMetadata(): SearchMetadata {
    const result: SearchMetadata = {};
    if (this.sort) {
      result.sort = this.sort;
    }
    if (this.contentRating) {
      result.contentRating = this.contentRating;
    }
    if (this.type.length > 0) {
      result.type = this.type;
    }
    if (this.demographic.length > 0) {
      result.demographic = this.demographic;
    }
    if (this.status.length > 0) {
      result.status = this.status;
    }

    const includedGenres: string[] = [];
    const excludedGenres: string[] = [];
    for (const [id, state] of Object.entries(this.genres)) {
      if (state === "excluded") {
        excludedGenres.push(id);
      } else {
        includedGenres.push(id);
      }
    }
    if (includedGenres.length > 0) {
      result.genres = includedGenres;
    }
    if (excludedGenres.length > 0) {
      result.excludedGenres = excludedGenres;
    }
    if (this.minCh) {
      result.minCh = this.minCh;
    }
    if (this.author) {
      result.author = this.author;
    }
    return result;
  }
}
