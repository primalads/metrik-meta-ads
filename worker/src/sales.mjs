const SALES_ACTIONS = {
  landing: ["landing_page_view", "omni_landing_page_view"],
  content: ["omni_view_content", "offsite_conversion.fb_pixel_view_content", "view_content"],
  carts: ["omni_add_to_cart", "offsite_conversion.fb_pixel_add_to_cart", "add_to_cart"],
  checkouts: ["omni_initiated_checkout", "offsite_conversion.fb_pixel_initiate_checkout", "initiate_checkout"],
  payment: ["omni_add_payment_info", "offsite_conversion.fb_pixel_add_payment_info", "add_payment_info"],
  purchases: ["omni_purchase", "offsite_conversion.fb_pixel_purchase", "onsite_conversion.purchase", "purchase"]
};
const SALES_OBJECTIVES = new Set(["OUTCOME_SALES", "PRODUCT_CATALOG_SALES"]);
const DELIVERY_FIELDS = "spend,impressions,inline_link_clicks,objective";
const CONVERSION_FIELDS = ",actions,action_values";
const numeric = value => value == null || value === "" || !Number.isFinite(Number(value)) ? null : Number(value);

function actionValue(records, types) {
  for (const type of types) {
    const value = numeric(records?.find(item => item.action_type === type)?.value);
    if (value !== null) return value;
  }
  return null;
}

export function salesMetrics(row) {
  const actions = Object.fromEntries(Object.entries(SALES_ACTIONS).map(([name, aliases]) => [name, actionValue(row.actions, aliases)]));
  const spend = numeric(row.spend);
  const revenue = actionValue(row.action_values, SALES_ACTIONS.purchases);
  const reportedRoas = actionValue(row.purchase_roas, SALES_ACTIONS.purchases);
  return {
    spend,
    impressions: numeric(row.impressions),
    clicks: numeric(row.inline_link_clicks),
    ...actions,
    revenue,
    roasValue: revenue ?? (reportedRoas !== null && spend !== null ? reportedRoas * spend : null)
  };
}

function sumSales(rows) {
  const totals = salesMetrics({});
  for (const { metrics } of rows) {
    for (const key of Object.keys(totals)) {
      if (metrics[key] !== null) totals[key] = (totals[key] ?? 0) + metrics[key];
    }
  }
  if (rows.some(({ metrics }) => metrics.purchases > 0 && metrics.revenue === null)) totals.revenue = null;
  if (rows.some(({ metrics }) => metrics.purchases > 0 && metrics.roasValue === null)) totals.roasValue = null;
  const { roasValue, ...metrics } = totals;
  return { ...metrics, roas: roasValue !== null && metrics.spend > 0 ? roasValue / metrics.spend : null };
}

function groupSales(rows, getLabels) {
  const groups = new Map();
  for (const row of rows) {
    const [id, name, extra] = getLabels(row.raw);
    if (!id) continue;
    if (!groups.has(id)) groups.set(id, { id, name, extra, rows: [] });
    groups.get(id).rows.push(row);
  }
  return [...groups.values()].map(({ rows: group, ...item }) => ({ ...item, metrics: sumSales(group) }))
    .sort((a, b) => (b.metrics.spend ?? 0) - (a.metrics.spend ?? 0));
}

const ENTITY = {
  overview: { level: "campaign", edge: "campaigns", fields: ",campaign_id,campaign_name,reach,frequency" },
  publico: { level: "adset", edge: "adsets", fields: ",adset_id,adset_name", breakdowns: "age,gender" },
  anuncios: { level: "ad", edge: "ads", fields: ",ad_id,ad_name,campaign_name" },
  regiao: { level: "campaign", fields: "", breakdowns: "region" },
  posicionamento: { level: "campaign", fields: "", breakdowns: "publisher_platform,platform_position" },
  resultados: { level: "campaign", fields: ",date_start" }
};

export async function salesReport({ pages, account, view, range, publicationLinks }) {
  const entity = ENTITY[view];
  if (!entity) return Response.json({ message: "Aba de vendas inválida." }, { status: 400 });
  const base = { time_range: JSON.stringify(range), time_increment: view === "resultados" ? "monthly" : "all_days", use_unified_attribution_setting: "true", action_report_time: "impression" };
  const readInsights = (fields, breakdowns = entity.breakdowns) => pages(account + "/insights", { ...base, level: entity.level, fields, ...(breakdowns ? { breakdowns } : {}) });
  const fields = DELIVERY_FIELDS + entity.fields;
  let raw;
  let limited = false;
  try {
    raw = await readInsights(fields + CONVERSION_FIELDS + (entity.breakdowns ? "" : ",purchase_roas"));
  } catch (err) {
    if (!entity.breakdowns || err.status !== 502) throw err;
    limited = true;
    raw = await readInsights(fields);
  }
  const all = raw.map(row => ({ raw: row, metrics: salesMetrics(row) }));
  const sales = all.filter(({ raw: row, metrics }) => SALES_OBJECTIVES.has(row.objective) || metrics.purchases > 0 ||
    metrics.checkouts > 0 || metrics.carts > 0 || metrics.payment > 0 || metrics.roasValue > 0);
  const rows = sales.length ? sales : all;
  const totals = sumSales(rows);
  const delivery = { reach: null, frequency: null };
  const links = {};
  let items = [];
  let age = [], gender = [];
  let activityUnavailable = false;
  if (entity.edge) {
    const id = entity.level + "_id";
    const name = entity.level + "_name";
    items = groupSales(rows, row => [row[id], row[name] || "Sem nome", entity.level === "ad" ? row.campaign_name : undefined]);
    if (view === "publico") {
      const groupDimension = key => groupSales(rows, row => [row[key] || "unknown", row[key] || "unknown"]);
      age = groupDimension("age");
      gender = groupDimension("gender");
    }
    const active = new Set();
    if (view !== "anuncios" && items.length) {
      try {
        const metadata = await pages(account + "/" + entity.edge, { fields: "id,effective_status", effective_status: JSON.stringify(["ACTIVE"]) });
        for (const record of metadata) if (record.effective_status === "ACTIVE") active.add(record.id);
      } catch { activityUnavailable = true; }
    }
    for (let i = 0; view === "anuncios" && i < items.length; i += 50) {
      const ids = items.slice(i, i + 50).map(item => item.id).filter(id => /^\d+$/.test(id));
      if (!ids.length) continue;
      const params = { fields: "id,effective_status", filtering: JSON.stringify([{ field: entity.level + ".id", operator: "IN", value: ids }]) };
      try {
        const metadata = await pages(account + "/ads", { ...params, fields: params.fields + ",creative{effective_object_story_id,object_story_id,instagram_permalink_url}" })
          .catch(err => { if (err.status === 429) throw err; return pages(account + "/ads", params); });
        for (const record of metadata) {
          if (record.effective_status === "ACTIVE" && ids.includes(record.id)) {
            active.add(record.id);
            if (record.creative) links[record.id] = publicationLinks(record.creative);
          }
        }
      } catch {
        activityUnavailable = true;
        break;
      }
    }
    items = items.filter(item => active.has(item.id));
  }
  if (view === "overview" && rows.length) {
    if (rows.length === 1) {
      delivery.reach = numeric(rows[0].raw.reach);
      delivery.frequency = numeric(rows[0].raw.frequency);
    } else {
      const filters = sales.length && sales.length < all.length
        ? { filtering: JSON.stringify([{ field: "campaign.id", operator: "IN", value: rows.map(row => row.raw.campaign_id) }]) }
        : {};
      const [sum] = await pages(account + "/insights", { ...base, ...filters, level: "account", fields: "reach,frequency" }).catch(() => []);
      delivery.reach = numeric(sum?.reach);
      delivery.frequency = numeric(sum?.frequency);
    }
  }
  if (view === "regiao") items = groupSales(rows, row => [row.region || "unknown", row.region || "unknown"]);
  if (view === "posicionamento") items = groupSales(rows, row => [JSON.stringify([row.publisher_platform, row.platform_position]), row.publisher_platform || "unknown", row.platform_position || "unknown"]);
  if (view === "resultados") items = groupSales(rows, row => [row.date_start?.slice(0, 7), row.date_start?.slice(0, 7)]).sort((a, b) => b.id.localeCompare(a.id));
  return Response.json({ report: "sales", view, account, totals: { ...totals, ...delivery }, items, links, age, gender, salesScoped: sales.length > 0, limited, activityUnavailable }, { headers: { "Cache-Control": "private, no-store" } });
}
