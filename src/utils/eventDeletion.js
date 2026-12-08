// Mirrors DELETE /api/v1/events/<id>/: the API answers 403 to anyone else, so the
// button is hidden instead of offering an action that is always refused.
const DELETE_ROLES = ["ADMINISTRADOR", "RECEPÇÃO"];

export const canDeleteEvent = (personType) => DELETE_ROLES.includes(personType);

const countOf = (value) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : 0;
};

// The linked orders survive (event = NULL); saying so up front stops the shop
// from fearing it is deleting customers' orders along with the event.
export function deleteEventConfirmText(linkedOrders) {
  const n = countOf(linkedOrders);
  const tail = "Isso não pode ser desfeito.";
  if (n === 0) return `Nenhuma OS está vinculada a este evento. ${tail}`;
  if (n === 1) return `1 OS está vinculada a este evento. Ela continua existindo, mas deixa de pertencer a um evento. ${tail}`;
  return `${n} OS estão vinculadas a este evento. Elas continuam existindo, mas deixam de pertencer a um evento. ${tail}`;
}

export function deletedEventMessage(response) {
  const n = countOf(response?.unlinked_orders);
  if (n === 0) return "Evento excluído.";
  return n === 1 ? "Evento excluído. 1 OS ficou sem evento." : `Evento excluído. ${n} OS ficaram sem evento.`;
}
