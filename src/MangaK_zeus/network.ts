/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 zeus */

import { PaperbackInterceptor, type Request, type Response } from "@paperback/types";

import type { ApiResponse, MangaDetails } from "./interfaces";
import { MANGAK_API_DOMAIN, MANGAK_DOMAIN } from "./models";

export class MangaKInterceptor extends PaperbackInterceptor {
  constructor() {
    super("mangaK");
  }

  override async interceptRequest(request: Request): Promise<Request> {
    return {
      ...request,
      headers: {
        ...request.headers,
        origin: MANGAK_DOMAIN,
        referer: `${MANGAK_DOMAIN}/`,
        "user-agent": await Application.getDefaultUserAgent(),
      },
    };
  }

  override async interceptResponse(
    _request: Request,
    response: Response,
    data: ArrayBuffer,
  ): Promise<ArrayBuffer> {
    if (response.status >= 400) {
      throw new Error(errorMessage(data, response.status));
    }
    return data;
  }
}

function errorMessage(data: ArrayBuffer, status: number): string {
  try {
    const body = JSON.parse(Application.arrayBufferToUTF8String(data)) as { message?: unknown };
    if (typeof body.message === "string" && body.message) {
      return body.message;
    }
  } catch {
    // Error responses may contain an HTML challenge rather than JSON.
  }
  return `Request failed with status ${status}`;
}

/** Query values are pre-encoded by callers and concatenated raw. */
export class URLBuilder {
  private readonly baseUrl: string;
  private readonly pathComponents: string[] = [];
  private readonly parameters: Record<string, string | number> = {};

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/(^\/)?(?=.*)(\/$)?/gim, "");
  }

  addPathComponent(component: string): URLBuilder {
    this.pathComponents.push(component.replace(/(^\/)?(?=.*)(\/$)?/gim, ""));
    return this;
  }

  addQueryParameter(key: string, value: string | number): URLBuilder {
    this.parameters[key] = value;
    return this;
  }

  buildUrl(): string {
    const base = `${this.baseUrl}/${this.pathComponents.join("/")}`;
    const query = Object.entries(this.parameters)
      .map(([key, value]) => `${key}=${value}`)
      .join("&");
    return query ? `${base}?${query}` : base;
  }
}

/** Fetch a route from the API and unwrap its `{ success, message, data }` envelope. */
export async function fetchApi<T>(route: string): Promise<T> {
  const [, buffer] = await Application.scheduleRequest({
    url: `${MANGAK_API_DOMAIN}/${route}`,
    method: "GET",
  });

  let data: ApiResponse<T>;
  try {
    data = JSON.parse(Application.arrayBufferToUTF8String(buffer)) as ApiResponse<T>;
  } catch {
    throw new Error("The API returned an invalid JSON response");
  }
  if (data?.success === false || data?.data == null) {
    throw new Error(data?.message || "The API returned no data");
  }
  return data.data;
}

export async function fetchManga(mangaId: string): Promise<MangaDetails> {
  const data = await fetchApi<{ title: MangaDetails }>(
    `titles/${encodeURIComponent(mangaId)}?include=details`,
  );
  return data.title;
}
