const DISTRIBUTION_DELIVERY_FIELDS = "spend,impressions,actions,inline_post_engagement,video_p75_watched_actions";
const DISTRIBUTION_VIEWS = {
  overview: { level: "account" },
  publico: { level: "adset", fields: "adset_id,adset_name", edge: "adsets" },
  anuncios: { level: "ad", fields: "ad_id,ad_name,campaign_name", edge: "ads" },
  regiao: { level: "account", breakdowns: "region" },
  posicionamento: { level: "account", breakdowns: "publisher_platform,platform_position" },
  resultados: { level: "campaign", fields: "campaign_id,campaign_name", edge: "campaigns" }
};

const distributionNumber = value => value == null || value === "" || !Number.isFinite(Number(value)) ? null : Number(value);

export function distributionMetrics(row) {
  const video = row.video_p75_watched_actions;
  return {
    spend: distributionNumber(row.spend),
    impressions: distributionNumber(row.impressions),
    engagement: distributionNumber(row.actions?.find(action => action.action_type === "post_engagement")?.value) ?? distributionNumber(row.inline_post_engagement),
    video75: distributionNumber(video?.find(action => action.action_type === "video_view")?.value ?? (video?.length === 1 ? video[0].value : null)),
    followers: distributionNumber(row.instagram_profile_follow)
  };
}

function sumDistribution(rows) {
  const totals = distributionMetrics({});
  for (const row of rows) {
    const metrics = distributionMetrics(row);
    for (const key of Object.keys(totals)) {
      if (metrics[key] !== null) totals[key] = (totals[key] ?? 0) + metrics[key];
    }
  }
  return totals;
}

function distributionLabels(row, view, level) {
  if (view === "regiao") return [row.region || "unknown", row.region || "unknown"];
  if (view === "posicionamento") return [JSON.stringify([row.publisher_platform, row.platform_position]), row.publisher_platform || "unknown", row.platform_position || "unknown"];
  return [row[level + "_id"], row[level + "_name"] || "Sem nome", level === "ad" ? row.campaign_name : undefined];
}

export async function distributionReport({ pages, account, view, range, graphVersion }) {
  const settings = DISTRIBUTION_VIEWS[view];
  if (!settings) return Response.json({ message: "Aba de distribuição inválida." }, { status: 400 });
  const fields = [settings.fields, DISTRIBUTION_DELIVERY_FIELDS].filter(Boolean).join(",");
  const query = {
    level: settings.level, fields, time_increment: "all_days", time_range: JSON.stringify(range),
    ...(settings.breakdowns ? { breakdowns: settings.breakdowns } : {})
  };
  const preferredVersion = Number.parseInt(graphVersion.slice(1),10) >= 27 ? graphVersion : "v27.0";
  let rows;
  try {
    rows = await pages(account + "/insights", { ...query, fields: fields + ",instagram_profile_follow" }, preferredVersion);
  } catch (cause) {
    if (![12,100,2635].includes(cause.graphCode)) throw cause;
    rows = await pages(account + "/insights", query);
  }
  const totals = sumDistribution(rows);
  const groups = new Map();
  if (view !== "overview") for (const row of rows) {
    const [id, name, extra] = distributionLabels(row,view,settings.level);
    if (!id) continue;
    if (!groups.has(id)) groups.set(id,{id,name,extra,rows:[]});
    groups.get(id).rows.push(row);
  }
  let statusUnavailable = false;
  if (settings.edge && groups.size) {
    try {
      const active = await pages(account + "/" + settings.edge, { fields: "id,effective_status", effective_status: JSON.stringify(["ACTIVE"]) });
      const ids = new Set(active.filter(row => row.effective_status === "ACTIVE").map(row=>row.id));
      for (const id of groups.keys()) if (!ids.has(id)) groups.delete(id);
    } catch {
      statusUnavailable = true;
      groups.clear();
    }
  }
  const items = [...groups.values()].map(({ rows: grouped, ...item }) => ({ ...item, metrics: sumDistribution(grouped) }))
    .sort((a,b)=>(b.metrics.spend??0)-(a.metrics.spend??0));
  return Response.json({ report: "distribution", view, account, totals, items, statusUnavailable }, { headers: { "Cache-Control": "private, no-store" } });
}
