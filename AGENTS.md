# Halliste tunniplaan — Codex instructions

## Scope and workflow
Work from the latest origin/halliste-admin in soouni/tunniplaan. Fetch first, inspect git status, preserve existing work. Do not modify or merge main without explicit owner approval. Existing Pages workflow deploys isolated /test/ alongside unchanged production. Do not change production root or domain configuration. Make small coherent commits; report blockers, actual tests and commit IDs. Never claim deployment or visual verification without evidence.

## Primary requirement: restore the approved old admin UX
The owner explicitly confirmed the old editor is the correct design even though its files date from September. Use repository root editor.html, editor.mjs and base.css as the visual and interaction baseline; inspect uuenda.html and existing admin modules too. Do not replace the old design with the newer stacked admin forms or invent a new layout. Preserve navigation, layout, compactness and editing workflow. Integrate existing functionality into that design, not vice versa. Compare screenshots of old and restored views at desktop and mobile widths. If a necessary reference is missing, report exactly what is missing.

## Timetable parity
Use root index.html and teacher-colors.json as the reference for the current public timetable. Preserve teacher names below subject names, exact existing teacher colors, diagonal split colors for combined lessons, compact equal-size cells, class and teacher filters, and existing break/current-time indicators where applicable. Use one shared teacher-color mapping, not random colors. Unknown teachers must be clearly flagged, not guessed. Verify every teacher assignment against source data; distinguish missing assignments from confirmed ones. Dropdowns sorted alphabetically (Estonian locale). No room management for now. Support direct lesson editing in the grid and ensure changes are reflected in preview.

## Existing functionality to preserve and integrate
Inspect admin/seed.json, admin/teacher-ui.mjs, admin/lesson-model.mjs, admin/cloud.mjs, admin/public-ui.mjs, admin/pdf-reader.mjs and existing tests before editing. Preserve teacher and subject management, classes, PDF/JSON import with review of unresolved assignments, conflict checks, events and school holidays, draft saving with revision conflict detection, version history and effective-date publication. Public view must use the published snapshot appropriate for each date while preserving the original public design. Never expose drafts publicly. Do not silently overwrite drafts or discard data. Preserve existing holiday dates and lesson times from project sources.

## Supabase and security
Use only the dedicated Halliste Supabase project vmfenaobchwqmzkvjbaz. Never use hunting-club databases. Preserve existing RLS, schedule_admins membership checks, private schedule_drafts and schedule_versions, and public read-only schedule_publications. No service-role key or credentials in browser code or repository. Browser uses publishable key only. Do not weaken authorization or expose personal data. Validate imports and escape user-controlled content. Do not request or reset the owner's password without authorization. Review migrations before applying; do not make destructive database changes.

## Acceptance checks
- Old editor layout demonstrably restored, not merely restyled new admin.
- Public and editor grids agree on teacher names, exact colors, diagonal split and compact layout.
- Class/teacher filters and direct editing work; missing teacher assignments reported.
- Auth, draft save/load, concurrent revision handling, version creation and date-based publication tested; unauthorized access denied.
- PDF import, conflict detection, events and holidays remain functional.
- Run npm ci, node --test admin/*.test.mjs, npm run build, npm test. Inspect package.json for additional checks.
- Verify built /test/admin/ and /test/ assets and links; use browser smoke tests/screenshots when available. Check GitHub Actions deployment success and actual live preview if accessible.
- Do not merge main. Report remaining limitations, tests, commit SHA and preview URLs only as verified: https://soouni.github.io/tunniplaan/test/ and https://soouni.github.io/tunniplaan/test/admin/.

## Working style
Continue through implementation and tests rather than stopping at a plan. Do not redesign without approval. Use Estonian for UI labels and owner-facing summaries. If unable to complete a step, state the precise blocker and next action.
