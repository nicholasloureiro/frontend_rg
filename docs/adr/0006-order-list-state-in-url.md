# 6. OS list state lives in the URL

Date: 2026-11-30

## Status

Accepted

## Context

The OS list (`src/components/ServiceOrderList.jsx`) kept the tab, page,
search, ordering and date filters in component state. Opening an OS unmounts
the list, so "Voltar à lista" (and the browser's Back) always reopened
Pendentes, page 1, no filters, scrolled to the top. At the counter that means
finding the same order again with a customer waiting. A reload (F5) or a link
sent to a colleague lost the place too.

The fetch logic was also spread over five handlers (tab change, ordering,
date filter, search, pagination), each rebuilding the filters by hand, and a
mutation swapped the whole list for a spinner.

## Decision

- The list state is the query string of `/ordens`:
  `aba`, `pagina`, `tam`, `busca`, `ordem`, `data`, `de`, `ate`
  (`src/utils/orderListParams.js`). Defaults are left out of the URL; any
  invalid value (unknown tab, page `0`, size `33`, `2026-13-40`) silently
  falls back to its default. The key order is fixed so the same screen always
  produces the same string.
- `src/hooks/useOrderListParams.js` wraps `useSearchParams`. Tab and page
  changes push a history entry (Back walks through them); filter changes
  replace the current entry so typing never floods the history.
- One effect fetches the list, keyed on the serialized params plus a reload
  counter, with the existing `AbortController` so a slow answer for an old
  state never overwrites the current one. A 404 on page > 1 steps back a page.
- Changing tab resets the page and the per-phase date (`data` means "data de
  produção" in one tab and "data de retirada" in another); search, period
  and ordering carry over.
- Opening an OS navigates with `state: { from: location.search }` and saves
  `window.scrollY` in `sessionStorage` under `ordens-scroll:<search>`. The OS
  page's back action goes to `/ordens` + `from` (only a string starting with
  `?` is accepted); the list restores the scroll once its first load lands.
- The chosen view (list or cards, default list) is a per-browser preference
  in `localStorage` (`ordens-visualizacao`), not part of the URL.
- A refetch keeps the rows on screen and shows a thin progress bar; the
  spinner only appears when there is nothing of the current tab to show.

## Consequences

- Back, F5 and shared links all reopen the same tab, page and filters.
- Anything that changes the list goes through `setParams`; new filters must
  be added to `orderListParams.js` (parse, serialize, `toApiFilters`) and its
  tests.
- Browser storage can be unavailable (private mode); every access is wrapped
  and the list still works, it just opens at the top or in the default view.
