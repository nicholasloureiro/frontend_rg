import { tabByKey } from "../../../utils/orderPhase";
import { orderFocusPath } from "../../../utils/orderListParams";

// A click on an OS in the dashboard shows its card in the tab where it lives,
// so the attendant picks the action there (marcar devolvida, retirada…)
// instead of landing on the edit form. The payload only says what is due, so
// the tab is derived from it; if the guess is wrong the list says the OS is
// not there and offers the search across every tab.

const abaValida = (fase) => (tabByKey(fase) ? fase : null);

// Late items follow the backend rule: a late return is listed only in
// Atrasadas; a late pickup stays in Aguardando retirada.
const ABA_DO_ATRASO = { devolucao: "ATRASADO", retirada: "AGUARDANDO_RETIRADA" };

export const abaDoAtraso = (item) => ABA_DO_ATRASO[item?.tipo] ?? null;

// itens_hoje carries no phase today. A return due today is on time (it only
// becomes late after the one-day grace), a pickup today is usually ready, and
// a fitting happens while the clothes are being made.
const ABA_DO_HOJE = { devolucao: "AGUARDANDO_DEVOLUCAO", retirada: "AGUARDANDO_RETIRADA", prova: "EM_PRODUCAO" };

export const abaDoHoje = (item) => abaValida(item?.fase ?? item?.phase) ?? ABA_DO_HOJE[item?.tipo] ?? null;

export const abaDaOsDoDia = (linha) => abaValida(linha?.fase);

// No tab to show it in (an unknown phase): opening the OS is all that is left.
export const linkDaOs = (aba, id) => (aba ? orderFocusPath(aba, id) : `/ordens/${id}`);
