import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Capability, Catalog, SavedSearch, Track } from "@shared/atlas";
import { getBrowserLocale, localizeText, translate } from "@shared/i18n";

export class AtlasError extends Error {
  constructor(
    message: string,
    public status = 0
  ) {
    super(message);
    this.name = "AtlasError";
  }
}

// A private, browser-scoped credential. Never append it to URLs or export it.
function visitorKey(): string {
  try {
    const existing = localStorage.getItem("atlas-visitor-key");
    if (existing && /^[a-f0-9]{64}$/.test(existing)) return existing;
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const key = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join(
      ""
    );
    localStorage.setItem("atlas-visitor-key", key);
    return key;
  } catch {
    throw new AtlasError(translate(getBrowserLocale(), "core.error.storage"));
  }
}

export async function atlasFetch<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    private?: boolean;
    signal?: AbortSignal;
  } = {}
): Promise<T> {
  if (!path.startsWith("/api/") || path.startsWith("//"))
    throw new AtlasError("Invalid API endpoint.");
  const locale = getBrowserLocale();
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Atlas-Lang": locale,
  };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.private) headers["X-Atlas-Key"] = visitorKey();
  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method || "GET",
      headers,
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
      credentials: "same-origin",
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError")
      throw error;
    throw new AtlasError(translate(locale, "core.error.network"));
  }
  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new AtlasError(
      translate(locale, "core.error.response"),
      response.status
    );
  }
  if (!response.ok)
    throw new AtlasError(
      typeof result === "object" && result && "error" in result
        ? localizeText(locale, String(result.error))
        : `Request failed (${response.status}).`,
      response.status
    );
  return result as T;
}

export const useCatalog = () =>
  useQuery({
    queryKey: ["catalog", getBrowserLocale()],
    queryFn: ({ signal }) =>
      atlasFetch<Catalog>(`/api/catalog?lang=${getBrowserLocale()}`, {
        signal,
      }),
    staleTime: 60_000,
    retry: 1,
  });
export const useTracks = () =>
  useQuery({
    queryKey: ["tracks", getBrowserLocale()],
    queryFn: ({ signal }) =>
      atlasFetch<{ tracks: Track[] }>("/api/tracks", { private: true, signal }),
    retry: 1,
  });
export const useSearches = () =>
  useQuery({
    queryKey: ["searches"],
    queryFn: ({ signal }) =>
      atlasFetch<{ searches: SavedSearch[] }>("/api/searches", {
        private: true,
        signal,
      }),
    retry: 1,
  });
export const useCapabilities = () =>
  useQuery({
    queryKey: ["capabilities", getBrowserLocale()],
    queryFn: ({ signal }) =>
      atlasFetch<{ capabilities: Capability[] }>(
        `/api/capabilities?lang=${getBrowserLocale()}`,
        { signal }
      ),
    staleTime: 60_000,
    retry: 1,
  });
export interface FxData {
  date: string | null;
  base: "EUR";
  rates: Record<string, number>;
  sourceUrl: string;
  status: "live" | "unavailable";
}
export const useFx = () =>
  useQuery({
    queryKey: ["fx"],
    queryFn: ({ signal }) => atlasFetch<FxData>("/api/fx", { signal }),
    staleTime: 300_000,
    retry: 1,
  });
export interface CreateTrack {
  offerId?: string;
  url?: string;
  label?: string;
  targetPrice?: number | null;
  currency?: string;
  provider?: "catalog" | "amazon" | "shopify" | "other";
}
export const useAddTrack = () =>
  usePrivateMutation<CreateTrack, { track: Track }>(
    body => atlasFetch("/api/tracks", { method: "POST", body, private: true }),
    "tracks"
  );
export function usePrivateMutation<T, R>(
  mutationFn: (variables: T) => Promise<R>,
  invalidate?: string
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      if (invalidate) void client.invalidateQueries({ queryKey: [invalidate] });
    },
  });
}
export const errorMessage = (error: unknown) =>
  error instanceof Error
    ? error.message
    : translate(getBrowserLocale(), "core.error.generic");
