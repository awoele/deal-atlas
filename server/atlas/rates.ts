const SOURCE =
  "https://api.frankfurter.dev/v2/rates?base=EUR&quotes=USD,GBP&providers=ecb";
type Rates = {
  date: string | null;
  base: "EUR";
  rates: Record<string, number>;
  sourceUrl: string;
  status: "live" | "unavailable";
};
let cached: Rates | null = null;
let cacheUntil = 0;
let pending: Promise<Rates> | null = null;
async function loadRates(): Promise<Rates> {
  try {
    const response = await fetch(SOURCE, {
      signal: AbortSignal.timeout(8000),
      headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new Error("Rate provider unavailable");
    const rows: unknown = await response.json();
    if (!Array.isArray(rows) || rows.length < 2)
      throw new Error("No usable reference rates");
    const rates: Record<string, number> = { EUR: 1 };
    const dates: string[] = [];
    for (const row of rows) {
      if (
        row &&
        typeof row === "object" &&
        typeof row.quote === "string" &&
        ["USD", "GBP"].includes(row.quote.toUpperCase()) &&
        typeof row.rate === "number" &&
        Number.isFinite(row.rate) &&
        row.rate > 0 &&
        /^\d{4}-\d{2}-\d{2}$/.test(row.date)
      ) {
        rates[row.quote.toUpperCase()] = row.rate;
        dates.push(row.date);
      }
    }
    if (!rates.USD || !rates.GBP || new Set(dates).size !== 1)
      throw new Error("Inconsistent reference-rate dates");
    cached = {
      date: dates[0],
      base: "EUR",
      rates,
      sourceUrl: SOURCE,
      status: "live",
    };
    cacheUntil = Date.now() + 6 * 3600_000;
  } catch {
    cached = {
      date: null,
      base: "EUR",
      rates: {},
      sourceUrl: SOURCE,
      status: "unavailable",
    };
    cacheUntil = Date.now() + 5 * 60_000;
  }
  return cached;
}
export async function getReferenceRates(): Promise<Rates> {
  if (cached && Date.now() < cacheUntil) return cached;
  if (!pending)
    pending = loadRates().finally(() => {
      pending = null;
    });
  return pending;
}
