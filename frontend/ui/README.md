# Meridiani UI

The Next.js app uses the shared `@meridiani/components` library for the map and
game interface. Questions, answer checks, map data, and leaderboard entries are
loaded through the services in `api/`. The MapLibre worker is copied from its
package into `public/` automatically before development, build, and start.

## Run locally

From the `frontend` workspace:

```sh
npm install
npm run build --workspace @meridiani/components
npm run dev --workspace @meridiani/ui
```

Set `NEXT_PUBLIC_API_URL` in `frontend/ui/.env.local` to the API base URL when it
is not available at `/api`. Gameplay and leaderboard data come from the API;
API errors are shown in the app. The map is bundled in
`api/world.geo.json` and does not require a map-data endpoint.

### World map data

The bundled map is prepared from Natural Earth **Admin 0 – Countries**, 1:50m,
version 5.1.1:

- [Dataset and download](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/)
- [Terms of use](https://www.naturalearthdata.com/about/terms-of-use/) — Natural Earth data is public domain. The suggested credit is “Made with Natural Earth.”

The source geometries were simplified with Mapshaper 0.8.19 using
`-simplify 90% keep-shapes`; only the English country name is retained as
`properties.country`. The resulting FeatureCollection has 242 features and is
about 3.31 MB uncompressed (about 866 KB with gzip), within the 1 MB compressed
map-data budget. To reproduce it from the downloaded shapefile, run:

```sh
mapshaper ne_50m_admin_0_countries.shp -simplify 90% keep-shapes -each 'country=NAME_EN' -filter-fields country -o format=geojson world.geo.json
```

The source ZIP used has SHA-256
`5FED433373581FA648920435F937D95F2D3C0200E067409C6478DCDF1B853139`.
Keep country names compatible with the map-highlighting aliases in
`components/src/components/mapGeometry.ts` when updating the dataset.
The mock country-guess mode uses the same 242 map-feature names, Slovenian
answers, and accepted aliases as the backend. Its translations are based on Unicode CLDR 49.0.0;
the Unicode License V3 notice is in
[UNICODE-CLDR-LICENSE.txt](../../UNICODE-CLDR-LICENSE.txt).

Use `setGlobalApiHeaders` from `api/api.ts` to configure headers at runtime.
They are merged into every API request; request-specific headers override
matching global headers. For example, configure a runtime client identifier
before making requests:

```ts
import { setGlobalApiHeaders } from './api/api';

setGlobalApiHeaders({ 'X-Client-Id': runtimeConfig.clientId });
```

Calling it again replaces the configured global headers. Do not put secrets in
browser-side configuration; use a server-side API proxy for credentials that
must remain private.

For bearer-token authentication, call `addAuthorization` with the access token.
It adds an `Authorization: Bearer ...` header to every API request:

```ts
import { addAuthorization } from './api/api';

addAuthorization(runtimeConfig.accessToken);
```

To use built-in sample questions, answer checking, and leaderboard instead of
the live gameplay API, set `NEXT_PUBLIC_USE_MOCK_QUESTIONS=true` in
`frontend/ui/.env.local`. Restart the development server after changing it.
Historical landmarks, geopolitics, image recognition, rivers, and mountains use the backend mixed-game API in
`mixedGameService.ts`; other mixed categories and the daily game still use their
mock implementation.

## Validate

```sh
npm run lint --workspace @meridiani/ui
npm run build --workspace @meridiani/ui
```
