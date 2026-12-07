import { describe, it, expect } from "vitest";
import { canDeleteEvent, deleteEventConfirmText, deletedEventMessage } from "../eventDeletion";

describe("canDeleteEvent", () => {
  it("só administrador e recepção excluem evento, como a API", () => {
    expect(canDeleteEvent("ADMINISTRADOR")).toBe(true);
    expect(canDeleteEvent("RECEPÇÃO")).toBe(true);
    expect(canDeleteEvent("ATENDENTE")).toBe(false);
    expect(canDeleteEvent(null)).toBe(false);
    expect(canDeleteEvent(undefined)).toBe(false);
  });
});

describe("deleteEventConfirmText", () => {
  it("evento sem OS diz que nenhuma OS é afetada", () => {
    expect(deleteEventConfirmText(0)).toBe("Nenhuma OS está vinculada a este evento. Isso não pode ser desfeito.");
  });

  it("uma OS: singular, e ela continua existindo sem o vínculo", () => {
    expect(deleteEventConfirmText(1)).toBe(
      "1 OS está vinculada a este evento. Ela continua existindo, mas deixa de pertencer a um evento. Isso não pode ser desfeito."
    );
  });

  it("várias OS: plural", () => {
    expect(deleteEventConfirmText(3)).toBe(
      "3 OS estão vinculadas a este evento. Elas continuam existindo, mas deixam de pertencer a um evento. Isso não pode ser desfeito."
    );
  });

  it("contagem inválida é tratada como zero", () => {
    expect(deleteEventConfirmText(undefined)).toBe(deleteEventConfirmText(0));
  });
});

describe("deletedEventMessage", () => {
  it("usa o número de OS desvinculadas que a API devolve", () => {
    expect(deletedEventMessage({ deleted: true, unlinked_orders: 2 })).toBe("Evento excluído. 2 OS ficaram sem evento.");
    expect(deletedEventMessage({ deleted: true, unlinked_orders: 1 })).toBe("Evento excluído. 1 OS ficou sem evento.");
    expect(deletedEventMessage({ deleted: true, unlinked_orders: 0 })).toBe("Evento excluído.");
    expect(deletedEventMessage(undefined)).toBe("Evento excluído.");
  });
});
