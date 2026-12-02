import {
  aggregateMetrics,
  formatCount,
  formatCurrency,
  formatPercent,
  formatRatio,
  type AdRow,
  type AggregateMetrics,
  type ParsedAdsFile,
} from "./adsData";

export const REPORT_VARIATION_COUNT = 8;

type OutcomeDefinition = {
  label: string;
  value: number | undefined;
  costLabel: string;
  cost: number | undefined;
};

const SPARSE_ANALYSIS_INTROS: Array<[string, string, string]> = [
  ["Na entrega, destacam-se", "No tráfego, destacam-se", "Nos resultados e custos, constam"],
  ["A leitura da entrega reúne", "A resposta do público inclui", "Os resultados e custos disponíveis são"],
  ["Como referência de veiculação, constam", "Os indicadores de tráfego incluem", "Entre os resultados e custos registrados estão"],
  ["Os dados de entrega mostram", "No acesso aos anúncios, aparecem", "Para cada resultado, a planilha registra"],
  ["A veiculação analisada registra", "A leitura do tráfego considera", "A leitura completa dos resultados inclui"],
  ["Na distribuição dos anúncios, há", "A interação observada inclui", "As métricas de resultado e seus custos incluem"],
  ["O arquivo apresenta na entrega", "O tráfego registrado contempla", "O arquivo registra os seguintes resultados e custos"],
  ["A entrega do período apresenta", "A resposta dos anúncios contempla", "No conjunto de resultados e custos, aparecem"],
];

export function nextReportVariation(previous: number, randomValue = Math.random()): number {
  const safeRandom = Number.isFinite(randomValue)
    ? Math.min(Math.max(randomValue, 0), 1 - Number.EPSILON)
    : 0;
  if (!Number.isInteger(previous) || previous < 0 || previous >= REPORT_VARIATION_COUNT) {
    return Math.floor(safeRandom * REPORT_VARIATION_COUNT);
  }
  return (previous + 1 + Math.floor(safeRandom * (REPORT_VARIATION_COUNT - 1))) % REPORT_VARIATION_COUNT;
}

function rowsDateRange(rows: AdRow[]): ParsedAdsFile["dateRange"] {
  const dates = rows.map((row) => row.date).filter((date): date is Date => date !== undefined).sort((a, b) => a.getTime() - b.getTime());
  return dates.length ? { start: dates[0], end: dates[dates.length - 1] } : undefined;
}

function formatReportDate(date: Date): string {
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }).format(date);
}

function reportCurrency(value: number): string {
  return formatCurrency(value).replace(/\u00a0/g, " ");
}

function joinFacts(facts: string[]): string {
  if (facts.length < 2) return facts[0] ?? "";
  return `${facts.slice(0, -1).join(", ")} e ${facts[facts.length - 1]}`;
}

function outcomeDefinitions(metrics: AggregateMetrics): OutcomeDefinition[] {
  return [
    { label: "Contatos", value: metrics.contacts, costLabel: "Custo por contato", cost: metrics.costPerContact },
    { label: "Formulários", value: metrics.forms, costLabel: "Custo por formulário", cost: metrics.costPerForm },
    { label: "Lead", value: metrics.leads, costLabel: "Custo por Lead", cost: metrics.costPerLead },
    { label: "Conversas iniciadas", value: metrics.conversations, costLabel: "Custo por conversa", cost: metrics.costPerConversation },
    { label: "Compras", value: metrics.purchases, costLabel: "Custo por compra", cost: metrics.costPerPurchase },
    { label: "Engajamentos com a publicação", value: metrics.engagements, costLabel: "Custo por engajamento", cost: metrics.costPerEngagement },
    { label: "Visualizações de 75% do vídeo", value: metrics.videoViews75, costLabel: "Custo por visualização de 75%", cost: metrics.costPerVideoView75 },
  ];
}

function resultTypeFacts(metrics: AggregateMetrics, includeCosts: boolean): string[] {
  const facts = outcomeDefinitions(metrics)
    .filter((outcome) => outcome.value !== undefined)
    .map((outcome) => {
      const base = `${outcome.label}: ${formatCount(outcome.value)}`;
      return includeCosts && outcome.value! > 0 && outcome.cost !== undefined
        ? `${base}; ${outcome.costLabel}: ${reportCurrency(outcome.cost)}`
        : base;
    });

  if (metrics.results !== undefined) {
    const base = `Total geral de resultados: ${formatCount(metrics.results)}`;
    facts.push(includeCosts && metrics.results > 0 && metrics.costPerResult !== undefined
      ? `${base}; custo geral por resultado: ${reportCurrency(metrics.costPerResult)}`
      : base);
  }
  return facts;
}

function additionalOutcomeFacts(metrics: AggregateMetrics): string[] {
  return [
    metrics.revenue === undefined ? undefined : `Valor de conversão: ${reportCurrency(metrics.revenue)}`,
    metrics.roas === undefined ? undefined : `ROAS: ${formatRatio(metrics.roas)}x`,
  ].filter((fact): fact is string => fact !== undefined);
}

function sparseAnalysis(metrics: AggregateMetrics, variation: number): string {
  const deliveryFacts = [
    metrics.spend === undefined ? undefined : `investimento de ${reportCurrency(metrics.spend)}`,
    metrics.impressions === undefined ? undefined : `${formatCount(metrics.impressions)} impressões`,
    metrics.reach === undefined ? undefined : `${formatCount(metrics.reach)} pessoas alcançadas`,
    metrics.frequency === undefined ? undefined : `frequência de ${formatRatio(metrics.frequency)}`,
    metrics.cpm === undefined ? undefined : `CPM de ${reportCurrency(metrics.cpm)}`,
  ].filter((fact): fact is string => fact !== undefined);
  const trafficFacts = [
    metrics.clicks === undefined ? undefined : `${formatCount(metrics.clicks)} cliques no link`,
    metrics.ctr === undefined ? undefined : `CTR de ${formatPercent(metrics.ctr)}`,
    metrics.cpc === undefined ? undefined : `CPC de ${reportCurrency(metrics.cpc)}`,
  ].filter((fact): fact is string => fact !== undefined);
  const resultFacts = [...resultTypeFacts(metrics, true), ...additionalOutcomeFacts(metrics)];

  const variationIndex = ((variation % REPORT_VARIATION_COUNT) + REPORT_VARIATION_COUNT) % REPORT_VARIATION_COUNT;
  const [deliveryIntro, trafficIntro, resultIntro] = SPARSE_ANALYSIS_INTROS[variationIndex];
  return [
    deliveryFacts.length
      ? `${deliveryIntro} ${joinFacts(deliveryFacts)}.`
      : "O arquivo não trouxe métricas identificáveis de investimento ou entrega.",
    trafficFacts.length
      ? `${trafficIntro} ${joinFacts(trafficFacts)}.`
      : "A planilha não trouxe métricas identificáveis de tráfego, como cliques, CTR ou CPC.",
    resultFacts.length
      ? `${resultIntro} ${joinFacts(resultFacts)}.`
      : "A planilha não trouxe resultados categorizados nem custos por tipo que possam ser informados.",
  ].join("\n");
}

export function generateReportText(rows: AdRow[], file: ParsedAdsFile, variation: number, periodLabel: string): string {
  const metrics = aggregateMetrics(rows);
  const activeRange = rowsDateRange(rows) ?? file.dateRange;
  const periodText = activeRange
    ? `${formatReportDate(activeRange.start)} a ${formatReportDate(activeRange.end)}`
    : periodLabel.toLocaleLowerCase("pt-BR");
  const analysis = sparseAnalysis(metrics, variation);
  const clientName = file.sourceFileNames.length > 1
    ? ""
    : (file.accountName ?? "Conta não identificada").toLocaleUpperCase("pt-BR");

  const summaryFacts = [
    metrics.spend === undefined ? undefined : `um investimento de ${reportCurrency(metrics.spend)}`,
    metrics.impressions === undefined ? undefined : `${formatCount(metrics.impressions)} impressões`,
    metrics.clicks === undefined ? undefined : `${formatCount(metrics.clicks)} cliques no link`,
  ].filter((fact): fact is string => fact !== undefined);
  const resultSummaryFacts = resultTypeFacts(metrics, false);
  const summaryLines: string[] = [];
  if (summaryFacts.length) summaryLines.push(`Durante esse período, as campanhas registraram ${joinFacts(summaryFacts)}.`);
  if (resultSummaryFacts.length) summaryLines.push(`Resultados informados: ${joinFacts(resultSummaryFacts)}.`);

  const keyMetrics: string[] = [];
  if (metrics.cpc !== undefined) keyMetrics.push(`CPC: ${reportCurrency(metrics.cpc)}`);
  if (metrics.cpm !== undefined) keyMetrics.push(`CPM: ${reportCurrency(metrics.cpm)}`);
  if (metrics.ctr !== undefined) keyMetrics.push(`CTR: ${formatPercent(metrics.ctr)}`);
  if (metrics.frequency !== undefined) keyMetrics.push(`Frequência: ${formatRatio(metrics.frequency)}`);
  if (metrics.reach !== undefined) keyMetrics.push(`Alcance: ${formatCount(metrics.reach)}`);
  keyMetrics.push(...resultTypeFacts(metrics, true), ...additionalOutcomeFacts(metrics));

  const reportParts = [
    clientName
      ? `📊 RELATÓRIO DA ${clientName} REFERENTE AO PERÍODO DE ${periodText}:`
      : `📊 RELATÓRIO REFERENTE AO PERÍODO DE ${periodText}:`,
    "",
    ...summaryLines,
  ];
  if (keyMetrics.length) reportParts.push("", "Principais métricas e custos", ...keyMetrics);
  reportParts.push("", "🔍 ANÁLISE:", analysis);
  return reportParts.join("\n");
}
