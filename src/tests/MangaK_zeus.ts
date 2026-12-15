/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 zeus */

import { type TestLogger } from "@paperback/types";

import { MangaK_zeus } from "../MangaK_zeus/main.js";
import sourceInfo from "../MangaK_zeus/pbconfig.js";
import { TestSuite, registerDefaultTests } from "./suite.js";

export async function runTests(logger: TestLogger) {
  const suite = new TestSuite("MangaK_zeus tests", logger);
  registerDefaultTests(suite, MangaK_zeus, sourceInfo);

  await suite.run();
}
