# LifePilot AI 3.0 - The Future Experience

A browser-first career and life operating system. Connect learning evidence to a Career Twin, compare possible futures and turn the next decision into a sustainable daily plan.

**[Open LifePilot AI](https://lifepilot-ai-studio.embarko.app)** - Permanently claimed on Embarko. No compulsory login.

![LifePilot AI - The Living Career Universe](assets/preview.png)

## The experience

The public homepage opens with the Living Career Universe: genuine local Three.js/WebGL geometry, original copper architecture, glass, interactive career destinations and a growth core driven by saved readiness. Pointer camera movement, drag rotation, a scroll-responsive view and an accessible fallback connect to the same four career stories, Future Lab and explainable Career Twin. Career exploration is temporary until the user explicitly transfers a scenario to the workspace. The existing workspace remains directly accessible.

Original AI-generated photography is stored under `assets/photography/`, with responsive AVIF/WebP variants, lazy loading and mobile art direction. The panoramic master is 2172 x 724; portrait masters range from 1024 x 1536 to 1086 x 1448. These are native generated dimensions, not upscaled 4K claims. Source PNGs and the provenance/dimension manifest are retained; original PNGs are excluded from deployment uploads.

## Explore

- **Digital Career Twin:** an explainable index connecting role-weighted skills, unique assessment evidence, portfolio completeness and recorded learning activity. Every component exposes its source and limitations.
- **Future Simulator:** live 30/90/180/365-day estimates, adjustable study rhythm, four-career comparison, saved scenarios, transparent conservative/current/optimistic consistency checks, assumption breakdowns, reports and scenario-to-planner actions.
- **Skill Universe:** prerequisite constellation, search, individually draggable nodes, zoom/pan/reset, keyboard navigation, touch scrolling, filtered list view, evidence-informed proficiency and linked practice.
- **Career DNA:** five-dimensional self-reflection, strengths, development areas and four exploratory recommendations. Reflections also influence learning allocation.
- **Adaptive Interview Studio:** 40 technical questions across 10 topics, plus eight HR prompts, evidence-based sequencing, timed assessments, explanations, STAR writing feedback, optional browser speech recognition and three executable JavaScript challenges.
- **Resume Intelligence:** local keyword coverage, missing terms, writing suggestions, local TXT/PDF/DOCX extraction with a review-before-replace preview, and downloadable reports.
- **Pilot AI:** fourteen curated local knowledge topics, keyword-based retrieval, topic follow-up, workspace-aware rules, readable code examples and reference links. Confirmed task/plan actions, comparison, assessment entry, optional consented browser voice input, on-device English read-aloud when available, copy/export/retry, adjustable panel and full-screen mode. Conversation memory needs explicit consent, stays in a separate browser key and is excluded from cloud sync and workspace backups. No generative model is configured.
- **Daily operating system:** prerequisite-aware roadmaps, budget-aware planning, editable tasks, deletion recovery, persistent focus timer, XP, achievements, actual activity analytics and a contextual rule-based assistant.
- **Portfolio builder:** live preview, project editing and standalone HTML website export.
- **Guided experience:** six connected stops in a clearly labelled synthetic workspace. Exiting restores the user's saved workspace; demo changes never replace it.

Dark/light themes, command palette, JSON backup/restore and local reset are included. Desktop cursor lighting, magnetic buttons, subtle perspective/parallax, text reveals and chart traces respect reduced motion and touch capabilities. Fonts are local, with bundled SIL Open Font Licenses.

## Architecture and privacy

The static frontend uses plain JavaScript, CSS, SVG, one locally vendored MIT-licensed Three.js module and a short-lived Web Worker for coding exercises. The renderer is imported only for the public sculpture or an opened assistant; a small original prefiltered studio texture avoids runtime reflection preparation. Capable desktops use physical metal/glass materials; mobile, integrated and software renderers use lighter cube reflections and specular lighting. Expensive effects adapt to device capabilities; render loops stop when idle, offscreen or hidden and respect reduced motion. It requires no runtime package installation or external AI calls. Existing version-1 browser data migrates without changing its storage key or losing self-reported skill baselines.

Optional manual guest sync uses a separate **[Embarko service](https://lifepilot-ai-sync.embarko.app/api/health)**: Python standard-library HTTP API and SQLite under `DATA_DIR`. Relationships, foreign keys, indexes, transactional revision checks, additive versioned migrations and three recent workspace snapshots are implemented. Later migrations first create a local SQLite backup. No Dockerfile or runtime dependencies are required.

Sync is explicitly enabled in Settings. Random browser-held access credentials are stored only as hashes on the server. Resume/JD text, HR drafts, coding drafts, in-progress quiz answers and contact email are excluded on both client and server. Restore downloads a local backup first and retains local private drafts. CORS is restricted, request sizes and rates are bounded, and stale uploads return a conflict instead of silently replacing newer data.

Guest access is browser-bound: there is no email account, recovery flow or automatic cross-device sync. Ordinary workspace exports exclude the sync credential. Clearing browser data may lose cloud access. Download backups regularly: **Embarko provides no managed database backups**; snapshots and migration copies on the same volume do not replace an independent backup. Cloud deletion retains the browser copy, while local reset retains any separately enabled cloud copy.

## Run locally

Serve the frontend:

```sh
python -m http.server 4173 --bind 127.0.0.1
```

Open `http://127.0.0.1:4173`. `CareerForge.html` and `index.html` are identical entry points. To exercise optional sync locally, run `python backend/main.py` in a second terminal. It defaults to port 4174 and ignored `backend/.local-data/`. Hosted deployments use Embarko's `PORT` and `DATA_DIR` environment variables. `config.js` selects the local API on localhost and the public companion service elsewhere.

## Verification

Browser scripts use Playwright as a QA dependency only. Set `PLAYWRIGHT_MODULE` to its installed module when necessary and `CHROME_PATH` to a Chromium-based browser. `tests/audit.cjs` also requires `axe-core` alongside Playwright. Neither package is shipped with the application. `QA_SOFTWARE_GL=1` explicitly selects SwiftShader for deterministic WebGL checks. The Windows headless Intel driver was separately found to stall even on a minimal one-cube fixture; software-renderer timings do not establish hardware 60 FPS performance. Tests use synthetic, isolated browser contexts and cloud workspaces.

```sh
node tests/qa.cjs [base-url]
node tests/audit.cjs [base-url]
node tests/production.cjs [base-url]
node tests/upgrade.cjs [base-url]
python tests/make_fixtures.py
node tests/import.cjs [base-url]
node tests/experience.cjs [base-url]
node tests/future.cjs [base-url]
python tests/backend_test.py
```

These cover module workflows, independent score calculations, all 40 question answers, 13 coding cases, timers, exports/imports, injection and malformed-data handling, multi-tab persistence, guided-demo isolation, responsive layouts, automated accessibility in both themes, motion preferences and actual browser-to-API sync. Python tests start real HTTP processes and inspect SQLite relationships, isolation, revision conflicts, backups, deletion, redaction and restart persistence. Reports and screenshots are ignored under `test-results/`. Automated accessibility checks do not replace manual assistive-technology testing.

GitHub Actions runs the regression scripts and backend tests against isolated local services with generated synthetic PDF/DOCX fixtures. QA dependencies are locked under `tests/` (`npm ci` from that directory); no production credentials are used. Actions are pinned to commit hashes with read-only repository permissions.

## Honest boundaries

Career recommendations and the Twin index are exploratory, unvalidated learning guides. Twin weights are 70% role-weighted skills, 15% unique-question accuracy, 10% portfolio completeness and 5% active-day consistency. Assessment evidence contributes up to 25% of a related proficiency; repeated questions replace evidence. Simulations use illustrative learning constants and never predict hiring or salary. Resume matching uses a fixed vocabulary, not an ATS integration.

Pilot uses explicit rules. Embarko native AI, memory, analytics and public file storage were evaluated; no paid integration, generative provider or third-party tracking has been enabled. Private backups are returned only through authorized API responses, never public storage URLs. No Gemini/Nemotron credentials are configured.

Speech depends on browser permissions and may use the browser vendor's external speech service. Typed practice always works; actual microphone transcription is not covered by automated tests. Resume import supports TXT (200 KB), PDF and DOCX (5 MB); PDFs are limited to 50 pages and all imports to 50,000 characters. Scanned PDFs need OCR elsewhere. Password-protected PDFs, macro-enabled Word files, old `.doc` files and unsupported font encodings need a plain-text export. Check extraction order in the preview before applying it. PDF.js 6.5.438 is vendored under Apache-2.0 and loaded only on PDF import; DOCX uses bounded browser-native decompression in a short-lived worker. Files and their text are never uploaded. Chrome and Edge are tested; Safari and Firefox are not verified.

## Deployment

Both applications are hosted exclusively on Embarko and permanently claimed. The original frontend identity and URL are retained; its static kind stays unchanged. `embarko.json` and `backend/embarko.json` identify the two apps. Deployment keys, private data, databases and claim links are excluded from source control. Public access requires no Embarko login. The challenge video, public post and entry submission remain separate participant steps.
