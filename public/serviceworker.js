// MoEngage web push service worker. Must stay at the site root with exactly
// this name — the SDK registers /serviceworker.js with root scope.
// dc_3 and version 2 must match the SDK snippet in src/app/[locale]/layout.js
// (NEXT_PUBLIC_MOENGAGE_DATA_CENTER / sdkVersion).
importScripts(
    'https://cdn.moengage.com/release/dc_3/versions/2/serviceworker_cdn.min.latest.js'
);