import { describe, expect, it } from "vitest";
import { classifyOverviewRows, summarizeOverview } from "./overviewResults";

describe("resultados da visão geral", () => {
  const rows = [
    { id: 1, campaign: "WhatsApp", spend: 90, conversations: 10 },
    { id: 2, campaign: "WhatsApp", spend: 10 },
    { id: 3, campaign: "SITE · CONTATO · Grupo WhatsApp", spend: 30, conversations: 1, contacts: 3 },
    { id: 4, campaign: "FORM_FB", spend: 30, forms: 2, leads: 1 },
    { id: 5, campaign: "SITE", spend: 20, leads: 1 },
  ];
  it("mostra um tipo no recorte único e inclui os dias sem conversão no custo", () => {
    const view = summarizeOverview(classifyOverviewRows(rows.slice(0, 2)));
    expect(view).toMatchObject({ kind: "conversations", count: 10, cost: 10 });
  });
  it("não cria uma aba de outro tipo quando ele tem zero eventos", () => {
    const view = summarizeOverview(classifyOverviewRows([rows[0], { id: 6, campaign: "Contatos", spend: 10, contacts: 0 }]));
    expect(view.kind).toBe("conversations");
    expect([...view.counts.keys()]).toEqual(["conversations"]);
  });
  it("soma um evento por conjunto e recalcula os indicadores na aba escolhida", () => {
    const classified = classifyOverviewRows(rows);
    const total = summarizeOverview(classified);
    expect(total.count).toBe(16);
    expect(total.kind).toBeUndefined();
    expect(total.cost).toBeCloseTo(180 / 16);
    expect(summarizeOverview(classified, "contacts")).toMatchObject({ count: 3, cost: 10 });
  });
});
