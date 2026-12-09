# LifePilot AI — Design Your Future

A private, browser-first career and life operating system. Turn strengths into a direction, explore possible futures and build a sustainable daily rhythm.

**[Open LifePilot AI](https://lifepilot-ai-studio.embarko.app)** · Anonymous Embarko deployment; permanence requires claiming the app.

![LifePilot AI mission control](assets/preview.png)

## Explore

- **Future Simulator:** real-time 30/90/180-day estimates, role-weighted skill growth, adjustable consistency, scenario comparison and downloadable reports. Every assumption is visible.
- **Skill Universe:** animated prerequisite constellation, keyboard navigation, mobile panning, filtered list view, proficiency reflections and linked focus sessions.
- **Career DNA:** five-dimensional self-reflection, strengths, development areas and four exploratory career recommendations.
- **Interview Studio:** curated technical questions, timed assessments, explanations, STAR-based writing feedback, optional browser speech recognition and three executable JavaScript challenges.
- **Resume Intelligence:** local keyword coverage, missing terms, writing suggestions, text import and report export.
- **Daily operating system:** prerequisite-aware roadmaps, budget-aware planning, editable tasks, deletion recovery, persistent focus timer, XP, achievements, activity analytics and a contextual rule-based assistant.
- **Portfolio builder:** live preview, project editing and standalone HTML website export.

Dark/light themes, command palette, JSON backup/restore and local reset are included. Sample data is labelled. No login, backend, credentials, paid APIs or runtime packages are required.

Interview sessions, coding drafts and answers for each HR prompt survive reloads. Local changes synchronize between tabs. Chart points support keyboard inspection, and the mobile simulator keeps its estimate visible while inputs change.

## Run locally

Serve this folder with any static web server, for example:

```sh
python -m http.server 4173 --bind 127.0.0.1
```

Open `http://127.0.0.1:4173`. `CareerForge.html` and `index.html` are identical entry points. The app uses plain JavaScript, CSS, SVG and Web Workers.

## Verification

`tests/qa.cjs` runs browser integration workflows using Playwright (QA dependency only). Point `PLAYWRIGHT_MODULE` at an installed Playwright package and, if necessary, `CHROME_PATH` at Chrome; then run `node tests/qa.cjs [base-url]`. Reports and screenshots go to ignored `test-results/`.

Checks cover onboarding, simulator arithmetic, prerequisites, task and timer state, interview scoring/expiry, 13 coding cases, error/timeout handling, resume analysis, portfolio exports, import validation, persistence, keyboard interaction and all 12 screens at 320/390/768/1440px.

`node tests/audit.cjs [base-url]` adds malformed-backup, injection, CSV safety, draft recovery, cross-tab, touch, reduced-motion and WCAG A/AA checks. It requires `axe-core` alongside the QA Playwright package. Both packages are used only for testing; neither is shipped with the app. Automated accessibility checks do not replace manual assistive-technology testing.

`node tests/production.cjs [base-url]` verifies SEO metadata, sharing images, favicons, local fonts, the complete interview question bank and core workflows with outside origins blocked.

## Honest boundaries

Career recommendations are exploratory self-reflections. Simulations use illustrative, unvalidated learning constants; they do not predict hiring or salary. Resume matching uses a fixed vocabulary, not an ATS integration. Pilot uses explicit rules rather than generative AI.

Personal data stays in localStorage and does not sync between devices. Export backups before clearing browser data. Speech support depends on browser permissions and may use the browser vendor’s external speech service. Typed practice always works. Actual microphone transcription is not covered by automated tests. Resume input supports pasted text and `.txt`, not PDF/Word. Typography is served locally under the bundled SIL Open Font Licenses, with system font fallbacks.

## Deployment

Hosted only on Embarko as a static app, following its quickstart. No Dockerfile or build step. `embarko.json` records the app identity; deployment credentials and temporary claim links are excluded from source control.
