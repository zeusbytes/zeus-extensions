/* SPDX-License-Identifier: GPL-3.0-or-later */
/* Copyright © 2026 zeus */

import { PaperbackInterceptor, type Request, type Response } from "@paperback/types";

import { AS_DOMAIN } from "./models";

export class AsuraInterceptor extends PaperbackInterceptor {
  override async interceptRequest(request: Request): Promise<Request> {
    return {
      ...request,
      headers: {
        ...request.headers,
        referer: `${AS_DOMAIN}/`,
        "user-agent": await Application.getDefaultUserAgent(),
      },
    };
  }

  override async interceptResponse(
    request: Request,
    response: Response,
    data: ArrayBuffer,
  ): Promise<ArrayBuffer> {
    if (response.status >= 400) {
      throw new Error(`Request failed with status ${response.status}`);
    }
    return data;
  }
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
      .filter(([, value]) => Boolean(value))
      .map(([key, value]) => `${key}=${value}`)
      .join("&");
    return query ? `${base}?${query}` : base;
  }
}

/** Fetch JSON from the API, which expects the site's own origin/referer. */
export async function fetchApiJson<T>(url: string): Promise<T> {
  const [, buffer] = await Application.scheduleRequest({
    url,
    method: "GET",
    headers: { origin: AS_DOMAIN, referer: `${AS_DOMAIN}/` },
  });
  return JSON.parse(Application.arrayBufferToUTF8String(buffer)) as T;
}
