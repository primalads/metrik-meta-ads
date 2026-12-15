import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  BarChart3,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  CircleDollarSign,
  CircleHelp,
  CloudUpload,
  DatabaseZap,
  Eye,
  FileSpreadsheet,
  Heart,
  Info,
  MessageCircle,
  MousePointer2,
  RefreshCw,
  Rows3,
  ShoppingCart,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Video,
  X,
} from "lucide-react";
import {
  aggregateCampaigns,
  aggregateMetrics,
  combineParsedAdsFiles,
  filterRowsByPeriod,
  formatCount,
  formatCurrency,
  formatDateRange,
  formatPercent,
  formatRatio,
  parseAdsFile,
  splitWeeklyComparison,
  uniqueCampaigns,
  type AdRow,
  type AggregateMetrics,
  type ParsedAdsFile,
} from "@/lib/adsData";
import {
  API_PERIOD_OPTIONS,
  META_API_BASE,
  fetchMetaAccounts,
  fetchMetaInsights,
  insightsToParsedFile,
  isValidApiDateRange,
  periodLabel as apiPeriodLabel,
  type ApiDatePreset,
  type ApiDateRange,
  type ApiDateSelection,
  type MetaAccount,
} from "@/lib/metaApi";
import OverviewReport from "./OverviewReport";
import FullMetaReport from "./FullMetaReport";
import "@/metaApi.css";

const STORAGE_ACCOUNT = "metrik.account";
const STORAGE_CUSTOM_RANGE = "metrik.customRange";
const QUICK_PERIOD_OPTIONS = API_PERIOD_OPTIONS.filter(({ value }) => value === "today" || value === "yesterday" || value === "last_7d");

function readStored(key: string): string | null {
  try { return window.localStorage.getItem(key); } catch { return null; }
}

function writeStored(key: string, value: string) {
  try { window.localStorage.setItem(key, value); } catch { /* armazenamento indisponível */ }
}

function formatApiRange({ since, until }: ApiDateRange): string {
  const format = (value: string) => value.split("-").reverse().join("/");
  return since === until ? format(since) : `${format(since)} a ${format(until)}`;
}

const PERIOD_OPTIONS = [
  { value: "all", label: "Período completo" },
  { value: "7d", label: "Últimos 7 dias" },
  { value: "30d", label: "Últimos 30 dias" },
] as const;

type PeriodFilter = (typeof PERIOD_OPTIONS)[number]["value"];
type DashboardPage = "overview" | "detail" | "sales" | "distribution";

function rowsDateRange(rows: AdRow[]): ParsedAdsFile["dateRange"] {
  const dates = rows.map((row) => row.date).filter((date): date is Date => date !== undefined).sort((a, b) => a.getTime() - b.getTime());
  return dates.length ? { start: dates[0], end: dates[dates.length - 1] } : undefined;
}

function MetricCard({
  label,
  value,
  helper,
  helperClassName,
  icon,
  emphasis = false,
}: {
  label: string;
  value: string;
  helper?: React.ReactNode;
  helperClassName?: string;
  icon?: React.ReactNode;
  emphasis?: boolean;
}) {
  const valueIsLong = value.replace(/\s/g, "").length > 12;
  return (
    <article className={`metric-card${emphasis ? " metric-card--emphasis" : ""}`}>
      <div className="metric-card__top">
        <span>{label}</span>
        {icon && <span className="metric-card__icon">{icon}</span>}
      </div>
      <strong className={`metric-card__value${valueIsLong ? " metric-card__value--compact" : ""}`}>{value}</strong>
      {helper && <span className={`metric-card__helper${helperClassName ? ` ${helperClassName}` : ""}`}>{helper}</span>}
    </article>
  );
}

function SemiGauge({ value }: { value?: number }) {
  const progress = value === undefined ? 0 : Math.min(Math.max(value, 0), 8) / 8;
  return (
    <article className="panel ctr-panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">INTERESSE DO PÚBLICO</span>
          <h2>Taxa de cliques</h2>
        </div>
        <span className="heading-icon"><MousePointer2 size={17} /></span>
      </div>
      <div className="gauge-wrap" aria-label={`CTR ${formatPercent(value)}`}>
        <div className="gauge-arc" style={{ "--gauge-value": `${progress * 50}%` } as React.CSSProperties}>
          <div className="gauge-inner" />
        </div>
        <div className="gauge-copy">
          <span>CTR</span>
          <strong>{formatPercent(value)}</strong>
          <small>Cliques ÷ impressões</small>
        </div>
        <div className="gauge-labels"><span>0%</span><span>8%+</span></div>
      </div>
      <p className="panel-footnote">O indicador considera o CTR do arquivo ou calcula cliques ÷ impressões quando necessário.</p>
    </article>
  );
}

function MetaToolbar({
  title,
  data,
  hidePeriod = false,
  period,
  onPeriodChange,
  campaignFilter,
  onCampaignChange,
  campaigns,
}: {
  title: string;
  data: ParsedAdsFile | null;
  hidePeriod?: boolean;
  period: PeriodFilter;
  onPeriodChange: (value: PeriodFilter) => void;
  campaignFilter: string;
  onCampaignChange: (value: string) => void;
  campaigns: string[];
}) {
  const periodText = PERIOD_OPTIONS.find((option) => option.value === period)?.label ?? "Período completo";
  const campaignText = campaignFilter === "all" ? "Todas as campanhas" : campaignFilter;
  return (
    <header className="topbar">
      <div className="brand-block">
        <span className="brand-mark"><img src={import.meta.env.BASE_URL + "meta-mark.png"} alt="" /></span>
        <div><span className="brand-kicker">PAINEL DE PERFORMANCE</span><h1>Meta Ads <span>·</span> {title}</h1></div>
      </div>
      <div className="topbar-controls">
        {!hidePeriod && <label className="filter-control" title="Filtrar o período localmente">
          <CalendarDays size={16} />
          <select value={period} onChange={(event) => onPeriodChange(event.target.value as PeriodFilter)} aria-label="Filtrar período" disabled={!data?.dateRange}>
            {PERIOD_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          <span className="filter-capture-label" aria-hidden="true">{periodText}</span>
          <ChevronDown className="select-chevron" size={14} />
        </label>}
        <label className="filter-control campaign-filter" title="Filtrar campanha localmente">
          <Target size={16} />
          <select value={campaignFilter} onChange={(event) => onCampaignChange(event.target.value)} aria-label="Filtrar campanha" disabled={!data}>
            <option value="all">Todas as campanhas</option>
            {campaigns.map((campaign) => <option key={campaign} value={campaign}>{campaign}</option>)}
          </select>
          <span className="filter-capture-label" aria-hidden="true">{campaignText}</span>
          <ChevronDown className="select-chevron" size={14} />
        </label>
      </div>
    </header>
  );
}

function DistributionDelta({
  current,
  previous,
  kind,
  higherIsBetter,
  comparisonAvailable,
  unavailableMessage,
}: {
  current?: number;
  previous?: number;
  kind: "count" | "currency" | "percent";
  higherIsBetter?: boolean;
  comparisonAvailable: boolean;
  unavailableMessage: string;
}) {
  if (!comparisonAvailable) return <span className="distribution-delta distribution-delta--neutral">{unavailableMessage}</span>;
  if (current === undefined || previous === undefined) return <span className="distribution-delta distribution-delta--neutral">Sem dados deste indicador nos dois períodos.</span>;
  const difference = current - previous;
  const asPercent = kind === "percent" && previous > 0;
  const magnitude = asPercent ? Math.abs((difference / previous) * 100) : Math.abs(difference);
  const deltaText = asPercent ? formatPercent(magnitude) : kind === "currency" ? formatCurrency(magnitude) : formatCount(magnitude);
  const sign = difference > 0 ? "+" : difference < 0 ? "−" : "";
  const arrow = difference > 0 ? "↑" : difference < 0 ? "↓" : "→";
  const tone = higherIsBetter === undefined || difference === 0
    ? "neutral"
    : (difference > 0) === higherIsBetter ? "positive" : "negative";
  return <span className={`distribution-delta distribution-delta--${tone}`}>{arrow} {sign}{deltaText} de 7 dias anteriores</span>;
}

type DistributionPageProps = {
  data: ParsedAdsFile | null;
  period: PeriodFilter;
  onPeriodChange: (value: PeriodFilter) => void;
  campaignFilter: string;
  onCampaignChange: (value: string) => void;
  campaigns: string[];
  clientDisplayName: string;
  clientPeriodText: string;
  metrics: AggregateMetrics;
  previousMetrics?: AggregateMetrics;
};

function DistributionPage({
  data,
  period,
  onPeriodChange,
  campaignFilter,
  onCampaignChange,
  campaigns,
  clientDisplayName,
  clientPeriodText,
  metrics,
  previousMetrics,
}: DistributionPageProps) {
  const comparisonAvailable = period === "7d" && previousMetrics !== undefined;
  const unavailableMessage = period === "7d"
    ? "Sem dados suficientes dos 7 dias anteriores."
    : "Selecione Últimos 7 dias para comparar.";
  const comparisonNote = period !== "7d"
    ? "Selecione “Últimos 7 dias” para comparar com os 7 dias anteriores."
    : previousMetrics
    ? "Variação em relação aos 7 dias anteriores."
    : "Sem variação: o arquivo precisa conter datas e dados dos dois períodos semanais.";
  const delta = (current: number | undefined, previous: number | undefined, kind: "count" | "currency" | "percent", higherIsBetter?: boolean) => (
    <DistributionDelta
      current={current}
      previous={previous}
      kind={kind}
      higherIsBetter={higherIsBetter}
      comparisonAvailable={comparisonAvailable}
      unavailableMessage={unavailableMessage}
    />
  );

  return (
    <section className="distribution-page" aria-label="Distribuição">
      <MetaToolbar title="Distribuição" data={data} period={period} onPeriodChange={onPeriodChange} campaignFilter={campaignFilter} onCampaignChange={onCampaignChange} campaigns={campaigns} />
      <section className="client-strip" aria-label="Cliente">
        <span className="client-icon"><Building2 size={18} /></span>
        <div className="client-identity"><span>Cliente:</span><strong>{clientDisplayName}</strong></div>
        <span className="client-period">{clientPeriodText}</span>
      </section>
      <div className="detail-page__intro distribution-intro">
        <div><span className="eyebrow">DISTRIBUIÇÃO</span><h2>Entrega e engajamento</h2><p>Investimento, exposição do anúncio e custo das interações no período.</p></div>
        <span className="period-note"><span className="status-dot" />{data ? PERIOD_OPTIONS.find((option) => option.value === period)?.label : "Aguardando dados"}</span>
      </div>
      <div className="distribution-layout">
        <section className="panel distribution-panel" aria-label="Distribuição com custos correspondentes">
          <div className="detail-panel-heading distribution-panel__heading"><div><h3>Indicadores alinhados</h3><span>Volume de entrega e custo correspondente em cada linha</span></div><Activity size={17} /></div>
          <div className="distribution-pair-labels" aria-hidden="true"><span>Distribuição</span><span>Custo correspondente</span></div>
          <div className="distribution-paired-grid">
            <MetricCard label="Valor Investido" value={formatCurrency(metrics.spend)} helper={delta(metrics.spend, previousMetrics?.spend, "currency")} icon={<CircleDollarSign size={16} />} emphasis />
            <div className="distribution-pair-spacer" aria-hidden="true" />
            <MetricCard label="Impressões" value={formatCount(metrics.impressions)} helper={delta(metrics.impressions, previousMetrics?.impressions, "percent", true)} icon={<Eye size={16} />} />
            <MetricCard label="CPM" value={formatCurrency(metrics.cpm)} helper={delta(metrics.cpm, previousMetrics?.cpm, "currency", false)} icon={<BarChart3 size={16} />} />
            <MetricCard label="Engajamento com a publicação" value={formatCount(metrics.engagements)} helper={delta(metrics.engagements, previousMetrics?.engagements, "count", true)} icon={<Heart size={16} />} />
            <MetricCard label="Custo por Engajamento" value={formatCurrency(metrics.costPerEngagement)} helper={delta(metrics.costPerEngagement, previousMetrics?.costPerEngagement, "currency", false)} icon={<Heart size={16} />} />
            <MetricCard label="Visualizou 75% do vídeo" value={formatCount(metrics.videoViews75)} helper={delta(metrics.videoViews75, previousMetrics?.videoViews75, "count", true)} icon={<Video size={16} />} />
            <MetricCard label="Custo por visualização de 75% do vídeo" value={formatCurrency(metrics.costPerVideoView75)} helper={delta(metrics.costPerVideoView75, previousMetrics?.costPerVideoView75, "currency", false)} icon={<Video size={16} />} />
          </div>
          <p className="distribution-comparison-note">{comparisonNote}</p>
        </section>
      </div>
    </section>
  );
}

function CampaignTable({ rows, totals }: { rows: ReturnType<typeof aggregateCampaigns>; totals: AggregateMetrics }) {
  const sorted = [...rows].sort((a, b) => (b.results ?? b.spend ?? 0) - (a.results ?? a.spend ?? 0));
  if (!sorted.length) return <div className="empty-table">Carregue um ou mais arquivos para ver as campanhas.</div>;
  const totalResults = totals.results ?? totals.forms ?? totals.purchases ?? totals.conversations ?? totals.contacts;
  return (
    <div className="table-scroll">
      <table>
        <thead><tr><th>Campanha</th><th>Investimento</th><th>Resultados</th><th>Custo / resultado</th></tr></thead>
        <tbody>{sorted.map((campaign) => (
          <tr key={campaign.campaign}>
            <td><span className="campaign-dot" />{campaign.campaign}</td>
            <td>{formatCurrency(campaign.spend)}</td>
            <td>{formatCount(campaign.results ?? campaign.forms ?? campaign.purchases ?? campaign.conversations ?? campaign.contacts)}</td>
            <td>{formatCurrency(campaign.costPerResult)}</td>
          </tr>
        ))}</tbody>
        <tfoot><tr className="campaign-total-row">
          <th scope="row">Total</th>
          <td>{formatCurrency(totals.spend)}</td>
          <td>{formatCount(totalResults)}</td>
          <td>{formatCurrency(totals.costPerResult)}</td>
        </tr></tfoot>
      </table>
    </div>
  );
}

function SpendBars({ rows }: { rows: ReturnType<typeof aggregateCampaigns> }) {
  const ordered = [...rows].filter((row) => row.spend !== undefined).sort((a, b) => (b.spend ?? 0) - (a.spend ?? 0)).slice(0, 5);
  const max = Math.max(1, ...ordered.map((row) => row.spend ?? 0));
  if (!ordered.length) return <div className="chart-empty">O arquivo não contém valores de investimento por campanha.</div>;
  return (
    <div className="spend-bars">
      {ordered.map((row, index) => (
        <div className="spend-bar-row" key={row.campaign}>
          <div className="spend-bar-label"><span title={row.campaign}>{row.campaign}</span><strong>{formatCurrency(row.spend)}</strong></div>
          <div className="spend-bar-track"><i style={{ width: `${Math.max(3, ((row.spend ?? 0) / max) * 100)}%`, opacity: 1 - index * 0.08 }} /></div>
        </div>
      ))}
    </div>
  );
}

export default function Home() {
  const fileInput = useRef<HTMLInputElement>(null);
  const customDateDialog = useRef<HTMLDialogElement>(null);
  const [data, setData] = useState<ParsedAdsFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [campaignFilter, setCampaignFilter] = useState("all");
  const [period, setPeriod] = useState<PeriodFilter>("all");
  const [activePage, setActivePage] = useState<DashboardPage>("overview");
  const periodLabel = PERIOD_OPTIONS.find((option) => option.value === period)?.label ?? "Período completo";
  const [source, setSource] = useState<"api" | "file">("api");
  const [fullReportReady, setFullReportReady] = useState<boolean | null>(null);
  const [salesReportReady, setSalesReportReady] = useState<boolean | null>(null);
  const needsLegacyMeta = source === "api" && (
    activePage === "overview" ? fullReportReady === false :
    activePage === "sales" ? salesReportReady === false : true
  );
  const [accounts, setAccounts] = useState<MetaAccount[]>([]);
  const [accountId, setAccountId] = useState<string>(() => readStored(STORAGE_ACCOUNT) ?? "");
  const [apiDates, setApiDates] = useState<ApiDateSelection>("today");
  const [dateError, setDateError] = useState("");
  const [lastCustomRange, setLastCustomRange] = useState<ApiDateRange>(() => {
    const [since = "", until = ""] = (readStored(STORAGE_CUSTOM_RANGE) ?? "").split("/");
    return { since, until };
  });
  const [loadedQuery, setLoadedQuery] = useState<{ account: string; dates: ApiDateSelection } | null>(null);
  const [audienceData, setAudienceData] = useState<ReturnType<typeof insightsToParsedFile> | null>(null);
  const [audienceId, setAudienceId] = useState("");
  const [audienceLoading, setAudienceLoading] = useState(false);
  const [audienceError, setAudienceError] = useState("");
  const [apiLoading, setApiLoading] = useState(false);
  const [accountsLoading, setAccountsLoading] = useState(true);
  const [fetchedAt, setFetchedAt] = useState<Date | null>(null);
  const requestId = useRef(0);
  const legacyRequestKey = useRef("");
  const selectedAudience = useRef<{ id: string; label: string } | null>(null);

  const audienceOptions = useMemo(() => {
    const choices = new Map<string, string>();
    for (const row of audienceData?.rows ?? []) {
      if (!row.adSet || (campaignFilter !== "all" && row.campaign !== campaignFilter)) continue;
      const label = campaignFilter === "all" ? `${row.adSet.name} · ${row.campaign}` : row.adSet.name;
      choices.set(row.adSet.id, label);
    }
    if (selectedAudience.current?.id === audienceId && !choices.has(audienceId)) {
      choices.set(audienceId, selectedAudience.current.label);
    }
    return [...choices].sort(([, first], [, second]) => first.localeCompare(second, "pt-BR"));
  }, [audienceData, audienceId, campaignFilter]);
  const rowsForAudience = useMemo(() => audienceId
    ? (audienceData?.rows ?? []).filter((row) => row.adSet?.id === audienceId)
    : data?.rows ?? [], [audienceData, audienceId, data]);
  const filteredRows = useMemo(() => {
    const periodRows = filterRowsByPeriod(rowsForAudience, period);
    return campaignFilter === "all" ? periodRows : periodRows.filter((row) => row.campaign === campaignFilter);
  }, [rowsForAudience, period, campaignFilter]);
  const metrics: AggregateMetrics = useMemo(() => aggregateMetrics(filteredRows), [filteredRows]);
  const previousMetrics = useMemo<AggregateMetrics | undefined>(() => {
    if (!data || period !== "7d") return undefined;
    const comparison = splitWeeklyComparison(rowsForAudience);
    if (!comparison || !comparison.current.length || !comparison.previous.length) return undefined;
    const previousRows = campaignFilter === "all" ? comparison.previous : comparison.previous.filter((row) => row.campaign === campaignFilter);
    return aggregateMetrics(previousRows);
  }, [data, rowsForAudience, period, campaignFilter]);
  const campaignMetrics = useMemo(() => aggregateCampaigns(filteredRows), [filteredRows]);
  const campaigns = useMemo(() => data ? uniqueCampaigns(data.rows) : [], [data]);

  const loadInsights = useCallback(async (account: string, dates: ApiDateSelection, accountList: MetaAccount[]) => {
    if (!account) return;
    legacyRequestKey.current = JSON.stringify([account, dates]);
    const current = ++requestId.current;
    setApiLoading(true);
    setAudienceLoading(false);
    setAudienceError("");
    setError("");
    try {
      const response = await fetchMetaInsights(account, dates);
      if (current !== requestId.current) return;
      const parsed = insightsToParsedFile(response, accountList.find((item) => item.id === account));
      setData(parsed);
      setSource("api");
      setFetchedAt(new Date(response.fetchedAt));
      setCampaignFilter("all");
      setLoadedQuery({ account, dates });
      setAudienceData(null);
      setAudienceId(selectedAudience.current?.id ?? "");
      if (!parsed.rows.length) setError("A Meta não retornou dados de veiculação para essa conta no período escolhido.");
    } catch (cause) {
      if (current !== requestId.current) return;
      setError(cause instanceof Error ? cause.message : "Não consegui buscar os dados da Meta. Tente novamente.");
    } finally {
      if (current === requestId.current) setApiLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!needsLegacyMeta || accounts.length) return;
    let cancelled = false;
    setAccountsLoading(true);
    fetchMetaAccounts().then((list) => {
      if (cancelled) return;
      setAccounts(list);
      const stored = readStored(STORAGE_ACCOUNT);
      const initial = list.find((item) => item.id === stored)?.id ?? list.find((item) => item.status === 1)?.id ?? list[0]?.id ?? "";
      setAccountId(initial);
      if (!initial) setError("Nenhuma conta de anúncios liberada para o token.");
    }).catch((cause) => {
      if (!cancelled) setError(cause instanceof Error ? `API Meta indisponível: ${cause.message} Você ainda pode importar um CSV.` : "API Meta indisponível.");
    }).finally(() => {
      if (!cancelled) setAccountsLoading(false);
    });
    return () => { cancelled = true; };
  }, [needsLegacyMeta, accounts.length]);

  useEffect(() => {
    if (!needsLegacyMeta || !accountId || !accounts.length) return;
    const key = JSON.stringify([accountId, apiDates]);
    if (legacyRequestKey.current !== key) void loadInsights(accountId, apiDates, accounts);
  }, [needsLegacyMeta, accountId, apiDates, accounts, loadInsights]);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      controller.abort();
      setFullReportReady(false);
      setSalesReportReady(false);
    }, 8000);
    fetch(`${META_API_BASE}/api/meta-report-status`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((status) => {
        if (controller.signal.aborted) return;
        setFullReportReady(status?.ready === true && status?.views === true);
        setSalesReportReady(status?.ready === true && status?.sales === true);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setFullReportReady(false);
        setSalesReportReady(false);
      })
      .finally(() => window.clearTimeout(timeout));
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  function handleAccountChange(value: string) {
    resetApiSelection();
    setAccountId(value);
    writeStored(STORAGE_ACCOUNT, value);
  }

  function resetApiSelection() {
    selectedAudience.current = null;
    setAudienceId("");
    setApiDates("today");
    setPeriod("all");
  }

  function handlePresetChange(value: ApiDatePreset) {
    const compareWeek = activePage === "distribution" && value === "last_7d";
    setApiDates(compareWeek ? "last_14d" : value);
    setPeriod(compareWeek ? "7d" : "all");
  }

  function handleAudienceChange(id: string, label: string) {
    selectedAudience.current = id ? { id, label } : null;
    setAudienceId(id);
    if (id) {
      setApiDates("today");
      setPeriod("all");
    }
  }

  function openCustomDates() {
    const dialog = customDateDialog.current;
    if (!dialog || dialog.open) return;
    setDateError("");
    dialog.querySelector("form")?.reset();
    dialog.showModal();
  }

  function applyCustomDates(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accountId || apiLoading) return;
    const fields = new FormData(event.currentTarget);
    const range = { since: String(fields.get("since") ?? ""), until: String(fields.get("until") ?? "") };
    if (!isValidApiDateRange(range)) {
      setDateError("A data inicial deve ser igual ou anterior à data final.");
      return;
    }
    setLastCustomRange(range);
    setApiDates(range);
    setPeriod("all");
    writeStored(STORAGE_CUSTOM_RANGE, `${range.since}/${range.until}`);
    customDateDialog.current?.close();
  }

  function handleCampaignChange(value: string) {
    selectedAudience.current = null;
    setCampaignFilter(value);
    setAudienceId("");
  }

  const loadAudiences = useCallback(async () => {
    if (!loadedQuery) return;
    const current = requestId.current;
    setAudienceError("");
    setAudienceLoading(true);
    try {
      const response = await fetchMetaInsights(loadedQuery.account, loadedQuery.dates, "adset");
      if (current === requestId.current) setAudienceData(insightsToParsedFile(response));
    } catch (cause) {
      if (current === requestId.current) {
        setAudienceError(cause instanceof Error ? cause.message : "Não consegui carregar os públicos.");
      }
    } finally {
      if (current === requestId.current) setAudienceLoading(false);
    }
  }, [loadedQuery]);

  useEffect(() => {
    if (!needsLegacyMeta || apiLoading || !loadedQuery || !selectedAudience.current) return;
    if (JSON.stringify([loadedQuery.account, loadedQuery.dates]) === JSON.stringify([accountId, apiDates])) {
      void loadAudiences();
    }
  }, [needsLegacyMeta, loadedQuery, apiLoading, accountId, apiDates, loadAudiences]);

  async function handleFiles(files?: File[]) {
    if (!files?.length) return;
    setBusy(true);
    setError("");
    try {
      const parsedFiles = await Promise.all(files.map(async (file) => {
        try {
          return await parseAdsFile(file);
        } catch (cause) {
          const message = cause instanceof Error ? cause.message : "formato não reconhecido";
          throw new Error(`${file.name}: ${message}`);
        }
      }));
      const parsed = combineParsedAdsFiles(parsedFiles);
      requestId.current += 1;
      setApiLoading(false);
      setLoadedQuery(null);
      setAudienceData(null);
      setAudienceId("");
      setAudienceLoading(false);
      setAudienceError("");
      setData(parsed);
      selectedAudience.current = null;
      setSource("file");
      setFetchedAt(null);
      setCampaignFilter("all");
      setPeriod("all");
      setActivePage("overview");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não consegui processar um dos arquivos. Confira os formatos e tente novamente.");
    } finally {
      setBusy(false);
      setDragging(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function clearFile() {
    setData(null);
    setCampaignFilter("all");
    setPeriod("all");
    setError("");
    legacyRequestKey.current = "";
    resetApiSelection();
    setSource("api");
  }

  function handleDragOver(event: React.DragEvent<HTMLDivElement>) {
    if (event.dataTransfer.types.includes("Files")) {
      event.preventDefault();
      setDragging(true);
    }
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    const files = Array.from(event.dataTransfer.files);
    if (files.length) {
      event.preventDefault();
      setDragging(false);
      void handleFiles(files);
    }
  }

  const isApi = source === "api";
  const waitingText = isApi ? (apiLoading || accountsLoading ? "Carregando dados da Meta…" : "Aguardando dados da Meta") : "Aguardando arquivo da Meta";
  const clientName = data?.accountName ?? waitingText;
  const clientDisplayName = data && data.sourceFileNames.length > 1 ? "" : clientName;
  const appliedDates = loadedQuery?.dates;
  const appliedDateLabel = isApi && appliedDates && period === "all"
    ? (typeof appliedDates === "string" ? apiPeriodLabel(appliedDates) : formatApiRange(appliedDates))
    : undefined;
  const shownRange = period === "all" ? data?.dateRange : rowsDateRange(filteredRows);
  const clientPeriodText = appliedDateLabel && typeof appliedDates === "object"
    ? appliedDateLabel
    : data ? (shownRange ? formatDateRange(shownRange) : "Sem veiculação no período") : waitingText;
  const batchSummary = data && isApi
    ? `${data.rows.length} linhas diárias · ${uniqueCampaigns(data.rows).length} campanhas${fetchedAt ? ` · atualizado às ${fetchedAt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : ""}`
    : data
    ? `${data.sourceFileNames.length} ${data.sourceFileNames.length === 1 ? "arquivo" : "arquivos"} · ${data.sourceAccountNames.length} ${data.sourceAccountNames.length === 1 ? "conta" : "contas"} · ${data.rows.length} linhas · processado localmente`
    : "Nenhum arquivo importado";
  const batchTooltip = data
    ? `Arquivos:\n${data.sourceFileNames.join("\n")}\n\nContas:\n${data.sourceAccountNames.join("\n")}`
    : "Nenhum arquivo importado";
  const spendText = formatCurrency(metrics.spend);
  const spendIsLong = spendText.replace(/\s/g, "").length > 16;
  const isOverview = activePage === "overview";
  const reportPage = activePage === "sales" && salesReportReady === true ? "sales" : isOverview && fullReportReady === true ? "overview" : null;
  const useFullReport = isApi && reportPage !== null;
  const overviewRows = audienceData && isApi
    ? filterRowsByPeriod(audienceData.rows, period).filter((row) => (!audienceId || row.adSet?.id === audienceId) && (campaignFilter === "all" || row.campaign === campaignFilter))
    : filteredRows;
  const roasText = metrics.roas === undefined ? "—" : `${formatRatio(metrics.roas)}x`;
  const toolbarProps = {
    data,
    hidePeriod: isApi,
    period,
    onPeriodChange: setPeriod,
    campaignFilter,
    onCampaignChange: handleCampaignChange,
    campaigns,
  };

  function changePage(page: DashboardPage) {
    if (page === activePage) return;
    if (isApi) resetApiSelection();
    else if (page === "distribution") setPeriod("7d");
    setActivePage(page);
  }

  return (
    <div
      className={`app-shell app-shell--inline-controls${isOverview && !useFullReport ? " app-shell--report" : ""}${dragging ? " app-shell--dragging" : ""}`}
      onDragOver={handleDragOver}
      onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
      onDrop={handleDrop}
    >
      {dragging && <div className="drop-overlay"><CloudUpload size={27} />Solte um ou mais arquivos CSV ou Excel para consolidar</div>}

      <main className="workspace">
      <section className={`metrik-controls${useFullReport ? " metrik-controls--report" : ""}`} aria-label="Controles do relatório">
        <div className="sidebar-brand">
          <span className="sidebar-brand__mark"><img src={import.meta.env.BASE_URL + "meta-mark.png"} alt="" /></span>
          <div><strong>Meta Ads</strong><span>Relatório semanal</span></div>
        </div>
        <div className="api-panel" aria-busy={apiLoading}>
          <span className="sidebar-section-label">API META ADS</span>
          <label className="api-field">
            <span>Cliente · conta de anúncios</span>
            <select value={accountId} onChange={(event) => handleAccountChange(event.target.value)} disabled={accountsLoading || apiLoading || !accounts.length}>
              {!accounts.length && <option value="">{accountsLoading ? "Carregando contas…" : "Nenhuma conta disponível"}</option>}
              {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}{account.status !== 1 ? " (inativa)" : ""}</option>)}
            </select>
          </label>
          <label className="api-field">
            <span>Páginas</span>
            <select value={activePage} onChange={(event) => changePage(event.target.value as DashboardPage)}>
              <option value="overview">Visão geral</option>
              <option value="detail">Detalhamento</option>
              <option value="sales">Vendas</option>
              <option value="distribution">Distribuição</option>
            </select>
          </label>
          <fieldset className="api-dates">
            <legend>Período</legend>
            <div className="api-presets">
              {QUICK_PERIOD_OPTIONS.map(({ value, label }) => (
                <button key={value} type="button" aria-pressed={apiDates === value || (activePage === "distribution" && period === "7d" && apiDates === "last_14d" && value === "last_7d")} disabled={apiLoading || !accountId} onClick={() => handlePresetChange(value)}>{label}</button>
              ))}
              <button type="button" className="api-custom-trigger" aria-haspopup="dialog" aria-controls="api-custom-range" data-selected={typeof apiDates !== "string"} onClick={openCustomDates}>
                <CalendarDays size={13} aria-hidden="true" />
                <span>Personalizado <small>Escolher datas</small></span>
              </button>
            </div>
          </fieldset>
          {isApi && (
            <div className="api-field">
              {audienceData ? (
                <label className="api-field">
                  <span>Público · conjunto de anúncios</span>
                  <select value={audienceId} onChange={(event) => handleAudienceChange(event.target.value, event.target.selectedOptions[0]?.text ?? "")} disabled={apiLoading || audienceLoading || !audienceOptions.length}>
                    <option value="">{audienceOptions.length ? "Todos os públicos" : "Nenhum conjunto com entrega"}</option>
                    {audienceOptions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                  </select>
                </label>
              ) : (
                <button type="button" className="sidebar-secondary" disabled={!loadedQuery || apiLoading || audienceLoading} onClick={() => void loadAudiences()}>
                  <Users size={14} />{audienceLoading ? "Carregando públicos…" : "Carregar públicos"}
                </button>
              )}
              {audienceError && <p className="api-filter-error" role="alert">{audienceError}</p>}
            </div>
          )}
          <button type="button" className="sidebar-upload" aria-label="Atualizar dados" onClick={() => void loadInsights(accountId, apiDates, accounts)} disabled={apiLoading || !accountId}>
            {apiLoading ? <RefreshCw className="spin" size={17} /> : <DatabaseZap size={17} />}
            <span>{apiLoading ? "Buscando na Meta…" : "Atualizar dados"}</span>
          </button>
        </div>
        {isOverview && !useFullReport && <div className="report-local-filters">
          {!isApi && <label className="api-field"><span>Período do arquivo</span><select value={period} onChange={(event) => setPeriod(event.target.value as PeriodFilter)}>{PERIOD_OPTIONS.map(({value, label}) => <option key={value} value={value}>{label}</option>)}</select></label>}
          <label className="api-field"><span>Campanha</span><select value={campaignFilter} onChange={(event) => handleCampaignChange(event.target.value)} disabled={!data}><option value="all">Todas as campanhas</option>{campaigns.map((campaign) => <option key={campaign} value={campaign}>{campaign}</option>)}</select></label>
        </div>}
        <button type="button" className="sidebar-secondary" onClick={() => fileInput.current?.click()} disabled={busy}>
          {busy ? <RefreshCw className="spin" size={13} /> : <CloudUpload size={13} />}
          <span>{busy ? "Lendo arquivos…" : "Importar CSV/XLSX (opcional)"}</span>
        </button>
        <input ref={fileInput} className="visually-hidden" type="file" accept=".csv,.xlsx,.xls,.tsv" multiple onChange={(event) => void handleFiles(Array.from(event.target.files ?? []))} />
        <div className="sidebar-file" title={batchTooltip}>
          <span className="sidebar-section-label">{isApi ? "FONTE ATIVA" : data && data.sourceFileNames.length > 1 ? "LOTE ATIVO" : "ARQUIVO ATIVO"}</span>
          <strong>{data?.fileName ?? (isApi ? waitingText : "Nenhum arquivo carregado")}</strong>
          {data && <span>{batchSummary}</span>}
          {data && !isApi && data.sourceAccountNames.length > 1 && <span>Leads e resultados somados entre contas</span>}
          {data && !isApi && <button type="button" className="sidebar-clear" onClick={clearFile}><X size={13} /> Voltar para a API</button>}
        </div>
        <div className="sidebar-footnote"><Check size={13} /> {isApi ? "Token protegido no servidor" : "Arquivo lido neste navegador"}</div>
      </section>
        {!useFullReport && apiLoading && <div className="loading-banner" role="status"><RefreshCw className="spin" size={15} />Buscando dados atualizados na Meta…</div>}
        {!useFullReport && error && <div className="error-banner" role="alert"><Info size={16} />{error}<button type="button" onClick={() => setError("")} aria-label="Fechar mensagem"><X size={15} /></button></div>}
        {useFullReport && reportPage ? (
          <FullMetaReport key={reportPage} page={reportPage} onPage={changePage} onAccount={setAccountId} />
        ) : isOverview ? (
          <OverviewReport key={JSON.stringify([loadedQuery, data?.fileName, campaignFilter, audienceId])} rows={overviewRows} />
        ) : activePage === "distribution" ? (
          <DistributionPage
            data={data}
            period={period}
            onPeriodChange={setPeriod}
            campaignFilter={campaignFilter}
            onCampaignChange={handleCampaignChange}
            campaigns={campaigns}
            clientDisplayName={clientDisplayName}
            clientPeriodText={clientPeriodText}
            metrics={metrics}
            previousMetrics={previousMetrics}
          />
        ) : activePage !== "detail" ? (
          <div className="overview-content">
            <div className="dashboard-frame">
              <MetaToolbar title="Vendas" {...toolbarProps} />
              <section className="client-strip" aria-label="Cliente">
                <span className="client-icon"><Building2 size={18} /></span>
                <div className="client-identity"><span>Cliente:</span><strong>{clientDisplayName}</strong></div>
                <span className="client-period">{clientPeriodText}</span>
              </section>
              <section className="dashboard-grid" aria-label="Resumo de vendas Meta">
                <div className="top-metrics">
                  <MetricCard label="Impressões" value={formatCount(metrics.impressions)} helper="Exibições registradas" icon={<Activity size={16} />} />
                  <MetricCard label="Cliques" value={formatCount(metrics.clicks)} helper="Cliques no link" icon={<MousePointer2 size={16} />} />
                </div>
                <div className="left-stack">
                  <MetricCard label="Frequência" value={formatRatio(metrics.frequency)} helper="Exibições médias por pessoa" icon={<Users size={16} />} />
                  <MetricCard label="CPM" value={formatCurrency(metrics.cpm)} helper="Custo por mil impressões" icon={<BarChart3 size={16} />} />

                </div>
                <SemiGauge value={metrics.ctr} />
                <article className="panel spend-card">
                  <div className="panel-heading">
                    <div><span className="eyebrow">INVESTIMENTO</span><h2>Valor gasto</h2></div>
                    <span className="heading-icon heading-icon--blue"><Activity size={17} /></span>
                  </div>
                  <strong className={`spend-total${spendIsLong ? " spend-total--compact" : ""}`}>{spendText}</strong>
                  <div className="spend-meta"><span className="status-dot" />{data ? `${appliedDateLabel ?? periodLabel} · valores somados` : waitingText}</div>
                </article>
                <div className="right-metrics right-metrics--sales">
                  <MetricCard label="Compra" value={formatCount(metrics.purchases)} helper={isApi ? "Compras registradas pela Meta" : "Compras identificadas no arquivo"} icon={<ShoppingCart size={15} />} />
                  <MetricCard label="Custo por Compra" value={formatCurrency(metrics.costPerPurchase)} helper="Investimento ÷ compras" icon={<CircleHelp size={15} />} />
                  <MetricCard label="Vendas via Meta" value={formatCurrency(metrics.revenue)} helper="Valor de conversão de compras" icon={<CircleDollarSign size={15} />} />
                  <MetricCard label="ROAS Meta" value={roasText} helper="Vendas via Meta ÷ investimento" icon={<TrendingUp size={15} />} />
                </div>
              </section>
            </div>

          </div>
        ) : (
          <section className="detail-page" aria-label="Detalhamento por campanha">
            <MetaToolbar title="Detalhamento" {...toolbarProps} />
            <section className="client-strip" aria-label="Cliente">
              <span className="client-icon"><Building2 size={18} /></span>
              <div className="client-identity"><span>Cliente:</span><strong>{clientDisplayName}</strong></div>
              <span className="client-period">{clientPeriodText}</span>
            </section>
            <div className="detail-page__intro">
              <div><span className="eyebrow">DETALHAMENTO</span><h2>Desempenho por campanha</h2><p>Compare investimento, resultados e custo por campanha no período selecionado.</p></div>
              <span className="period-note"><span className="status-dot" />{typeof appliedDates === "object" && appliedDateLabel ? appliedDateLabel : data ? formatDateRange(rowsDateRange(filteredRows) ?? data.dateRange) : waitingText}</span>
            </div>
            <div className="detail-layout">
              <article className="panel detail-table-panel">
                <div className="detail-panel-heading"><div><h3>Campanhas</h3><span>{campaignMetrics.length} campanhas no recorte</span></div><Rows3 size={17} /></div>
                <CampaignTable rows={campaignMetrics} totals={metrics} />
              </article>
              <article className="panel detail-chart-panel">
                <div className="detail-panel-heading"><div><h3>Investimento por campanha</h3><span>As cinco maiores parcelas do período</span></div><BarChart3 size={17} /></div>
                <SpendBars rows={campaignMetrics} />
              </article>
            </div>
            {data && data.missing.length > 0 && <div className="missing-note detail-missing"><Info size={15} /><span>{isApi ? "Métricas sem dados no período" : "Colunas não identificadas"}: {data.missing.join(", ")}.</span></div>}
          </section>
        )}
      </main>

      <dialog ref={customDateDialog} id="api-custom-range" className="api-date-dialog" aria-labelledby="api-custom-range-title">
        <form onSubmit={applyCustomDates} onChange={() => { if (dateError) setDateError(""); }}>
          <h2 id="api-custom-range-title">Período personalizado</h2>
          <div className="api-dialog-dates">
            <label><span>Data inicial</span><input type="date" name="since" defaultValue={lastCustomRange.since} required /></label>
            <label><span>Data final</span><input type="date" name="until" defaultValue={lastCustomRange.until} required /></label>
          </div>
          {dateError && <p className="api-filter-error" role="alert">{dateError}</p>}
          <div className="api-dialog-actions">
            {isOverview && <button type="button" disabled={apiLoading || !accountId} onClick={() => { customDateDialog.current?.close(); handlePresetChange("maximum"); }}>Máximo</button>}
            <button type="button" onClick={() => customDateDialog.current?.close()}>Cancelar</button>
            <button type="submit" disabled={apiLoading || !accountId}>{apiLoading ? "Carregando dados…" : "Aplicar período"}</button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
