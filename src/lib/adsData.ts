export type MetricField =
  | "campaign"
  | "accountName"
  | "date"
  | "spend"
  | "impressions"
  | "reach"
  | "clicks"
  | "ctr"
  | "frequency"
  | "cpm"
  | "cpc"
  | "results"
  | "resultIndicator"
  | "costPerResult"
  | "forms"
  | "leads"
  | "completeRegistrations"
  | "conversations"
  | "contacts"
  | "engagements"
  | "videoViews75"
  | "purchases"
  | "revenue"
  | "costPerEngagement"
  | "costPerVideoView75";

export interface AdRow {
  id: number;
  campaign: string;
  campaignId?: string;
  resultKind?: "conversations" | "contacts" | "forms" | "leads" | "purchases";
  date?: Date;
  spend?: number;
  impressions?: number;
  reach?: number;
  clicks?: number;
  ctr?: number;
  frequency?: number;
  cpm?: number;
  cpc?: number;
  results?: number;
  costPerResult?: number;
  forms?: number;
  leads?: number;
  costPerLead?: number;
  conversations?: number;
  contacts?: number;
  engagements?: number;
  videoViews75?: number;
  purchases?: number;
  revenue?: number;
  costPerEngagement?: number;
  costPerVideoView75?: number;
}

export interface ParsedAdsFile {
  fileName: string;
  accountName?: string;
  sourceFileNames: string[];
  sourceAccountNames: string[];
  headers: string[];
  rows: AdRow[];
  sources: Partial<Record<MetricField, string>>;
  missing: string[];
  dateRange?: { start: Date; end: Date };
}

export interface AggregateMetrics {
  spend?: number;
  impressions?: number;
  reach?: number;
  clicks?: number;
  ctr?: number;
  frequency?: number;
  cpm?: number;
  cpc?: number;
  results?: number;
  resultLabel: string;
  costPerResult?: number;
  forms?: number;
  leads?: number;
  conversations?: number;
  contacts?: number;
  costPerForm?: number;
  costPerLead?: number;
  costPerConversation?: number;
  costPerContact?: number;
  engagements?: number;
  videoViews75?: number;
  purchases?: number;
  revenue?: number;
  costPerPurchase?: number;
  roas?: number;
  costPerEngagement?: number;
  costPerVideoView75?: number;
}

const COMPLETE_REGISTRATION_ALIASES = [
  "CompleteRegistration",
  "complete registration",
  "completed registration",
  "registrations completed",
  "registration complete",
  "cadastro concluído",
  "cadastros concluídos",
  "cadastro completo",
  "cadastros completos",
  "registro concluído",
  "registros concluídos",
  "inscrição concluída",
  "inscrições concluídas",
  "conclusão de cadastro",
  "conclusões de cadastro",
];

const HEADER_ALIASES: Record<MetricField, string[]> = {
  campaign: ["campaign name", "nome da campanha", "campanha", "campaign"],
  accountName: ["account name", "ad account name", "nome da conta de anúncios", "nome da conta de anuncios", "nome da conta", "conta de anúncios", "conta de anuncios"],
  date: ["reporting starts", "date start", "start date", "início dos relatórios", "data de início", "data inicial", "date", "data", "day"],
  spend: ["amount spent", "valor gasto", "valor usado", "valor utilizado", "spend", "gasto", "spent"],
  impressions: ["impressions", "impressões", "impressoes"],
  reach: ["reach", "alcance"],
  clicks: ["link clicks", "cliques no link", "outbound clicks", "cliques de saída", "cliques de saida", "cliques", "clicks"],
  ctr: ["ctr (link", "click-through rate", "click through rate", "taxa de cliques", "ctr"],
  frequency: ["frequency", "frequência", "frequencia"],
  cpm: ["cpm", "cost per 1,000 impressions", "custo por mil impressões", "custo por mil impressoes"],
  cpc: ["cost per link click", "custo por clique no link", "cost per click", "custo por clique", "cpc"],
  results: ["results", "resultado", "resultados", "conversions", "conversão", "conversões", "conversao", "conversoes", "conversion", "purchase results", "compras"],
  resultIndicator: ["result indicator", "indicator of results", "indicador de resultados", "indicador do resultado", "indicador de resultado"],
  costPerResult: ["cost per result", "custo por resultado", "cost per conversion", "custo por conversão", "cost per lead", "custo por lead"],
  forms: ["instant form leads", "lead form", "form completions", "formulário", "formulario", "formulários", "formularios"],
  leads: ["leads", "lead", "site leads", "website leads", "lead do site", "leads do site"],
  completeRegistrations: COMPLETE_REGISTRATION_ALIASES,
  conversations: ["messaging conversations started", "conversations started", "conversas iniciadas", "conversas por mensagem iniciadas", "conversas"],
  contacts: ["contacts", "contato", "contatos", "contact"],
  engagements: ["post engagements", "post engagement", "engagement with the post", "engagement with post", "engagements", "engajamento com a publicação", "engajamentos com a publicação", "engajamento com publicação", "engajamentos com publicação", "engajamento da publicação", "engajamentos"],
  videoViews75: ["video plays at 75%", "video views at 75%", "video view at 75%", "video plays 75%", "video views 75%", "75% video views", "watched 75% of video", "video watched at 75%", "visualizou 75% do vídeo", "visualizou 75% do video", "visualizações do vídeo a 75%", "visualização do vídeo a 75%", "visualizações de vídeo a 75%", "visualizacao de video a 75%"],
  purchases: ["website purchases", "purchases", "purchase", "compras no site"],
  revenue: ["purchase conversion value", "purchase value", "conversion value", "valor de conversão", "valor de conversao", "valor de compras", "receita"],
  costPerEngagement: ["cost per post engagement", "cost per engagement", "custo por engajamento", "custo por engajamento com a publicação", "custo por engajamento da publicação"],
  costPerVideoView75: ["cost per 75% video view", "cost per video view at 75%", "custo por visualização de 75% do vídeo", "custo por visualizacao de 75% do video", "custo por visualização do vídeo a 75%", "custo por visualizacao do video a 75%"],
};

const EXPECTED_FIELDS: Array<{ key: MetricField; label: string }> = [
  { key: "spend", label: "Gasto" },
  { key: "clicks", label: "Cliques" },
  { key: "ctr", label: "CTR" },
  { key: "results", label: "Resultados/conversões" },
  { key: "impressions", label: "Impressões" },
  { key: "frequency", label: "Frequência" },
  { key: "cpm", label: "CPM" },
  { key: "forms", label: "Formulários" },
  { key: "leads", label: "Lead" },
  { key: "conversations", label: "Conversas" },
  { key: "contacts", label: "Contatos" },
  { key: "costPerResult", label: "Custo por resultado" },
];

export function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function accountNameFromFileName(fileName: string): string | undefined {
  const baseName = fileName.replace(/\.[^.]+$/, "");
  const marker = baseName.match(/[-_](?:campaigns?|campanhas?|ads|an[uú]ncios?|advertising|relat[oó]rios?|reports?|exporta[cç][aã]o|exports?)(?:[-_]|$)/i);
  const accountName = (marker?.index !== undefined ? baseName.slice(0, marker.index) : baseName)
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return accountName || undefined;
}

function findColumn(headers: string[], aliases: string[], field: MetricField): number {
  const normalizedHeaders = headers.map(normalizeHeader);
  const normalizedAliases = aliases.map(normalizeHeader);
  for (const alias of normalizedAliases) {
    const exact = normalizedHeaders.findIndex((header) => header === alias);
    if (exact >= 0) return exact;
  }
  for (const alias of normalizedAliases) {
    const match = normalizedHeaders.findIndex((header) => {
      if (!header.includes(alias)) return false;
      if (field === "results" && (header.includes("indicator") || header.includes("indicador"))) return false;
      if ((field === "results" || field === "forms") && (header.includes("cost per") || header.includes("custo por"))) return false;
      if ((field === "results" || field === "purchases") && ["value", "valor", "revenue", "receita", "amount"].some((term) => header.includes(term))) return false;
      if (field === "leads" && /cost per|custo por|form|leadgen|generation|geracao/.test(header)) return false;
      if (field === "completeRegistrations" && /cost|custo|value|valor|mobile|offline/.test(header)) return false;
      if ((field === "engagements" || field === "videoViews75") && (header.includes("cost per") || header.includes("custo por"))) return false;
      if (field === "date" && (header.includes("end") || header.includes("ending") || header.includes("termino") || header.includes("fim"))) return false;
      if (field === "clicks" && header.includes("ctr")) return false;
      return true;
    });
    if (match >= 0) return match;
  }
  return -1;
}

function buildColumnMap(headers: string[]): Partial<Record<MetricField, number>> {
  const map: Partial<Record<MetricField, number>> = {};
  (Object.keys(HEADER_ALIASES) as MetricField[]).forEach((field) => {
    const index = findColumn(headers, HEADER_ALIASES[field], field);
    if (index >= 0) map[field] = index;
  });
  return map;
}

type DecimalSeparatorHint = "," | ".";

function isDecimalMetric(field?: MetricField): boolean {
  return field === "spend" || field === "ctr" || field === "frequency" || field === "cpm" || field === "cpc" || field === "costPerResult" || field === "revenue" || field === "costPerEngagement" || field === "costPerVideoView75";
}

function parseLocalizedNumber(input: unknown, field?: MetricField, decimalSeparatorHint?: DecimalSeparatorHint): number | undefined {
  if (typeof input === "number") return Number.isFinite(input) ? input : undefined;
  if (input === null || input === undefined) return undefined;
  let value = String(input).trim();
  if (!value || value === "—" || value === "-" || value.toLowerCase() === "n/a") return undefined;
  const isNegative = /^\(.*\)$/.test(value);
  value = value.replace(/[R$€£\s%]/gi, "").replace(/[()]/g, "").replace(/[^0-9.,+\-]/g, "");
  if (!value || value === "-" || value === "+") return undefined;
  const lastComma = value.lastIndexOf(",");
  const lastDot = value.lastIndexOf(".");
  if (lastComma >= 0 && lastDot >= 0) {
    value = lastComma > lastDot
      ? value.replace(/\./g, "").replace(",", ".")
      : value.replace(/,/g, "");
  } else if (lastComma >= 0) {
    const decimalDigits = value.length - lastComma - 1;
    const commaIsDecimal = decimalSeparatorHint === "," || (decimalSeparatorHint === undefined && isDecimalMetric(field)) || decimalDigits <= 2;
    value = commaIsDecimal && decimalDigits > 0
      ? value.replace(/\./g, "").replace(",", ".")
      : value.replace(/,/g, "");
  } else if (lastDot >= 0) {
    const decimalDigits = value.length - lastDot - 1;
    const dotIsDecimal = decimalSeparatorHint === "." || (decimalSeparatorHint === undefined && isDecimalMetric(field)) || decimalDigits <= 2;
    if (!dotIsDecimal && decimalDigits === 3 && value.indexOf(".") === lastDot) value = value.replace(".", "");
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return undefined;
  return isNegative ? -Math.abs(parsed) : parsed;
}

function parseRate(input: unknown, decimalSeparatorHint?: DecimalSeparatorHint): number | undefined {
  const value = parseLocalizedNumber(input, "ctr", decimalSeparatorHint);
  if (value === undefined) return undefined;
  const hasPercentSign = String(input ?? "").includes("%");
  return !hasPercentSign && Math.abs(value) <= 1 ? value * 100 : value;
}

function parseDate(input: unknown): Date | undefined {
  if (input instanceof Date && Number.isFinite(input.getTime())) return input;
  const value = String(input ?? "").trim();
  if (!value) return undefined;
  const brDate = value.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
  if (brDate) {
    let day = Number(brDate[1]);
    let month = Number(brDate[2]);
    if (day <= 12 && month > 12) [day, month] = [month, day];
    const date = new Date(Number(brDate[3]), month - 1, day, 12);
    return Number.isFinite(date.getTime()) && date.getDate() === day && date.getMonth() === month - 1 ? date : undefined;
  }
  const isoDate = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoDate) {
    const date = new Date(Number(isoDate[1]), Number(isoDate[2]) - 1, Number(isoDate[3]), 12);
    return Number.isFinite(date.getTime()) ? date : undefined;
  }
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : undefined;
}

function detectDelimiter(line: string): string {
  const candidates = [";", ",", "\t"];
  let bestDelimiter = ",";
  let bestCount = -1;
  for (const delimiter of candidates) {
    let count = 0;
    let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      if (line[i] === '"') {
        if (quoted && line[i + 1] === '"') i += 1;
        else quoted = !quoted;
      } else if (!quoted && line[i] === delimiter) count += 1;
    }
    if (count > bestCount) {
      bestCount = count;
      bestDelimiter = delimiter;
    }
  }
  return bestDelimiter;
}

function parseCsv(text: string): string[][] {
  const normalized = text.replace(/^\uFEFF/, "");
  const firstLine = normalized.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = detectDelimiter(firstLine);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < normalized.length; i += 1) {
    const char = normalized[i];
    if (char === '"') {
      if (quoted && normalized[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted && char === delimiter) {
      row.push(cell);
      cell = "";
    } else if (!quoted && (char === "\n" || char === "\r")) {
      if (char === "\r" && normalized[i + 1] === "\n") i += 1;
      row.push(cell);
      if (row.some((item) => item.trim())) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  if (cell.length || row.length) {
    row.push(cell);
    if (row.some((item) => item.trim())) rows.push(row);
  }
  return rows;
}

function chooseHeaderRow(matrix: unknown[][]): { index: number; headers: string[]; map: Partial<Record<MetricField, number>> } {
  let best = { index: 0, headers: (matrix[0] ?? []).map((cell) => String(cell ?? "").trim()), map: {} as Partial<Record<MetricField, number>>, score: -1 };
  for (let index = 0; index < Math.min(matrix.length, 10); index += 1) {
    const headers = (matrix[index] ?? []).map((cell) => String(cell ?? "").trim());
    const map = buildColumnMap(headers);
    const score = Object.keys(map).length;
    if (score > best.score) best = { index, headers, map, score };
  }
  return { index: best.index, headers: best.headers, map: best.map };
}

function valueAt(row: unknown[], map: Partial<Record<MetricField, number>>, field: MetricField): unknown {
  const index = map[field];
  return index === undefined ? undefined : row[index];
}

function readNumber(row: unknown[], map: Partial<Record<MetricField, number>>, field: MetricField, decimalSeparatorHint?: DecimalSeparatorHint): number | undefined {
  const raw = valueAt(row, map, field);
  return field === "ctr" ? parseRate(raw, decimalSeparatorHint) : parseLocalizedNumber(raw, field, decimalSeparatorHint);
}

type ResultMetricKind = "forms" | "leads" | "conversations" | "contacts" | "purchases" | "engagements" | "videoViews75";

const normalizedRegistrationAliases = COMPLETE_REGISTRATION_ALIASES.map(normalizeHeader);

function isCompleteRegistrationIndicator(value: unknown): boolean {
  const indicator = normalizeHeader(value);
  if (/\b(mobile|offline)\b/.test(indicator)) return false;
  return normalizedRegistrationAliases.some((alias) => indicator.includes(alias));
}

function classifyResultIndicator(value: unknown): ResultMetricKind | undefined {
  const normalized = normalizeHeader(value);
  if (normalized.includes("75") && (normalized.includes("video") || normalized.includes("view") || normalized.includes("visualizacao"))) return "videoViews75";
  if (normalized.includes("leadgen") || normalized.includes("lead generation") || normalized.includes("geracao de leads")) return "forms";
  if (normalized.includes("pixel lead") || normalized.includes("website lead") || normalized.includes("site lead")) return "leads";
  if (normalized.includes("conversation") || normalized.includes("conversa") || normalized.includes("messaging")) return "conversations";
  if (normalized.includes("contact") || normalized.includes("contato")) return "contacts";
  if (normalized.includes("purchase") || normalized.includes("compra")) return "purchases";
  if (normalized.includes("engagement") || normalized.includes("engajamento")) return "engagements";
  return undefined;
}

function classifyCampaignName(value: unknown): ResultMetricKind | undefined {
  const tokens = normalizeHeader(value).split(" ").filter(Boolean);
  if (tokens.some((token) => ["form", "forms", "formulario", "formularios"].includes(token))) return "forms";
  if (tokens.includes("site") && tokens.some((token) => ["lead", "leads"].includes(token))) return "leads";
  if (tokens.some((token) => ["whatsapp", "conversa", "conversas"].includes(token))) return "conversations";
  if (tokens.some((token) => ["contato", "contatos"].includes(token))) return "contacts";
  return undefined;
}

function decodeCsvText(buffer: ArrayBuffer, bytes: Uint8Array): string {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(buffer);
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(buffer);

  const sampleLength = Math.min(bytes.length, 512);
  let evenNulls = 0;
  let oddNulls = 0;
  for (let index = 0; index < sampleLength; index += 1) {
    if (bytes[index] === 0) {
      if (index % 2 === 0) evenNulls += 1;
      else oddNulls += 1;
    }
  }
  if (sampleLength >= 8 && Math.max(evenNulls, oddNulls) / sampleLength > 0.3) {
    return new TextDecoder(evenNulls > oddNulls ? "utf-16be" : "utf-16le").decode(buffer);
  }

  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("windows-1252").decode(buffer);
  }
}

export async function parseAdsFile(file: File): Promise<ParsedAdsFile> {
  const extension = file.name.split(".").pop()?.toLowerCase();
  let matrix: unknown[][];
  let decimalSeparatorHint: DecimalSeparatorHint | undefined;
  if (extension === "csv" || extension === "tsv" || extension === "txt") {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const text = decodeCsvText(buffer, bytes);
    const firstLine = text.replace(/^\uFEFF/, "").split(/\r?\n/, 1)[0] ?? "";
    const delimiter = detectDelimiter(firstLine);
    decimalSeparatorHint = delimiter === ";" ? "," : delimiter === "," ? "." : undefined;
    matrix = parseCsv(text);
  } else if (extension === "xlsx" || extension === "xls") {
    const XLSX = await import("xlsx");
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!firstSheet) throw new Error("Não encontrei uma aba com dados neste arquivo.");
    matrix = XLSX.utils.sheet_to_json(firstSheet, { header: 1, defval: "", raw: true }) as unknown[][];
  } else {
    throw new Error("Formato não reconhecido. Envie um arquivo CSV, XLSX ou XLS.");
  }
  if (!matrix.length) throw new Error("O arquivo está vazio ou não contém linhas de dados.");

  const { index: headerIndex, headers, map } = chooseHeaderRow(matrix);
  const metricColumns = Object.keys(map).filter((key) => key !== "campaign" && key !== "accountName" && key !== "date" && key !== "resultIndicator");
  if (!metricColumns.length) {
    throw new Error("Não reconheci colunas de métricas. Use o CSV/XLSX exportado pelo Gerenciador de Anúncios da Meta.");
  }

  const rows: AdRow[] = [];
  const resultFieldsDerivedFromIndicator = new Set<ResultMetricKind>();
  const resultFieldsDerivedFromCampaignName = new Set<ResultMetricKind>();
  const accountNameIndex = map.accountName;
  const accountName = accountNameIndex === undefined
    ? accountNameFromFileName(file.name)
    : matrix.slice(headerIndex + 1).map((row) => String(row[accountNameIndex] ?? "").trim()).find(Boolean) ?? accountNameFromFileName(file.name);
  for (const [rowIndex, cells] of matrix.slice(headerIndex + 1).entries()) {
    if (!cells.some((cell) => String(cell ?? "").trim())) continue;
    const campaign = String(valueAt(cells, map, "campaign") ?? "").trim() || "Campanha sem nome";
    const date = parseDate(valueAt(cells, map, "date"));
    const readMetric = (field: MetricField) => readNumber(cells, map, field, decimalSeparatorHint);
    const spend = readMetric("spend");
    const impressions = readMetric("impressions");
    const reach = readMetric("reach");
    const clicks = readMetric("clicks");
    const ctr = readMetric("ctr");
    const frequency = readMetric("frequency");
    const cpm = readMetric("cpm");
    const cpc = readMetric("cpc");
    const results = readMetric("results");
    const costPerResult = readMetric("costPerResult");
    const costPerEngagement = readMetric("costPerEngagement");
    const costPerVideoView75 = readMetric("costPerVideoView75");
    const resultIndicator = valueAt(cells, map, "resultIndicator");
    const registrationIsResult = isCompleteRegistrationIndicator(resultIndicator);
    const indicatorMetric = registrationIsResult ? "leads" : classifyResultIndicator(resultIndicator);
    const resultMetric = indicatorMetric ?? classifyCampaignName(campaign);
    const derivedResultValue = (field: ResultMetricKind, explicitValue: number | undefined): number | undefined => {
      if (explicitValue !== undefined) return explicitValue;
      if (resultMetric !== field || results === undefined) return undefined;
      if (indicatorMetric === field) resultFieldsDerivedFromIndicator.add(field);
      else resultFieldsDerivedFromCampaignName.add(field);
      return results;
    };
    const forms = derivedResultValue("forms", readMetric("forms"));
    const registrations = readMetric("completeRegistrations")
      ?? (registrationIsResult ? derivedResultValue("leads", undefined) : undefined);
    const leads = registrations ?? derivedResultValue("leads", readMetric("leads"));
    const costPerLead = registrations !== undefined && !registrationIsResult ? undefined : costPerResult;
    const conversations = derivedResultValue("conversations", readMetric("conversations"));
    const contacts = derivedResultValue("contacts", readMetric("contacts"));
    const engagements = derivedResultValue("engagements", readMetric("engagements"));
    const videoViews75 = derivedResultValue("videoViews75", readMetric("videoViews75"));
    const purchases = derivedResultValue("purchases", readMetric("purchases"));
    const revenue = readMetric("revenue");
    if ([spend, impressions, reach, clicks, ctr, frequency, cpm, cpc, results, costPerResult, costPerEngagement, costPerVideoView75, forms, leads, conversations, contacts, engagements, videoViews75, purchases, revenue].every((value) => value === undefined)) continue;
    rows.push({
      id: rowIndex,
      campaign,
      resultKind: indicatorMetric === "engagements" || indicatorMetric === "videoViews75" ? undefined : indicatorMetric,
      date,
      spend,
      impressions,
      reach,
      clicks,
      ctr,
      frequency,
      cpm,
      cpc,
      results,
      costPerResult,
      forms,
      leads,
      costPerLead,
      conversations,
      contacts,
      engagements,
      videoViews75,
      purchases,
      revenue,
      costPerEngagement,
      costPerVideoView75,
    });
  }
  if (!rows.length) throw new Error("Encontrei os cabeçalhos, mas não há linhas com métricas numéricas para exibir.");

  const sources: Partial<Record<MetricField, string>> = {};
  (Object.keys(map) as MetricField[]).forEach((field) => {
    const columnIndex = map[field];
    if (columnIndex !== undefined && headers[columnIndex]) sources[field] = headers[columnIndex];
  });
  const derivedResultFields = ["forms", "leads", "conversations", "contacts", "purchases", "engagements", "videoViews75"] as const;
  const resultFieldsInferred = new Set<ResultMetricKind>();
  derivedResultFields.forEach((field) => {
    if (map[field] === undefined && rows.some((row) => row[field] !== undefined)) {
      resultFieldsInferred.add(field);
      const sourceParts = [
        resultFieldsDerivedFromIndicator.has(field) && map.resultIndicator !== undefined ? headers[map.resultIndicator] : undefined,
        resultFieldsDerivedFromCampaignName.has(field) ? "nome da campanha" : undefined,
      ].filter((part): part is string => Boolean(part));
      if (map.results !== undefined && sourceParts.length) {
        sources[field] = `${headers[map.results]} (${sourceParts.join(" / ")})`;
      }
    }
  });
  if (sources.completeRegistrations) {
    sources.leads = [sources.completeRegistrations, sources.leads].filter(Boolean).join(" / ");
  }
  const resultFields: MetricField[] = ["results", "forms", "purchases", "conversations", "contacts"];
  const hasAnyResult = resultFields.some((field) => map[field] !== undefined);
  const derived: Partial<Record<MetricField, boolean>> = {
    ctr: map.clicks !== undefined && map.impressions !== undefined,
    cpm: map.spend !== undefined && map.impressions !== undefined,
    costPerResult: map.spend !== undefined && hasAnyResult,
    forms: resultFieldsInferred.has("forms"),
    leads: map.completeRegistrations !== undefined || resultFieldsInferred.has("leads"),
    conversations: resultFieldsInferred.has("conversations"),
    contacts: resultFieldsInferred.has("contacts"),
    engagements: resultFieldsInferred.has("engagements"),
    videoViews75: resultFieldsInferred.has("videoViews75"),
    purchases: resultFieldsInferred.has("purchases"),
    frequency: rows.length === 1 && map.impressions !== undefined && map.reach !== undefined,
  };
  const missing = EXPECTED_FIELDS.filter(({ key }) => {
    if (key === "results") return !hasAnyResult;
    return map[key] === undefined && !derived[key];
  }).map(({ label }) => label);
  const dates = rows.map((row) => row.date).filter((date): date is Date => date !== undefined).sort((a, b) => a.getTime() - b.getTime());
  return {
    fileName: file.name,
    accountName,
    sourceFileNames: [file.name],
    sourceAccountNames: accountName ? [accountName] : [],
    headers,
    rows,
    sources,
    missing,
    dateRange: dates.length ? { start: dates[0], end: dates[dates.length - 1] } : undefined,
  };
}

export function combineParsedAdsFiles(files: ParsedAdsFile[]): ParsedAdsFile {
  if (!files.length) throw new Error("Selecione ao menos um arquivo CSV ou Excel.");
  if (files.length === 1) return files[0];

  const sourceFileNames = files.flatMap((file) => file.sourceFileNames);
  const sourceAccountNames = Array.from(new Set(files.flatMap((file) => file.sourceAccountNames)));
  const rows = files.flatMap((file) => file.rows).map((row, id) => ({ ...row, id }));
  const sources: Partial<Record<MetricField, string>> = {};
  (Object.keys(HEADER_ALIASES) as MetricField[]).forEach((field) => {
    const fieldSources = Array.from(new Set(files
      .map((file) => file.sources[field])
      .filter((source): source is string => Boolean(source))));
    if (fieldSources.length) sources[field] = fieldSources.join(" / ");
  });
  const dates = rows.map((row) => row.date).filter((date): date is Date => date !== undefined).sort((a, b) => a.getTime() - b.getTime());
  const accountName = sourceAccountNames.length > 1
    ? `Conta consolidada (${sourceAccountNames.length} contas)`
    : sourceAccountNames[0] ?? files[0].accountName;

  return {
    fileName: `${sourceFileNames.length} arquivos consolidados`,
    accountName,
    sourceFileNames,
    sourceAccountNames,
    headers: Array.from(new Set(files.flatMap((file) => file.headers))),
    rows,
    sources,
    missing: EXPECTED_FIELDS.filter(({ label }) => files.every((file) => file.missing.includes(label))).map(({ label }) => label),
    dateRange: dates.length ? { start: dates[0], end: dates[dates.length - 1] } : undefined,
  };
}

function sumField(rows: AdRow[], field: keyof AdRow): number | undefined {
  const values = rows.map((row) => row[field]).filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  return values.length ? values.reduce((total, value) => total + value, 0) : undefined;
}

function weightedAverage(rows: AdRow[], field: keyof AdRow, weightField: keyof AdRow): number | undefined {
  const pairs = rows.flatMap((row) => {
    const value = row[field];
    const weight = row[weightField];
    return typeof value === "number" && Number.isFinite(value)
      ? [{ value, weight: typeof weight === "number" && weight > 0 ? weight : 0 }]
      : [];
  });
  if (!pairs.length) return undefined;
  const totalWeight = pairs.reduce((sum, pair) => sum + pair.weight, 0);
  return totalWeight > 0
    ? pairs.reduce((sum, pair) => sum + pair.value * pair.weight, 0) / totalWeight
    : pairs.reduce((sum, pair) => sum + pair.value, 0) / pairs.length;
}

export function primaryResult(rows: AdRow[]): { value?: number; label: string } {
  const candidates: Array<{ field: "forms" | "conversations" | "contacts"; label: string }> = [
    { field: "forms", label: "Formulários" },
    { field: "conversations", label: "Conversas" },
    { field: "contacts", label: "Contatos" },
  ];
  const available = candidates
    .map((candidate) => ({
      ...candidate,
      value: sumField(rows, candidate.field),
    }))
    .filter((candidate): candidate is typeof candidate & { value: number } => candidate.value !== undefined);
  if (available.length === 1) return { value: available[0].value, label: available[0].label };
  if (available.length > 1) return { value: available.reduce((total, candidate) => total + candidate.value, 0), label: "Resultados" };
  return { label: "Resultados" };
}

function campaignNamedResultCost(rows: AdRow[], field: "forms" | "conversations" | "contacts"): number | undefined {
  const namedRows = rows.filter((row) => classifyCampaignName(row.campaign) === field);
  if (namedRows.length) {
    const eligibleRows = namedRows.filter((row) => row[field] !== undefined && row.spend !== undefined);
    const count = sumField(eligibleRows, field);
    const spend = sumField(eligibleRows, "spend");
    return count !== undefined && count > 0 && spend !== undefined ? spend / count : undefined;
  }

  const typedRows = rows.filter((row) => row[field] !== undefined && row[field]! > 0);
  const spreadsheetCost = weightedAverage(typedRows, "costPerResult", field);
  if (spreadsheetCost !== undefined) return spreadsheetCost;

  const rowsWithSpend = typedRows.filter((row) => row.spend !== undefined);
  const count = sumField(rowsWithSpend, field);
  const spend = sumField(rowsWithSpend, "spend");
  return count !== undefined && count > 0 && spend !== undefined ? spend / count : undefined;
}

export function aggregateMetrics(rows: AdRow[]): AggregateMetrics {
  const spend = sumField(rows, "spend");
  const impressions = sumField(rows, "impressions");
  const reach = rows.length === 1 ? sumField(rows, "reach") : undefined;
  const clicks = sumField(rows, "clicks");
  const result = primaryResult(rows);
  const results = result.value;
  const hasFrequencyForEveryRow = rows.length > 0 && rows.every((row) => row.frequency !== undefined);
  const frequency = hasFrequencyForEveryRow
    ? weightedAverage(rows, "frequency", "impressions")
    : rows.length === 1 && impressions !== undefined && reach !== undefined && reach > 0
    ? impressions / reach
    : undefined;
  const hasClicksAndImpressionsForEveryRow = rows.length > 0 && rows.every((row) => row.clicks !== undefined && row.impressions !== undefined);
  const calculatedCtr = hasClicksAndImpressionsForEveryRow && impressions !== undefined && impressions > 0
    ? (clicks! / impressions) * 100
    : undefined;
  const hasCtrForEveryRow = rows.length > 0 && rows.every((row) => row.ctr !== undefined);
  const ctr = !hasCtrForEveryRow && calculatedCtr !== undefined
    ? calculatedCtr
    : weightedAverage(rows, "ctr", "impressions") ?? calculatedCtr;
  const cpm = spend !== undefined && impressions !== undefined && impressions > 0
    ? (spend / impressions) * 1000
    : weightedAverage(rows, "cpm", "impressions");
  const cpc = spend !== undefined && clicks !== undefined && clicks > 0
    ? spend / clicks
    : weightedAverage(rows, "cpc", "clicks");
  const costPerResult = spend !== undefined && results !== undefined && results > 0
    ? spend / results
    : weightedAverage(rows, "costPerResult", "results");
  const purchases = sumField(rows, "purchases");
  const revenue = sumField(rows, "revenue");
  const costPerPurchase = spend !== undefined && purchases !== undefined && purchases > 0
    ? spend / purchases
    : undefined;
  const roas = spend !== undefined && spend > 0 && revenue !== undefined
    ? revenue / spend
    : undefined;
  const engagements = sumField(rows, "engagements");
  const videoViews75 = sumField(rows, "videoViews75");
  const forms = sumField(rows, "forms");
  const leads = sumField(rows, "leads");
  const leadRows = rows.filter((row) => row.leads !== undefined && row.leads > 0);
  const leadRowsHaveSpreadsheetCost = leadRows.length > 0 && leadRows.every((row) => row.costPerLead !== undefined);
  const spreadsheetCostPerLead = leadRowsHaveSpreadsheetCost ? weightedAverage(leadRows, "costPerLead", "leads") : undefined;
  const leadRowsHaveSpend = leadRows.length > 0 && leadRows.every((row) => row.spend !== undefined);
  const leadCountWithSpend = sumField(leadRows, "leads");
  const leadSpend = sumField(leadRows, "spend");
  const costPerLead = spreadsheetCostPerLead
    ?? (leadRowsHaveSpend && leadCountWithSpend !== undefined && leadCountWithSpend > 0 && leadSpend !== undefined
      ? leadSpend / leadCountWithSpend
      : undefined);
  const conversations = sumField(rows, "conversations");
  const contacts = sumField(rows, "contacts");
  const costPerForm = campaignNamedResultCost(rows, "forms");
  const costPerConversation = campaignNamedResultCost(rows, "conversations");
  const costPerContact = campaignNamedResultCost(rows, "contacts");
  const engagementRows = rows.filter((row) => row.engagements !== undefined && row.engagements > 0);
  const engagementSpend = sumField(engagementRows, "spend");
  const engagementCount = sumField(engagementRows, "engagements");
  const costPerEngagement = weightedAverage(rows, "costPerEngagement", "engagements")
    ?? (engagementSpend !== undefined && engagementCount !== undefined && engagementCount > 0 ? engagementSpend / engagementCount : undefined);
  const videoViewRows = rows.filter((row) => row.videoViews75 !== undefined && row.videoViews75 > 0);
  const videoViewSpend = sumField(videoViewRows, "spend");
  const videoViewCount = sumField(videoViewRows, "videoViews75");
  const costPerVideoView75 = weightedAverage(rows, "costPerVideoView75", "videoViews75")
    ?? (videoViewSpend !== undefined && videoViewCount !== undefined && videoViewCount > 0 ? videoViewSpend / videoViewCount : undefined);
  return {
    spend,
    impressions,
    reach,
    clicks,
    ctr,
    frequency,
    cpm,
    cpc,
    results,
    resultLabel: result.label,
    costPerResult,
    forms,
    leads,
    conversations,
    contacts,
    costPerForm,
    costPerLead,
    costPerConversation,
    costPerContact,
    engagements,
    videoViews75,
    purchases,
    revenue,
    costPerPurchase,
    roas,
    costPerEngagement,
    costPerVideoView75,
  };
}

export interface CampaignMetrics extends AggregateMetrics {
  campaign: string;
  rawRows: number;
}

export function aggregateCampaigns(rows: AdRow[]): CampaignMetrics[] {
  const grouped = new Map<string, AdRow[]>();
  rows.forEach((row) => {
    const campaignRows = grouped.get(row.campaign);
    if (campaignRows) campaignRows.push(row);
    else grouped.set(row.campaign, [row]);
  });
  return Array.from(grouped, ([campaign, campaignRows]) => ({
    campaign,
    rawRows: campaignRows.length,
    ...aggregateMetrics(campaignRows),
  }));
}

export function uniqueCampaigns(rows: AdRow[]): string[] {
  return Array.from(new Set(rows.map((row) => row.campaign))).sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export function filterRowsByPeriod(rows: AdRow[], period: "all" | "7d" | "30d"): AdRow[] {
  if (period === "all") return rows;
  const datedRows = rows.filter((row) => row.date);
  if (!datedRows.length) return rows;
  const latest = new Date(Math.max(...datedRows.map((row) => row.date!.getTime())));
  latest.setHours(0, 0, 0, 0);
  const days = period === "7d" ? 7 : 30;
  latest.setDate(latest.getDate() - (days - 1));
  return rows.filter((row) => row.date && row.date.getTime() >= latest.getTime());
}

export function splitWeeklyComparison(rows: AdRow[]): { current: AdRow[]; previous: AdRow[] } | undefined {
  const dates = rows.map((row) => row.date).filter((date): date is Date => date !== undefined);
  if (!dates.length) return undefined;
  const latest = new Date(Math.max(...dates.map((date) => date.getTime())));
  const earliestDay = new Date(Math.min(...dates.map((date) => date.getTime())));
  earliestDay.setHours(0, 0, 0, 0);
  const currentStart = new Date(latest);
  currentStart.setHours(0, 0, 0, 0);
  currentStart.setDate(currentStart.getDate() - 6);
  const previousStart = new Date(currentStart);
  previousStart.setDate(previousStart.getDate() - 7);
  if (earliestDay.getTime() > previousStart.getTime()) return undefined;

  const current = rows.filter((row) => row.date && row.date.getTime() >= currentStart.getTime());
  const previous = rows.filter((row) => row.date && row.date.getTime() >= previousStart.getTime() && row.date.getTime() < currentStart.getTime());
  return current.length && previous.length ? { current, previous } : undefined;
}

export function formatCurrency(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 2 }).format(value);
}

export function formatCount(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(value);
}

export function formatPercent(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) return "—";
  return `${new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 }).format(value)}%`;
}

export function formatRatio(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

export function formatShortDate(date: Date | undefined): string {
  return date ? new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).format(date) : "";
}

export function formatDateRange(range: ParsedAdsFile["dateRange"]): string {
  if (!range) return "Período do arquivo";
  return range.start.toDateString() === range.end.toDateString()
    ? formatShortDate(range.start)
    : `${formatShortDate(range.start)} — ${formatShortDate(range.end)}`;
}
