// Accessory catalogue for the OS form. The keys double as the boolean field
// names in the form state and as `tipo` in the API payload, so the sold-items
// lists and the preview stay in step when an accessory is added (e.g. meia).
export const ACCESSORIES = [
  { key: "suspensorio", label: "Suspensório" },
  { key: "passante", label: "Passante" },
  { key: "lenco", label: "Lenço" },
  { key: "gravata", label: "Gravata" },
  { key: "cinto", label: "Cinto" },
  { key: "sapato", label: "Sapato" },
  { key: "meia", label: "Meia" },
  { key: "colete", label: "Colete" },
];

export const selectedAccessoryKeys = (formData) =>
  ACCESSORIES.filter((a) => formData?.[a.key]).map((a) => a.key);

// Preview lines used to print "Azul - " when the description was empty.
export const joinFilled = (parts, separator = " - ") =>
  parts
    .filter((p) => p !== null && p !== undefined && String(p).trim() !== "")
    .join(separator);

// ---------------------------------------------------------------------------
// Items as a list. A customer may take more than one suit in the same OS
// (wedding + reception), so paletó/camisa/calça can repeat; accessories stay
// one per type. Every item of the OS — suit pieces and accessories — lives in
// one array driven by itemsReducer (see docs/adr/0005-os-items-as-arrays.md).

export const SUIT_TYPES = ["paleto", "camisa", "calca"];
export const SUIT_LABELS = { paleto: "Paletó", camisa: "Camisa", calca: "Calça" };
export const ITEM_LABELS = {
  ...SUIT_LABELS,
  ...Object.fromEntries(ACCESSORIES.map((a) => [a.key, a.label])),
};
export const isSuitType = (tipo) => SUIT_TYPES.includes(tipo);

let uidSeq = 0;
// Only needs to be unique inside one open form: React keys and reducer targets.
const newUid = () => `item-${Date.now().toString(36)}-${(uidSeq++).toString(36)}`;

export function createItem(tipo, attrs = {}) {
  return {
    uid: newUid(),
    tipo,
    numero: "",
    cor: "",
    manga: "",
    marca: "",
    cintura: "",
    perna: "",
    // The value and its checkbox are separate: unticking keeps what was typed
    // (as the flat form did) but the value is not sent.
    ajuste: "",
    ajusteAtivo: false,
    ajusteCintura: "",
    ajusteCinturaAtivo: false,
    ajusteComprimento: "",
    ajusteComprimentoAtivo: false,
    descricao: "",
    extras: "",
    extensor: false,
    venda: false,
    conjunto: 1,
    // A calça copies cor/marca from its paletó until the attendant picks its
    // own; most suits are one colour and one brand. paletoUid pins the copy to
    // one paletó, so removing or reordering paletós never repoints it.
    seguePaleto: tipo === "calca",
    paletoUid: null,
    ...attrs,
  };
}

const filled = (v) => String(v ?? "").trim() !== "";

export function isItemEmpty(item) {
  return ![
    item.numero,
    item.cor,
    item.manga,
    item.marca,
    item.cintura,
    item.perna,
    item.extras,
    item.descricao,
    item.ajusteAtivo ? item.ajuste : "",
    item.ajusteCinturaAtivo ? item.ajusteCintura : "",
    item.ajusteComprimentoAtivo ? item.ajusteComprimento : "",
  ].some(filled);
}

const indexInType = (items, item) =>
  items.filter((i) => i.tipo === item.tipo).findIndex((i) => i.uid === item.uid);

// "Paletó 2" for suit pieces, the plain name for accessories.
export function itemLabel(item, items) {
  const base = ITEM_LABELS[item.tipo] || item.tipo;
  if (!isSuitType(item.tipo)) return base;
  return `${base} ${indexInType(items, item) + 1}`;
}

// The paletó a calça takes cor/marca from: the one it is pinned to, else the
// same position, else the first one.
export function suitSourceFor(items, calca) {
  const paletos = items.filter((i) => i.tipo === "paleto");
  if (paletos.length === 0) return null;
  if (calca.paletoUid) return paletos.find((p) => p.uid === calca.paletoUid) || null;
  return paletos[indexInType(items, calca)] || paletos[0];
}

export const copySuitAttrs = (target, source) => ({
  ...target,
  cor: source.cor,
  marca: source.marca,
});

// conjunto = position of the piece inside its type (Paletó 2 → conjunto 2).
function renumber(items) {
  const seen = {};
  return items.map((item) => {
    if (!isSuitType(item.tipo)) return item.conjunto === 1 ? item : { ...item, conjunto: 1 };
    seen[item.tipo] = (seen[item.tipo] || 0) + 1;
    return item.conjunto === seen[item.tipo] ? item : { ...item, conjunto: seen[item.tipo] };
  });
}

// Copies into a following calça only. A following calça holds nothing the
// attendant typed (empty, or a previous copy from the same paletó), so this
// never overwrites a decision.
function follow(item, source) {
  if (item.tipo !== "calca" || !item.seguePaleto || !source) return item;
  const pinned = item.paletoUid === source.uid ? item : { ...item, paletoUid: source.uid };
  if (source.cor === pinned.cor && source.marca === pinned.marca) return pinned;
  return copySuitAttrs(pinned, source);
}

// Runs only when a paletó's own cor/marca changes; adding, removing or
// reordering pieces must not copy anything (that is how removing Paletó 1
// used to repaint Calça 1 with the next paletó's colour).
function followPaleto(items, paleto) {
  return items.map((item) =>
    item.tipo === "calca" && suitSourceFor(items, item)?.uid === paleto.uid
      ? follow(item, paleto)
      : item
  );
}

// A calça pinned to a removed paletó keeps its values and stops following.
function releaseOrphans(items) {
  const paletoUids = new Set(items.filter((i) => i.tipo === "paleto").map((i) => i.uid));
  return items.map((item) =>
    item.tipo === "calca" && item.paletoUid && !paletoUids.has(item.paletoUid)
      ? { ...item, paletoUid: null, seguePaleto: false }
      : item
  );
}

export function itemsReducer(state, action) {
  switch (action.type) {
    case "hydrate":
      // Loaded data is shown as saved: no copying from the paletó here.
      return renumber(action.items || []);
    case "add": {
      const added = createItem(action.tipo, action.attrs);
      const items = renumber([...state, added]);
      if (added.tipo !== "calca") return items;
      return items.map((item) => (item.uid === added.uid ? follow(item, suitSourceFor(items, item)) : item));
    }
    case "remove":
      return releaseOrphans(renumber(state.filter((i) => i.uid !== action.uid)));
    case "update": {
      let changed = null;
      const items = state.map((item) => {
        if (item.uid !== action.uid) return item;
        const next = { ...item, ...action.changes };
        changed = next;
        const touchedOwnColour =
          item.tipo === "calca" &&
          ("cor" in action.changes || "marca" in action.changes) &&
          !("seguePaleto" in action.changes);
        return touchedOwnColour ? { ...next, seguePaleto: false } : next;
      });
      const paletoColour =
        changed?.tipo === "paleto" && ("cor" in action.changes || "marca" in action.changes);
      return paletoColour ? followPaleto(items, changed) : items;
    }
    case "copyFromPaleto":
      // The attendant asked for it, so overwriting is the point here.
      return state.map((item) => {
        if (item.uid !== action.uid) return item;
        const source = suitSourceFor(state, item);
        return source
          ? { ...copySuitAttrs(item, source), paletoUid: source.uid, seguePaleto: true }
          : item;
      });
    case "toggleType": {
      const has = state.some((i) => i.tipo === action.tipo);
      const on = action.on ?? !has;
      if (on) return has ? state : renumber([...state, createItem(action.tipo)]);
      return releaseOrphans(renumber(state.filter((i) => i.tipo !== action.tipo)));
    }
    case "setSold":
      return state.map((item) => {
        const venda = action.uids.includes(item.uid);
        return item.venda === venda ? item : { ...item, venda };
      });
    default:
      return state;
  }
}

// venda per piece only means something in "Aluguel + Venda"; a sale sells
// everything and a rental nothing.
export function isSoldIn(modalidade, item) {
  if (modalidade === "Venda") return true;
  if (modalidade === "Aluguel + Venda") return !!item.venda;
  return false;
}

// What gets saved (and printed): accessories always, suit pieces when they
// carry something — an empty piece would become a blank product row, but a
// sold one still records the sale.
export const isItemSent = (item, modalidade) =>
  !isSuitType(item.tipo) || isSoldIn(modalidade, item) || !isItemEmpty(item);

const SUIT_RANK = Object.fromEntries(SUIT_TYPES.map((t, i) => [t, i]));
const ACCESSORY_RANK = Object.fromEntries(ACCESSORIES.map((a, i) => [a.key, i]));

// Suit pieces grouped by conjunto (paletó, camisa, calça inside each), the
// way the printed OS lists them. Expects a renumbered list.
export const suitPiecesBySuit = (items) =>
  items
    .filter((i) => isSuitType(i.tipo))
    .sort((a, b) => a.conjunto - b.conjunto || SUIT_RANK[a.tipo] - SUIT_RANK[b.tipo]);

export const accessoriesInCatalogueOrder = (items) =>
  items
    .filter((i) => i.tipo in ACCESSORY_RANK)
    .sort((a, b) => ACCESSORY_RANK[a.tipo] - ACCESSORY_RANK[b.tipo]);
