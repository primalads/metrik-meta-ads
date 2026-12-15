import { useMemo, useState } from "react";
import { BarChart3, Filter, Target } from "lucide-react";
import { formatCount, formatCurrency, formatPercent, formatRatio } from "@/lib/adsData";
import { classifyOverviewRows, resultTypes, summarizeOverview, type OverviewRow, type ResultSelection } from "@/lib/overviewResults";
import "@/overviewReport.css";

export default function OverviewReport({ rows }: { rows: OverviewRow[] }) {
  const [selection, setSelection] = useState<ResultSelection>("all");
  const classified = useMemo(() => classifyOverviewRows(rows), [rows]);
  const totals = useMemo(() => summarizeOverview(classified), [classified]);
  const active = selection !== "all" && totals.counts.has(selection) ? selection : "all";
  const view = useMemo(() => active === "all" ? totals : summarizeOverview(classified, active), [active, classified, totals]);
  const { metrics, kind, count, cost, rate } = view;
  const hasMultipleResults = totals.counts.size > 1 && (totals.count ?? 0) > 0;
  const result = kind ? resultTypes[kind] : { label: hasMultipleResults ? "Resultados totais" : "Resultados", cost: hasMultipleResults ? "Custo por resultado total" : "Custo por resultado" };

  const steps = [
    ["Valor gasto", formatCurrency(metrics.spend)],
    ["Alcance", formatCount(metrics.reach)],
    ["Impressões", formatCount(metrics.impressions)],
    ["Frequência", formatRatio(metrics.frequency)],
    ["Cliques no link", formatCount(metrics.clicks)],
    [result.label, formatCount(count)],
  ];
  const costs = [
    [result.cost, formatCurrency(cost)],
    ["Taxa de conversão", formatPercent(rate)],
    ["CPM", formatCurrency(metrics.cpm)],
    ["CTR", formatPercent(metrics.ctr)],
    ["CPC", formatCurrency(metrics.cpc)],
  ];

  const campaigns = useMemo(() => {
    const groups = new Map<string, typeof classified>();
    for (const item of classified) {
      if (active !== "all" && item.kind !== active) continue;
      const key = item.row.campaignId ?? item.row.campaign;
      const group = groups.get(key);
      if (group) group.push(item);
      else groups.set(key, [item]);
    }
    return [...groups].map(([id, items]) => ({ id, name: items[0].row.campaign, ...summarizeOverview(items) }))
      .sort((a, b) => (b.metrics.spend ?? 0) - (a.metrics.spend ?? 0));
  }, [classified, active]);

  return (
    <div className="report-content">
      {hasMultipleResults && (
        <div className="report-result-switcher" role="group" aria-label="Tipo de resultado">
          <button type="button" aria-pressed={active === "all"} onClick={() => setSelection("all")}>
            Resultados totais <strong>{formatCount(totals.count)}</strong>
          </button>
          {[...totals.counts].map(([key, total]) => (
            <button type="button" key={key} aria-pressed={active === key} onClick={() => setSelection(key)}>
              {resultTypes[key].tab} <strong>{formatCount(total)}</strong>
            </button>
          ))}
        </div>
      )}
      <div className="report-summary">
        <section className="report-panel" aria-labelledby="funnel-title">
          <h2 id="funnel-title"><Filter size={19} /> Funil de marketing</h2>
          <ol className="report-funnel">
            {steps.map(([label, value]) => (
              <li key={label}><span>{label}</span><strong>{value}</strong></li>
            ))}
          </ol>
        </section>
        <section className="report-panel" aria-labelledby="report-costs">
          <h2 id="report-costs"><Target size={19} /> Custos e taxas</h2>
          <dl className="report-costs">
            {costs.map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
          </dl>
        </section>
      </div>
      {campaigns.length > 0 && (
        <section className="report-panel" aria-labelledby="overview-campaigns">
          <h2 id="overview-campaigns"><BarChart3 size={19} /> Resultados por campanha</h2>
          <div className="report-table">
            <table>
              <thead><tr><th scope="col">Campanha</th><th scope="col">Tipo de resultado</th><th scope="col">Investimento</th><th scope="col">Resultados</th><th scope="col">Custo por resultado</th></tr></thead>
              <tbody>
                {campaigns.map((campaign) => (
                  <tr key={campaign.id}>
                    <th scope="row">{campaign.name}</th>
                    <td>{[...campaign.counts.keys()].map((key) => resultTypes[key].tab).join(" · ") || "—"}</td>
                    <td>{formatCurrency(campaign.metrics.spend)}</td>
                    <td>{formatCount(campaign.count)}</td>
                    <td>{formatCurrency(campaign.cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
