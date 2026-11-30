# 5. OS items as an array driven by a reducer

Date: 2026-11-30

## Status

Accepted

## Context

The OS wizard (`src/pages/OrdemServico.jsx`) kept every item as flat keys
(`paletoNumero`, `calcaCor`, `gravataDescricao`…) duplicated in `formData` and
`inputValues`. Loading used `itens.find(i => i.tipo === "paleto")`, so an OS
could hold one paletó, one camisa and one calça: a customer renting a suit for
the wedding and another for the reception needed two OS, and an OS that
somehow had two paletós lost the second one on the next save (the save
replaces all items).

The backend is gaining `conjunto` (which suit a piece belongs to) and a stable
item order; today it ignores the field and returns items in creation order.

## Decision

- Every item of the OS — suit pieces and accessories — lives in one array
  `[{uid, tipo, numero, cor, manga, marca, cintura, perna, ajuste,
  ajusteCintura, ajusteComprimento, descricao, extras, extensor, venda,
  conjunto, …}]` owned by `useReducer(itemsReducer)` (`src/utils/osItems.js`).
  The `*Ativo` flags keep each adjustment's checkbox apart from its value, and
  `seguePaleto` marks a calça whose cor/marca still follow its paletó.
- Actions: `hydrate`, `add`, `remove`, `update`, `toggleType` (accessories:
  one per type), `copyFromPaleto`, `setSold`. Every change renumbers
  `conjunto` as the piece's position inside its type (Paletó 2 → conjunto 2).
- A new calça takes cor/marca from the paletó at the same position, else the
  first paletó, and keeps following it until the attendant picks its own
  cor or marca; "Usar cor e marca do paletó" copies again on demand. Loading
  an OS never rewrites saved values.
- `src/utils/osMappers.js` is the only bridge to the API:
  `orderToForm(order)` (client, dates, payment), `orderToItems(order)` (every
  item, API order; colete comes back under `itens` with its descrição in
  `extras`) and `buildOsPayload({form, items, sinalForms, draft})` for both
  "Finalizar OS" and "Salvar Rascunho". Suit pieces are sent grouped by
  conjunto with their `conjunto`; empty unsold pieces are dropped;
  accessories (colete included) go under `acessorios`. `venda` is per piece in
  "Aluguel + Venda", all true in "Venda", all false in "Aluguel".
- The steps render `src/components/os/` (`ItemListStep` with `PaletoFields`,
  `CamisaFields`, `CalcaFields`, and `AcessoriosStep`); the preview and the
  "Itens Vendidos" select read the same list through `src/utils/osPreview.js`.
- Fixtures in `src/utils/__tests__/fixtures/` follow the detail response and
  pin load → save, including a two-suit round trip.

## Consequences

- An OS can carry any number of suits; the printed OS lists one card per
  piece ("Paletó 1", "Paletó 2"; no number when there is only one).
- Items carry a client-side `uid`; the backend `id` is kept when present but
  not sent, because the update endpoint still replaces all items.
- Until the backend stores `conjunto`, the grouping survives a reload only
  through the order of the items (pieces are numbered by position inside
  their type, which the creation order preserves).
- Unticking an accessory removes it from the list, so its details are
  cleared (the flat form used to keep them hidden).
- New item fields go into `createItem`, the two mapper directions and the
  field component; nothing else needs to know about them.
