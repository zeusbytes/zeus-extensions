/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 zeus */

import { type TestLogger } from "@paperback/types";

import { AsuraScans_zeus } from "../AsuraScans_zeus/main.js";
import sourceInfo from "../AsuraScans_zeus/pbconfig.js";
import { TestSuite, registerDefaultTests } from "./suite.js";

export async function runTests(logger: TestLogger) {
  const suite = new TestSuite("AsuraScans_zeus tests", logger);
  registerDefaultTests(suite, AsuraScans_zeus, sourceInfo);

  await suite.run();
}
