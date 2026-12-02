# viyar.ua catalog API (DSP list)

How the viyar.ua website loads its chipboard (ДСП) catalog. Found by analysing a
browser recording (HAR) of `https://viyar.ua/ua/lv/catalog/dsp/` on 2026-12-02.
This is the site's **internal** API, not a documented public one — it can
change without notice. Keep any automated use light and check viyar's terms.

## Summary

- The catalog is a Nuxt app. On the **first page load the server** calls the
  search API and embeds the result in the HTML, in
  `<script type="application/json" id="__NUXT_DATA__">` (devalue-serialized).
  That is why a HAR of the first load shows no separate product request.
- Later pages and filter changes call the same API **from the browser**:
  `GET https://viyar.ua/apiNew/catalog/search`.
- Catalog search needs **no login**. The auth token (`Authorization: bearer …`,
  Keycloak at `auth.viyar.tech`) is only sent to customer endpoints
  (`/apiNew/customer`, carts).

## `GET /apiNew/catalog/search`

Query parameters (objects are JSON-encoded into the URL by `ofetch`/`ufo`), as
built by `buildBaseQuery` / `fetchProductsByCategory` in the site bundle:

| Parameter | Value on the DSP page |
|---|---|
| `filter_query` | `{"path":{"$in":["/dsp/"]}}` — category slug wrapped in slashes; `has_quantity: true` is added when "in stock only" is on |
| `page` | 1-based page number |
| `limit` | `20` (fixed page size in the site code) |
| `is_actual` | `true` |
| `city_id` | `location_id` of the selected city (Kyiv default in code: `67d2fa32a2f1420664e13d8a`) |
| `lang` | `uk` |
| `aggs` | `{"nested_path":"attributes","group_field":"characteristic_name.keyword","value_field":"characteristic_value.keyword","group_size":500,"value_size":500}` — filter counts |
| `sort` | optional, e.g. `{"price":1}` |
| filters | URL filter parameters of the page are merged in as extra parameters (exact format not visible in the capture) |

Response (Elasticsearch-shaped):

- products: `hits.hits[]._source`
- total: `hits.total.value` — 1,467 DSP products (74 pages of 20) at capture time
- filter buckets: `aggregations.attrs.by_group.buckets`
- price range: `aggregations.category_min_price.value` / `category_max_price.value`

### Product fields

```text
product_id      "6732274ab655f8e7ba96b2f6"
product_code    "23724"        ← catalog article — what ViyarPro needs as materialArticle
product_title   "ДСП лам. Kronospan 0110 SM Білий / Білий корпусний"
slug            "kronospan_0110_sm_belyy_belyy_korpusnyy_2800kh2070kh16_mm"
price           3662.64  (currency "UAH", base_measure.name "лист" = per sheet)
brand           "Kronospan"
path            "catalog/plitnye_materialy/dsp/dsp_kronospan"
availability_status_type  "in_stock"
attributes[]    { characteristic_name, characteristic_value } — area m², base type,
                collection, decor, emission class, gloss, NCS/Pantone match …
preview_path    image URL (S3)
```

**Thickness and sheet size are not fields in the list.** They appear only in
the title/slug (`2800х2070х18`). Thickness *is* a filter attribute,
`thickness_mm` — filter on it rather than parsing titles.

### Filters available on the DSP category

Attribute names (used by the filter buckets): `price`, `spetspredlozhenye`,
`type_of_coverage`, `chistyjrazmer`, `producer`, `thickness_mm`, `length_mm`,
`width_mm`, `moisture_resistant_material`, `vohnetryvkyi_material`,
`one-sided_detail`, `decor`, `color_matching_according_to_the_ncs_palette`,
`color_matching_according_to_the_ral_palette`, `shade_of_color`,
`surface_structure`, `texture_direction`, `material_with_a_high_texture/gloss`,
`collection`, `emission_class`, `stranaproyzvodytel'`.

`thickness_mm` counts at capture time: 18 mm — 735, 18.6 — 266, 16 — 129,
10 — 115, 8 — 77, 25 — 74, 8.6 — 31, others ≤ 8 each.

Sub-categories use **smart filters**, e.g. moisture-resistant DSP is the DSP
category plus `search_filter: moisture_resistant_material=["True"]`.

## Other endpoints seen in the site code

| Endpoint | Purpose |
|---|---|
| `GET /apiNew/catalog/price-export?category_id=…&location_id=…&lang=uk[&filters=…]` | Downloads the whole category as `price.xlsx` (filename in the `x-filename` header) — the "download price list" button; simplest way to get everything at once |
| `GET /apiNew/catalog/<category id>?city_id=…&lang=uk` | Category metadata and SEO; `result.template.characteristics` lists which characteristics are filters |
| `GET /apiNew/catalog/variants?filter_query={"product_id":…}` | Product variants (paged, limit 200) |
| `GET /apiNew/products?filter_query={"slug":…}&projection=…` | Single product lookup |
| `GET /apiNew/products/<id>/availability`, `/apiNew/products/availability_by_city_id`, `/availability_multi` | Stock |
| `/apiNew/multisearch/search` | Site search — see "Lookups" below |

The DSP category id is `b1cb02ed-fd63-4f08-8d24-60a46fa73d29`
(`xml_id` `0c17d99c-da66-11e3-ad02-0025909a7a20`), under
`plitnye_materialy` (Плитні матеріали).

## Lookups (used by `cli.ts catalog`)

Two calls cover "find a product" and "check a code". Both are public (no login,
no cookies); send nothing personal. Verified 2026-12-02.

### Search by text

`GET https://viyar.ua/apiNew/multisearch/search?query=<text>&lang=uk`

```json
{"query":"конфірмат 7х50","total":2,"results":[{"category_id":"2527","ids":["190106","190250"],"count":2}]}
```

- The parameter must be **`query`** — `q` or `search` return `{"query":"","history":[]}`.
- `ids` **are** product codes (`product_code`), grouped by category; there are no
  titles or prices here — look each one up with the next call.
- Ranking is the site's: decor searches also return edge bands, caps and
  unrelated products, so check `path` / title before using a code.

### Product by code

`GET https://viyar.ua/apiNew/products?filter_query={"product_code":"<code>"}&lang=uk`
(the JSON URL-encoded) → `{"items":[…],"count","total_count","page","limit"}`.

Fields used: `product_code`, `product_title`, `price`, `base_measure.name`
(`лист` sheet / `м.п.` running metre / `шт` piece), `availability_status_type`
(`in_stock`, `to_order`, `coming_soon`, `out_of_stock`), `path` (category),
`slug`.

- **Exact match only.** Operators such as `$regex` are not supported (the
  endpoint answers with the site's HTML 404 page).
- **No attributes here** — thickness and sheet size are not fields. They are in
  the **slug** in one of these forms: `…_2800kh2070kh16_mm`, `…_2800_2070_18`,
  `…_3mm`; sometimes only in the title (`2800х2070х18 мм`). Edge band sizes are in
  the title (`22х2мм`). Same-looking titles can differ only here — e.g. `46273`
  and `35178` are both "Kronospan 3025 PR Дуб Сонома світлий", 16 mm vs 18 mm.
- An unknown code returns `"items": []`.
- Codes printed in ViyarPro's own docs can be stale (`52559`, `60837` — confirmats
  — are no longer in the catalog): always look a code up before using it.

### `cli.ts catalog`

```bash
node src/toolsV2/cli.ts catalog search "ДСП Kronospan 3025" --limit 5
node src/toolsV2/cli.ts catalog get 35178 157909 190106
```

JSON out, like every tool: per item `code, title, price, unit, stock, path, slug`,
plus `sheet: {length, width, thickness, from}` for sheet materials and
`band: {height, thickness, from}` for edge bands (`from` = `slug` or `title`).
`get` lists unknown codes in `missing`. Errors: `catalog-unreachable` (network /
HTTP), `catalog-changed` (non-JSON answer — the API moved).
Code: `src/toolsV2/catalog.ts`.

## Relevance to the editor

`product_code` is the ViyarPro catalog article the `.project` exporter needs
(`articles` / `bands` in the build input, e.g. board `35178`). `cli.ts catalog`
finds and checks codes; a check of an export's codes against the board
thickness is not built yet. A material picker could also query
`/apiNew/catalog/search` for the DSP category filtered to `thickness_mm = 18`.

**Do not commit HAR recordings** — they contain the session's login token and
cookies.
