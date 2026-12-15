import type { AdRow, MetricField, ParsedAdsFile } from "@/lib/adsData";

/**
 * Converte a resposta do Worker /api/meta-insights (linhas diárias por campanha da
 * Graph API) no mesmo ParsedAdsFile que o parser de CSV entrega. Assim cards,
 * gráficos, filtros e relatórios continuam usando exatamente o mesmo cálculo.
 */

export const META_API_BASE = (import.meta.env.VITE_META_API_URL as string | undefined)?.replace(/\/$/, "")
  ?? "https://metrik-meta-insights.mktprimalads.workers.dev";

export const API_PERIOD_OPTIONS = [
  { value: "today", label: "Hoje" },
  { value: "yesterday", label: "Ontem" },
  { value: "last_7d", label: "Últimos 7 dias" },
  { value: "last_14d", label: "Últimos 14 dias" },
  { value: "last_30d", label: "Últimos 30 dias" },
  { value: "this_month", label: "Este mês" },
  { value: "last_month", label: "Mês passado" },
  { value: "maximum", label: "Máximo" },
] as const;

export type ApiDatePreset = (typeof API_PERIOD_OPTIONS)[number]["value"];

export interface ApiDateRange {
  since: string;
  until: string;
}

export type ApiDateSelection = ApiDatePreset | ApiDateRange;
type InsightsLevel = "campaign" | "adset";

export function isValidApiDateRange({ since, until }: ApiDateRange): boolean {
  const isDate = (value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + "T00:00:00Z");
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  };
  return isDate(since) && isDate(until) && since <= until;
}

export function insightsSearchParams(account: string, selection: ApiDateSelection, level: InsightsLevel): URLSearchParams {
  const params = new URLSearchParams({ account });
  if (typeof selection === "string") {
    params.set("date_preset", selection);
  } else {
    if (!isValidApiDateRange(selection)) throw new Error("Informe datas válidas com o início igual ou anterior ao fim.");
    params.set("since", selection.since);
    params.set("until", selection.until);
  }
  if (level === "adset") params.set("level", level);
  return params;
}

type MetaAdRow = AdRow & { adSet?: { id: string; name: string } };
type MetaParsedFile = Omit<ParsedAdsFile, "rows"> & { rows: MetaAdRow[] };

export interface MetaAccount {
  id: string;
  name: string;
  status: number;
  currency?: string;
  business?: string;
}

interface GraphAction {
  action_type?: string;
  value?: string | number;
}

export interface MetaInsightRow {
  account_id?: string;
  account_name?: string;
  campaign_id?: string;
  campaign_name?: string;
  adset_id?: string;
  adset_name?: string;
  objective?: string;
  date_start?: string;
  date_stop?: string;
  spend?: string;
  impressions?: string;
  reach?: string;
  frequency?: string;
  cpm?: string;
  inline_link_clicks?: string;
  inline_link_click_ctr?: string;
  cost_per_inline_link_click?: string;
  actions?: GraphAction[];
  action_values?: GraphAction[];
  video_p75_watched_actions?: GraphAction[];
}

export interface MetaInsightsResponse {
  account: string;
  datePreset?: string;
  level?: InsightsLevel;
  timeRange?: { since: string; until: string };
  fetchedAt: string;
  rows: MetaInsightRow[];
}

/**
 * Tipos de ação da Graph API para cada métrica do painel, em ordem de preferência.
 * Pegamos o primeiro tipo presente na linha (evita somar o total "lead" com os
 * subtipos, que a Meta repete dentro do mesmo array).
 */
export const ACTION_MAP = {
  /** Formulário instantâneo (cadastros no Facebook/Instagram) */
  forms: ["onsite_conversion.lead_grouped", "leadgen_grouped", "leadgen.other"],
  /** CompleteRegistration do pixel: conta como lead do site (regra do painel) */
  completeRegistrations: ["offsite_conversion.fb_pixel_complete_registration", "complete_registration", "omni_complete_registration"],
  /** Lead do pixel no site */
  leads: ["offsite_conversion.fb_pixel_lead"],
  conversations: ["onsite_conversion.messaging_conversation_started_7d"],
  contacts: ["onsite_web_contact", "offsite_conversion.fb_pixel_contact", "contact_total", "contact"],
  engagements: ["post_engagement"],
  purchases: ["omni_purchase", "purchase", "offsite_conversion.fb_pixel_purchase"],
} as const;

function toNumber(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function pickAction(list: GraphAction[] | undefined, types: readonly string[]): number | undefined {
  if (!list?.length) return undefined;
  for (const type of types) {
    const match = list.find((action) => action.action_type === type);
    if (match) return toNumber(match.value);
  }
  return undefined;
}

function sumActions(list: GraphAction[] | undefined): number | undefined {
  if (!list?.length) return undefined;
  return list.reduce((total, action) => total + (toNumber(action.value) ?? 0), 0);
}

function parseIsoDay(value: string | undefined): Date | undefined {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return undefined;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/** Converte uma linha da Graph API no AdRow que o parser de CSV produz. */
export function insightToAdRow(row: MetaInsightRow, id: number): MetaAdRow {
  const forms = pickAction(row.actions, ACTION_MAP.forms);
  const registrations = pickAction(row.actions, ACTION_MAP.completeRegistrations);
  const pixelLeads = pickAction(row.actions, ACTION_MAP.leads);
  return {
    id,
    campaign: row.campaign_name?.trim() || "Campanha sem nome",
    campaignId: row.campaign_id,
    ...(row.adset_id ? { adSet: { id: row.adset_id, name: row.adset_name?.trim() || row.adset_id } } : {}),
    date: parseIsoDay(row.date_start),
    spend: toNumber(row.spend),
    impressions: toNumber(row.impressions),
    reach: toNumber(row.reach),
    clicks: toNumber(row.inline_link_clicks),
    ctr: toNumber(row.inline_link_click_ctr),
    frequency: toNumber(row.frequency),
    cpm: toNumber(row.cpm),
    cpc: toNumber(row.cost_per_inline_link_click),
    results: undefined,
    costPerResult: undefined,
    forms,
    // Mesma regra do CSV: CompleteRegistration tem prioridade como "lead"
    leads: registrations ?? pixelLeads,
    costPerLead: undefined,
    conversations: pickAction(row.actions, ACTION_MAP.conversations),
    contacts: pickAction(row.actions, ACTION_MAP.contacts),
    engagements: pickAction(row.actions, ACTION_MAP.engagements),
    videoViews75: sumActions(row.video_p75_watched_actions),
    purchases: pickAction(row.actions, ACTION_MAP.purchases),
    revenue: pickAction(row.action_values, ACTION_MAP.purchases),
    costPerEngagement: undefined,
    costPerVideoView75: undefined,
  };
}

const EXPECTED: Array<{ key: keyof AdRow; label: string }> = [
  { key: "spend", label: "Gasto" },
  { key: "clicks", label: "Cliques" },
  { key: "ctr", label: "CTR" },
  { key: "impressions", label: "Impressões" },
  { key: "frequency", label: "Frequência" },
  { key: "cpm", label: "CPM" },
  { key: "forms", label: "Formulários" },
  { key: "leads", label: "Lead" },
  { key: "conversations", label: "Conversas" },
  { key: "contacts", label: "Contatos" },
];

const SOURCE_LABELS: Partial<Record<MetricField, string>> = {
  campaign: "API Meta · campaign_name",
  date: "API Meta · date_start",
  spend: "API Meta · spend",
  impressions: "API Meta · impressions",
  reach: "API Meta · reach",
  clicks: "API Meta · inline_link_clicks",
  ctr: "API Meta · inline_link_click_ctr",
  frequency: "API Meta · frequency",
  cpm: "API Meta · cpm",
  cpc: "API Meta · cost_per_inline_link_click",
  forms: "API Meta · onsite_conversion.lead_grouped",
  leads: "API Meta · fb_pixel_complete_registration / fb_pixel_lead",
  conversations: "API Meta · messaging_conversation_started_7d",
  contacts: "API Meta · contact",
  engagements: "API Meta · post_engagement",
  videoViews75: "API Meta · video_p75_watched_actions",
  purchases: "API Meta · purchase",
  revenue: "API Meta · action_values.purchase",
};

export function periodLabel(preset: string | undefined): string {
  return API_PERIOD_OPTIONS.find((option) => option.value === preset)?.label ?? "Período personalizado";
}

/** Converte a resposta inteira no ParsedAdsFile usado pelo painel. */
export function insightsToParsedFile(response: MetaInsightsResponse, account?: MetaAccount): MetaParsedFile {
  const rows = response.rows
    .map((row, index) => insightToAdRow(row, index))
    .filter((row) => [row.spend, row.impressions, row.clicks, row.forms, row.leads, row.conversations, row.contacts, row.purchases].some((value) => value !== undefined));
  const accountName = account?.name ?? response.rows[0]?.account_name ?? response.account;
  const label = response.timeRange
    ? `${response.timeRange.since} a ${response.timeRange.until}`
    : periodLabel(response.datePreset);
  const sources: Partial<Record<MetricField, string>> = {};
  (Object.keys(SOURCE_LABELS) as MetricField[]).forEach((field) => {
    if (field === "campaign" || field === "date" || rows.some((row) => row[field as keyof AdRow] !== undefined)) {
      sources[field] = SOURCE_LABELS[field];
    }
  });
  const dates = rows.map((row) => row.date).filter((date): date is Date => date !== undefined).sort((a, b) => a.getTime() - b.getTime());
  return {
    fileName: `API Meta · ${label}`,
    accountName,
    sourceFileNames: [`API Meta · ${label}`],
    sourceAccountNames: accountName ? [accountName] : [],
    headers: Object.values(SOURCE_LABELS) as string[],
    rows,
    sources,
    missing: rows.length ? EXPECTED.filter(({ key }) => rows.every((row) => row[key] === undefined)).map(({ label: name }) => name) : [],
    dateRange: dates.length ? { start: dates[0], end: dates[dates.length - 1] } : undefined,
  };
}

async function readJson<T>(response: Response): Promise<T> {
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error(`A API respondeu ${response.status} sem dados válidos.`);
  }
  if (!response.ok) {
    const message = (body as { error?: string })?.error;
    throw new Error(message ?? `A API respondeu ${response.status}.`);
  }
  return body as T;
}

async function fetchWithTimeout(url: string, timeoutMs = 45000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } catch (cause) {
    if (controller.signal.aborted) throw new Error("A Meta demorou demais para responder. Tente um período menor ou clique em Atualizar dados de novo.");
    throw new Error("Não consegui falar com a API do painel. Confira sua internet e tente de novo.", { cause });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchMetaAccounts(): Promise<MetaAccount[]> {
  const response = await fetchWithTimeout(`${META_API_BASE}/api/meta-accounts`);
  const body = await readJson<{ accounts: MetaAccount[] }>(response);
  return body.accounts ?? [];
}

export async function fetchMetaInsights(account: string, selection: ApiDateSelection, level: InsightsLevel = "campaign"): Promise<MetaInsightsResponse> {
  const params = insightsSearchParams(account, selection, level);
  const response = await fetchWithTimeout(`${META_API_BASE}/api/meta-insights?${params}`);
  const insights = await readJson<MetaInsightsResponse>(response);
  if (level === "adset" && insights.level !== "adset") {
    throw new Error("O filtro de público aguarda a atualização da API do painel.");
  }
  return insights;
}
