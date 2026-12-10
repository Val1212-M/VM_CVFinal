# Technical writer: worked examples

| File | Shows |
|---|---|
| `README.template.md` | A project README with the five things GitHub says a README covers (what, why, getting started, help, who), one alert, alt text, relative links |
| `user-guide-troubleshooting.md` | Troubleshooting entries: symptom → numbered steps with the condition first, UI names in **bold**, one warning alert |
| `report-section.md` | A report section that cites official docs with descriptive link text, and states measured numbers with their source and date |
| `check-links.mjs` | A Markdown lint: relative files exist, `#anchors` exist (GitHub's anchor rules), images have alt text, no "click here" or bare-URL link text |
| `check-links.test.mjs` | Proves the lint works |

## Run
```bash
node check-links.test.mjs
node check-links.mjs ../../../docs/*.md      # lint the real docs
```
## Recorded result (2026-12-10, Node 22)
```
README template from repo root: [ 'missing file: docs/images/screenshot.png', 'missing file: docs/user-guide.md' ]
check-links OK: anchors, good docs pass, bad doc reports 6 problems
```
The two "missing" files are expected: they are written in Wave 3 (the screenshot comes from QA). The lint catches them
until they exist, which is the point.

Every fact in `report-section.md` was checked against the OpenCV.js expert's notes and examples (20 iterations,
eps 1.0, 3 attempts, the timings, and the `INTER_AREA` quote).
