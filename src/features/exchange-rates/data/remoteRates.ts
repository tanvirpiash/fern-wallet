/**
 * EUR exchange rates from the free currency-api (https://github.com/fawazahmed0/exchange-api): the same four mirrors
 * as the Kotlin app, tried in order.
 */
const URLS = [
  'https://currency-api.pages.dev/v1/currencies/eur.json',
  'https://currency-api.pages.dev/v1/currencies/eur.min.json',
  'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.min.json',
  'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.json',
] as const;

const TIMEOUT_MS = 15_000;

/** `{ "date": "…", "eur": { "usd": 1.06, … } }` */
interface EurRatesResponse {
  readonly date: string;
  readonly eur: Readonly<Record<string, number>>;
}

function isEurRatesResponse(value: unknown): value is EurRatesResponse {
  if (value == null || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return typeof v.date === 'string' && v.eur != null && typeof v.eur === 'object';
}

/** 1 EUR in each currency (lower-case codes as served). Throws when every mirror fails. */
export async function fetchEurRates(): Promise<Readonly<Record<string, number>>> {
  let lastError: unknown = new Error('Error fetching exchange rates');
  for (const url of URLS) {
    // AbortController + timer (React Native has no AbortSignal.timeout)
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal });
      if (!response.ok) throw new Error(`HTTP ${response.status} from ${url}`);
      const body: unknown = await response.json();
      if (!isEurRatesResponse(body)) throw new Error(`Unexpected exchange rates response from ${url}`);
      return body.eur;
    } catch (e) {
      lastError = e;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError;
}
