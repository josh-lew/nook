# 12: Filters and sorts

**What to build:** The Ideas tab and every Stage page have a hobby filter and sort options: my order, newest, oldest, A–Z, plus completion date for Completed.

**Blocked by:** 02, 10

**Status:** ready-for-agent

- [x] `getIdeas` and the Stage list query accept a hobby filter and a sort
- [x] Every list defaults to my order (Completed is ranked since ticket 11)
- [x] Filter and sort controls on the Ideas tab and each Stage page
- [x] Drag-to-reorder is only available when sorted by my order (if ticket 11 has landed)
- [x] Data-layer tests cover each sort and the filter

## Comments

- Drag is offered only with All hobbies and My order, stricter than the ticket says: per the ticket 11 note, `reorderList` must get the whole list, or the hidden ranked items move below the shown ones. A hint under the controls says so.
- Sorting happens after the query, on the client; the hobby filter is an `eq` in the query. A–Z ignores case, then newest first. Completion date is newest completed first, rows without a date last. `getProjectsByStatus` refuses the completion-date sort for other Stages.
- In progress shares one control; Active and Paused are each sorted on their own.
- Filter and sort live in screen state, so they reset when the screen unmounts.
- Not checked in the running app yet; only data-layer tests and type checks.
- Already there before this ticket: in my order, unranked Completed rows sit below ranked ones by newest created, not newest completed.
