# Visitor Kiosk – week-1 iPad hardware test

Test page for the Visitor Kiosk design (Design Package v1.10). It proves the risky hardware parts on a real iPad before the full build:

| Step | Requirement | What it checks |
| --- | --- | --- |
| 1 · Photo | FR-003 | Front camera photo in Safari |
| 2 · Scan ID | FR-004, NFR-008 | Reading the PDF417 barcode on the back of US/Canadian IDs, speed and tries |
| 3 · Badge & print | FR-017 | 62 × 100 mm pass layout; printing through the iPad print dialog |
| Results | NFR-008 | Share of IDs read within 3 tries (target 95%), median read time, CSV export |

Nothing leaves the iPad. Only anonymous results (time, try, read or not, seconds, camera, state) are kept, in the browser.

## Run the tests

```
node --test --experimental-test-coverage kiosk-test/test/*.test.js
```

## Files

- `aamva.js` – ID barcode parser (pure), `badge.js` – badge content and drawing, `results.js` – NFR-008 scoring, `app.js` – page logic.
- `vendor/` – open-source libraries, served from this site (no CDN): see `vendor/THIRD_PARTY.md`.

## Not in this test

Matching against the visitor list, the back-office dashboard, and printing with no tap (Brother Smooth Print needs a P-touch template and the printer; tested when the printer arrives).
