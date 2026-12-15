import { aggregateMetrics, normalizeHeader, type AdRow } from "./adsData";

export const resultTypes = {
  conversations: { tab: "WhatsApp", label: "Conversas iniciadas", cost: "Custo por conversa" },
  contacts: { tab: "Contatos", label: "Contatos", cost: "Custo por contato" },
  forms: { tab: "Formulários", label: "Formulários", cost: "Custo por formulário" },
  leads: { tab: "Leads do site", label: "Leads do site", cost: "Custo por lead" },
  purchases: { tab: "Compras", label: "Compras", cost: "Custo por compra" },
} as const;

type ResultKind = keyof typeof resultTypes;
export type ResultSelection = "all" | ResultKind;
export type OverviewRow = AdRow & { adSet?: { id: string } };

function resultHints(campaign: string): ResultKind[] {
  const name = normalizeHeader(campaign);
  if (/\b(form fb|form|formulario|formularios|instant form)\b/.test(name)) return ["forms"];
  if (/\b(contato|contatos)\b/.test(name)) return ["contacts"];
  if (/\b(site|pixel|lp|lpo|landing page)\b/.test(name)) return ["leads", "contacts"];
  if (/\b(conversa|conversas|mensagens|whatsapp|wpp)\b/.test(name)) return ["conversations"];
  if (/\b(compra|compras|purchase|vendas)\b/.test(name)) return ["purchases"];
  return [];
}

export function classifyOverviewRows(rows: OverviewRow[]) {
  const units = new Map<string, OverviewRow[]>();
  for (const row of rows) {
    const key = row.adSet ? `adset:${row.adSet.id}` : `campaign:${row.campaignId ?? row.campaign}`;
    const unit = units.get(key);
    if (unit) unit.push(row);
    else units.set(key, [row]);
  }

  return [...units.values()].flatMap((unit) => {
    const hasEvents = (kind: ResultKind) => unit.some((row) => (row[kind] ?? 0) > 0);
    const order = Object.keys(resultTypes) as ResultKind[];
    const hints = resultHints(unit[0].campaign);
    const fallback = hints.find(hasEvents) ?? order.find(hasEvents)
      ?? hints.find((kind) => unit.some((row) => row[kind] !== undefined))
      ?? (hints.length === 1 ? hints[0] : undefined);
    return unit.map((row) => {
      const kind = row.resultKind ?? fallback;
      return { row, kind, count: kind === undefined ? undefined : row[kind] ?? 0 };
    });
  });
}

export function summarizeOverview(items: ReturnType<typeof classifyOverviewRows>, selection: ResultSelection = "all") {
  const included = selection === "all" ? items : items.filter(({ kind }) => kind === selection);
  const counts = new Map<ResultKind, number>();
  for (const { kind, count } of included) {
    if (kind !== undefined) counts.set(kind, (counts.get(kind) ?? 0) + (count ?? 0));
  }
  if (selection === "all" && [...counts.values()].some((value) => value > 0)) {
    for (const [kind, value] of counts) if (value === 0) counts.delete(kind);
  }
  const count = counts.size ? [...counts.values()].reduce((sum, value) => sum + value, 0) : undefined;
  const kind = selection === "all" ? (counts.size === 1 ? counts.keys().next().value : undefined) : selection;
  const metrics = aggregateMetrics(included.map(({ row }) => row));
  const cost = count && metrics.spend !== undefined ? metrics.spend / count : undefined;
  const rate = count !== undefined && metrics.clicks ? count / metrics.clicks * 100 : undefined;
  return { metrics, counts, count, kind, cost, rate };
}
