# 16: Remove the old pattern columns

**What to build:** Contract step for the Pattern model. Now that Pattern Options and Pattern Files are used everywhere, drop `pattern_url` and `pattern_file_url` and remove every remaining reference. Existing data is test data only; no migration needed.

**Blocked by:** 05, 06, 15

**Status:** resolved

- [x] Schema script drops both columns and recreates the `active_projects` view
- [x] No types, queries, mappers, uploads or UI reference the old columns
- [ ] All tests, lint and type checks pass

## Comments

- Implemented on `chore/remove-old-pattern-columns` with `supabase/schema/14_drop_old_pattern_columns.sql`. Tests (286) and `tsc` pass. Lint still reports 3 `react-hooks/set-state-in-effect` errors in `src/components/explore/status-page.tsx` and `src/hooks/use-color-scheme.web.ts`. They were already on `main`, are outside this ticket and need fixing separately, so the last box stays unticked.
