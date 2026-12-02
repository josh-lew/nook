# 11: Drag-to-reorder ranking

**What to build:** The maker drags to reorder the Ideas list, Planning, active In progress, Paused and Completed, each ranked independently. The order persists.

**Blocked by:** 02, 10

**Status:** resolved

- [x] `reorderList(orderedIds)` rewrites ranks for one list
- [x] Drag to reorder on the Ideas tab and on the Planning, active In progress, Paused and Completed lists
- [x] Reordering one list never affects another
- [x] Data-layer tests cover rank writes

## Comments

- Drag was checked on a phone by the user, and in headless Chrome on a throwaway screen.
- `reorderList` needs no schema change. It refuses ids that aren't all in one list, and only writes changed ranks. The writes aren't one transaction: if some fail, the list shows an error with Retry, and the next drag rewrites every rank.
- Planning now sorts by rank. `insertProject` still saves no rank until ticket 15, so new Projects sit below ranked ones, and a Promoted Idea can land above them until the next drag.
- For ticket 12: don't pass `reorderList` a filtered list. Ranked items left out of the order move below it.
- Dragging a card to within 80pt of the top or bottom of the visible list (above the tab bar) scrolls the screen, faster the closer it gets. Lists opt in with `useDragScroll` on an `Animated.ScrollView`.
- A first device test found cards jumping too far, often to the top. Card heights were saved with `heights.set(updater)` from `onLayout`, which on native lost all but the last few heights, so they counted as 0. They are now saved with `modify`, which runs on the UI thread. Chrome missed this because there everything runs on one thread.
- Changed after testing: Completed is ranked too, at the user's request. A completed Project lands at the top (min rank − 1), so the list stays newest-completed-first until it is dragged. Older Completed rows have no rank and sit below the ranked ones, newest first. The spec and tickets 12, 13 and 15 are updated to match.
- Dropping a card no longer flashes. Once every card is measured, cards are absolutely positioned from an order kept on the UI thread, which a drop updates in a single frame. The re-render that follows keeps screen-reader order right without moving anything. Chrome showed no stray card in any frame across six drops.
