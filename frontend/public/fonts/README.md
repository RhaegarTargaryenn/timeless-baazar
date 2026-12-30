# Fonts

The app uses one family, **Anek Devanagari** (SIL Open Font License 1.1), for
both English and Hindi. It is variable across weight 100-800.

| File | Subset | Size |
|---|---|---|
| `anek-latin.woff2` | Latin | 45 kB |
| `anek-devanagari.woff2` | Devanagari, plus the rupee sign | 252 kB |
| `anek-latin-ext.woff2` | Latin Extended | 3 kB |

The first two load on every page, because every product shows a Hindi name and a
price. The third is gated by `unicode-range` in `src/index.css`.

`inter-*.woff2` and `noto-devanagari.woff2` are the previous pair. Nothing loads
them any more.

## Regenerating

Ask the Google Fonts CSS API with a modern browser User-Agent, then download the
`.woff2` URL listed under each subset comment:

```bash
UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 \
(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
curl -H "User-Agent: $UA" \
  "https://fonts.googleapis.com/css2?family=Anek+Devanagari:wght@100..800&display=swap"
```

The `ascent-override` / `descent-override` values in `src/index.css` centre the
text inside buttons. Bump `CACHE_NAME` in `public/service-worker.js` whenever a
file here changes.
