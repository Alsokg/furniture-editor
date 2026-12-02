import { ToolError } from './errors.ts';

/**
 * viyar.ua catalog lookups — the site's own public API (no login), as its
 * search box uses it. See docs/viyar-catalog-api.md. Internal and undocumented:
 * it can change without notice, so keep use light (one call per lookup).
 *
 *   search: GET /apiNew/multisearch/search?query=<text>&lang=uk → product codes
 *   get:    GET /apiNew/products?filter_query={"product_code":"<code>"}&lang=uk → details
 *
 * The product record has no thickness field; sizes are parsed from the slug
 * (or, failing that, the title) and reported with where they came from.
 */

const BASE = 'https://viyar.ua/apiNew';
const HEADERS = { 'User-Agent': 'Mozilla/5.0 (furniture-editor catalog lookup)', Accept: 'application/json' };

export interface CatalogItem {
  code: string;
  title: string;
  price: number | null;
  /** Price unit, e.g. "лист" (sheet), "м.п." (running metre), "шт". */
  unit: string | null;
  stock: string | null;
  path: string | null;
  slug: string | null;
  /** Sheet materials: length × width × thickness (mm), when the slug or title states them. */
  sheet?: { length?: number; width?: number; thickness: number; from: 'slug' | 'title' };
  /** Edge bands: height (band width) × thickness (mm), from the title. */
  band?: { height: number; thickness: number; from: 'title' };
}

/** Free-text search; returns up to `limit` products with their details. */
export async function catalogSearch(query: string, limit = 10): Promise<{ query: string; total: number; items: CatalogItem[] }> {
  if (!query.trim()) throw new ToolError('missing-input', 'catalog search needs some text to search for.', { missing: ['query'] });
  const res = (await getJson(`${BASE}/multisearch/search?query=${encodeURIComponent(query)}&lang=uk`)) as {
    total?: number;
    results?: { ids?: string[] }[];
  };
  const codes = [...new Set((res.results ?? []).flatMap((r) => r.ids ?? []))].slice(0, limit);
  const found = await Promise.all(codes.map((c) => fetchProduct(c)));
  return { query, total: res.total ?? codes.length, items: found.filter((i): i is CatalogItem => i !== null) };
}

/** Details for exact catalog codes; codes the catalog does not have are listed in `missing`. */
export async function catalogGet(codes: string[]): Promise<{ items: CatalogItem[]; missing: string[] }> {
  if (!codes.length) throw new ToolError('missing-input', 'catalog get needs at least one code.', { missing: ['code'] });
  for (const c of codes) if (!/^\d+$/.test(c)) throw new ToolError('bad-input', `"${c}" is not a catalog code (digits).`, { field: 'code' });
  const found = await Promise.all(codes.map((c) => fetchProduct(c)));
  return { items: found.filter((i): i is CatalogItem => i !== null), missing: codes.filter((_, i) => found[i] === null) };
}

async function fetchProduct(code: string): Promise<CatalogItem | null> {
  const q = encodeURIComponent(JSON.stringify({ product_code: code }));
  const res = (await getJson(`${BASE}/products?filter_query=${q}&lang=uk`)) as { items?: Record<string, unknown>[] };
  const raw = res.items?.find((it) => String(it.product_code) === code);
  return raw ? toItem(raw) : null;
}

/** Shapes one raw product record (exported for tests). */
export function toItem(raw: Record<string, unknown>): CatalogItem {
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
  const title = str(raw.product_title) ?? '';
  const slug = str(raw.slug);
  const path = str(raw.path);
  const measure = raw.base_measure as { name?: unknown } | undefined;
  const item: CatalogItem = {
    code: String(raw.product_code),
    title,
    price: typeof raw.price === 'number' ? raw.price : null,
    unit: str(measure?.name),
    stock: str(raw.availability_status_type),
    path,
    slug,
  };
  if (path?.includes('plitnye_materialy')) {
    const sheet = sheetSize(slug, title);
    if (sheet) item.sheet = sheet;
  }
  if (path?.includes('kromka')) {
    const band = bandSize(title);
    if (band) item.band = band;
  }
  return item;
}

const num = (s: string) => Number(s.replace(',', '.').replace('_', '.'));

/** Sheet size from the slug (`…_2800kh2070kh16_mm`, `…_2800_2070_18`, `…_3mm`) or the title (`2800х2070х18 мм`). */
export function sheetSize(slug: string | null, title: string): CatalogItem['sheet'] | undefined {
  if (slug) {
    const full = /(\d{3,4})(?:kh|x|_)(\d{3,4})(?:kh|x|_)(\d{1,2}(?:[._]\d)?)(?:_?mm)?$/.exec(slug);
    if (full) return { length: num(full[1]), width: num(full[2]), thickness: num(full[3]), from: 'slug' };
    const thin = /_(\d{1,2}(?:[._]\d)?)_?mm$/.exec(slug);
    if (thin) return { thickness: num(thin[1]), from: 'slug' };
  }
  const t = /(\d{3,4})\s*[хx×]\s*(\d{3,4})\s*[хx×]\s*(\d{1,2}(?:[.,]\d)?)\s*мм/i.exec(title);
  if (t) return { length: num(t[1]), width: num(t[2]), thickness: num(t[3]), from: 'title' };
  // No \b after "мм": in JS regex \b only knows ASCII letters, so it never fires after Cyrillic.
  const tt = /(\d{1,2}(?:[.,]\d)?)\s*мм(?![а-яіїєґa-z])/i.exec(title);
  if (tt) return { thickness: num(tt[1]), from: 'title' };
  return undefined;
}

/** Edge band size from the title, e.g. `22х2мм` → height 22, thickness 2. */
export function bandSize(title: string): CatalogItem['band'] | undefined {
  const m = /(\d{2})\s*[хx×]\s*(\d(?:[.,]\d+)?)\s*мм/i.exec(title);
  return m ? { height: num(m[1]), thickness: num(m[2]), from: 'title' } : undefined;
}

async function getJson(url: string): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(15000) });
  } catch (e) {
    throw new ToolError('catalog-unreachable', `viyar.ua catalog did not answer: ${(e as Error).message}`, { url });
  }
  if (!res.ok) throw new ToolError('catalog-unreachable', `viyar.ua catalog answered HTTP ${res.status}.`, { url, status: res.status });
  try {
    return await res.json();
  } catch {
    throw new ToolError('catalog-changed', 'viyar.ua catalog did not return JSON — the API may have changed (see docs/viyar-catalog-api.md).', { url });
  }
}
