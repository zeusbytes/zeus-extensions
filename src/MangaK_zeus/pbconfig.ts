/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 zeus */

import { ContentRating, SourceIntents, type ExtensionInfo } from "@paperback/types";

export default {
  name: "MangaK_zeus",
  description: "Extension that pulls manga from MangaK",
  version: "1.0.2",
  icon: "icon.png",
  language: "en",
  contentRating: ContentRating.MATURE,
  capabilities: [
    SourceIntents.CHAPTER_PROVIDING,
    SourceIntents.DISCOVER_SECTION_PROVIDING,
    SourceIntents.SEARCH_RESULT_PROVIDING,
    SourceIntents.SETTINGS_FORM_PROVIDING,
  ],
  badges: [
    {
      label: "18+",
      textColor: "#000000",
      backgroundColor: "#ffd60a",
    },
  ],
  developers: [
    {
      name: "zeus",
    },
  ],
} satisfies ExtensionInfo;
