/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 zeus */

import { Form, Section, SelectRow, ToggleRow, type FormSectionElement } from "@paperback/types";

import { CONTENT_RATINGS, SETTINGS_STATE_KEYS } from "../models";

export class MangaKSettingsForm extends Form {
  override getSections(): FormSectionElement<unknown>[] {
    return [
      Section("content", [
        SelectRow("maximumContentRating", {
          title: "Maximum Content Rating",
          subtitle: "Includes the selected content rating and all lower ratings.",
          layout: "list",
          value: [currentRating()],
          items: CONTENT_RATINGS.map((rating) => ({
            id: rating,
            title: rating.charAt(0).toUpperCase() + rating.slice(1),
          })),
          minItemCount: 1,
          maxItemCount: 1,
          onValueChange: Application.Selector(
            this as MangaKSettingsForm,
            "handleMaximumContentRatingChange",
          ),
        }),
        ToggleRow("filterGenreContentRating", {
          title: "Genre Content Rating Filtering",
          subtitle:
            "Content ratings are not always set. When a manga has no content rating, filter it by its Adult and Mature genres instead. Untagged NSFW content may still appear.",
          value: Application.getState(SETTINGS_STATE_KEYS.FILTER_GENRE_CONTENT_RATING) === true,
          onValueChange: Application.Selector(
            this as MangaKSettingsForm,
            "handleFilterGenreContentRatingChange",
          ),
        }),
      ]),
    ];
  }

  async handleMaximumContentRatingChange(value: string[]): Promise<void> {
    const rating = value[0];
    if (!CONTENT_RATINGS.some((option) => option === rating)) {
      return;
    }
    Application.setState(rating, SETTINGS_STATE_KEYS.MAXIMUM_CONTENT_RATING);
    Application.invalidateDiscoverSections();
  }

  async handleFilterGenreContentRatingChange(value: boolean): Promise<void> {
    Application.setState(value, SETTINGS_STATE_KEYS.FILTER_GENRE_CONTENT_RATING);
    Application.invalidateDiscoverSections();
  }
}

function currentRating(): string {
  const rating = Application.getState(SETTINGS_STATE_KEYS.MAXIMUM_CONTENT_RATING);
  return CONTENT_RATINGS.some((option) => option === rating)
    ? (rating as string)
    : CONTENT_RATINGS[CONTENT_RATINGS.length - 1];
}
