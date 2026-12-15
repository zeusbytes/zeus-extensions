/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 zeus */

import {
  AdvancedSearchForm,
  InputRow,
  Section,
  SelectRow,
  type SearchQuery,
  type Tag,
  type TagSection,
} from "@paperback/types";

import { TAG_SECTION_IDS, type SearchMetadata } from "../models";

export class AsuraAdvancedSearchForm extends AdvancedSearchForm {
  private genres: string[];
  private status: string;
  private type: string;
  private order: string;
  private author: string;
  private artist: string;
  private minChapters: string;

  private readonly genreOptions: Tag[];
  private readonly statusOptions: Tag[];
  private readonly typeOptions: Tag[];
  private readonly orderOptions: Tag[];
  private readonly authorOptions: Tag[];
  private readonly artistOptions: Tag[];

  constructor(searchQuery: SearchQuery<SearchMetadata>, tagSections: TagSection[]) {
    super();

    const optionsOf = (sectionId: string): Tag[] =>
      tagSections.find((section) => section.id === sectionId)?.tags ?? [];

    this.genreOptions = optionsOf(TAG_SECTION_IDS.GENRES);
    this.statusOptions = optionsOf(TAG_SECTION_IDS.STATUS);
    this.typeOptions = optionsOf(TAG_SECTION_IDS.TYPES);
    this.orderOptions = optionsOf(TAG_SECTION_IDS.ORDER);
    this.authorOptions = optionsOf(TAG_SECTION_IDS.AUTHORS);
    this.artistOptions = optionsOf(TAG_SECTION_IDS.ARTISTS);

    const meta = searchQuery.metadata ?? {};
    this.genres = meta.genres ?? [];
    this.status = meta.status ?? "";
    this.type = meta.type ?? "";
    this.order = meta.order ?? "";
    this.author = meta.author ?? "";
    this.artist = meta.artist ?? "";
    this.minChapters = meta.minChapters ?? "";
  }

  override getSections() {
    return [
      Section("genres", [
        SelectRow("genres", {
          title: "Genres",
          layout: "flow",
          value: this.genres,
          items: this.genreOptions,
          minItemCount: 0,
          maxItemCount: this.genreOptions.length,
          onValueChange: Application.Selector(
            this as AsuraAdvancedSearchForm,
            "handleGenresChange",
          ),
        }),
      ]),
      Section("status", [
        SelectRow("status", {
          title: "Status",
          layout: "flow",
          value: this.status ? [this.status] : [],
          items: this.statusOptions,
          minItemCount: 0,
          maxItemCount: 1,
          onValueChange: Application.Selector(
            this as AsuraAdvancedSearchForm,
            "handleStatusChange",
          ),
        }),
      ]),
      Section("type", [
        SelectRow("type", {
          title: "Type",
          layout: "flow",
          value: this.type ? [this.type] : [],
          items: this.typeOptions,
          minItemCount: 0,
          maxItemCount: 1,
          onValueChange: Application.Selector(this as AsuraAdvancedSearchForm, "handleTypeChange"),
        }),
      ]),
      Section("order", [
        SelectRow("order", {
          title: "Order",
          layout: "flow",
          value: this.order ? [this.order] : [],
          items: this.orderOptions,
          minItemCount: 0,
          maxItemCount: 1,
          onValueChange: Application.Selector(this as AsuraAdvancedSearchForm, "handleOrderChange"),
        }),
      ]),
      Section("author", [
        SelectRow("author", {
          title: "Author",
          layout: "flow",
          value: this.author ? [this.author] : [],
          items: this.authorOptions,
          minItemCount: 0,
          maxItemCount: 1,
          onValueChange: Application.Selector(
            this as AsuraAdvancedSearchForm,
            "handleAuthorChange",
          ),
        }),
      ]),
      Section("artist", [
        SelectRow("artist", {
          title: "Artist",
          layout: "flow",
          value: this.artist ? [this.artist] : [],
          items: this.artistOptions,
          minItemCount: 0,
          maxItemCount: 1,
          onValueChange: Application.Selector(
            this as AsuraAdvancedSearchForm,
            "handleArtistChange",
          ),
        }),
      ]),
      Section("min_chapters", [
        InputRow("min_chapters", {
          title: "Minimum Chapters",
          value: this.minChapters,
          onValueChange: Application.Selector(
            this as AsuraAdvancedSearchForm,
            "handleMinChaptersChange",
          ),
        }),
      ]),
    ];
  }

  async handleGenresChange(value: string[]): Promise<void> {
    this.genres = value;
  }

  async handleStatusChange(value: string[]): Promise<void> {
    this.status = value[0] ?? "";
  }

  async handleTypeChange(value: string[]): Promise<void> {
    this.type = value[0] ?? "";
  }

  async handleOrderChange(value: string[]): Promise<void> {
    this.order = value[0] ?? "";
  }

  async handleAuthorChange(value: string[]): Promise<void> {
    this.author = value[0] ?? "";
  }

  async handleArtistChange(value: string[]): Promise<void> {
    this.artist = value[0] ?? "";
  }

  async handleMinChaptersChange(value: string): Promise<void> {
    this.minChapters = value;
  }

  override getSearchQueryMetadata(): SearchMetadata {
    const result: SearchMetadata = {};
    if (this.genres.length > 0) {
      result.genres = this.genres;
    }
    if (this.status) {
      result.status = this.status;
    }
    if (this.type) {
      result.type = this.type;
    }
    if (this.order) {
      result.order = this.order;
    }
    if (this.author) {
      result.author = this.author;
    }
    if (this.artist) {
      result.artist = this.artist;
    }
    if (this.minChapters) {
      result.minChapters = this.minChapters;
    }
    return result;
  }
}
