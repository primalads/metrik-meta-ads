import { describe, expect, it } from "vitest";
import { salesReport } from "../../worker/src/sales.mjs";

const range = { since: "2025-03-01", until: "2025-03-01" };
const sale = {
  campaign_id: "11", campaign_name: "Vendas", ad_id: "33", ad_name: "Criativo",
  objective: "OUTCOME_SALES", spend: "100", impressions: "500", inline_link_clicks: "20", 
  actions: [{ action_type: "omni_purchase", value: "9" }, { action_type: "offsite_conversion.fb_pixel_purchase", value: "3" }],
  action_values: [{ action_type: "omni_purchase", value: "900" }, { action_type: "offsite_conversion.fb_pixel_purchase", value: "325" }],
};

async function report(view: string, rows: object[]) {
  const requests: Array<{ edge: string; params: Record<string, string> }> = [];
  const response = await salesReport({
    account: "act_1", view, range, publicationLinks: () => ({}),
    pages: async (edge: string, params: Record<string, string>) => {
      requests.push({ edge, params });
      if (edge.endsWith("/campaigns")) return [{ id: "11", effective_status: "ACTIVE" }];
      if (edge.endsWith("/ads")) return [{ id: "33", effective_status: "ACTIVE" }];
      return rows;
    },
  });
  return { data: await response.json(), requests };
}

describe("Sales report by tab", () => {
  it("keeps lead spend out of sales ROAS and uses site purchase data without adding other conversion sources", async () => {
    const leads = { campaign_id: "12", objective: "OUTCOME_LEADS", spend: "220", impressions: "250" };
    const { data, requests } = await report("overview", [sale, leads]);
    expect(data.totals).toMatchObject({ spend: 100, purchases: 3, revenue: 325, roas: 3.25 });
    expect(data.items.map((row: { id: string }) => row.id)).toEqual(["11"]);
    expect(requests.map(({edge}) => edge)).toEqual(["act_1/insights","act_1/campaigns"]);
    expect(requests[0].params.time_range).toBe(JSON.stringify(range));
  });

  it("shows reported ROAS without inventing conversion revenue", async () => {
    const row = { ...sale, action_values: [], website_purchase_roas: [{ action_type: "offsite_conversion.fb_pixel_purchase", value: "2.5" }] };
    const { data } = await report("overview", [row]);
    expect(data.totals).toMatchObject({ revenue: null, roas: 2.5 });
  });

  it("prioritizes the Meta website ROAS when it accompanies site revenue", async () => {
    const row = { ...sale, website_purchase_roas: [{ action_type: "offsite_conversion.fb_pixel_purchase", value: "3.2" }] };
    const { data, requests } = await report("overview", [row]);
    expect(data.totals).toMatchObject({ revenue: 325, roas: 3.2 });
    expect(requests[0].params.fields.split(",")).toContain("website_purchase_roas");
  });

  it("keeps delivery metrics and leaves unavailable sales figures null", async () => {
    const { data } = await report("overview", [{ campaign_id: "11", spend: "42", impressions: "100", objective: "OUTCOME_LEADS" }]);
    expect(data.salesScoped).toBe(false);
    expect(data.totals).toMatchObject({ spend: 42, impressions: 100, purchases: null, revenue: null, roas: null });
  });

  it.each([
    ["publico", "adset", "age,gender"],
    ["anuncios", "ad", undefined],
    ["regiao", "campaign", "region"],
    ["posicionamento", "campaign", "publisher_platform,platform_position"],
    ["resultados", "campaign", undefined],
  ])("only requests the data for %s", async (view, level, breakdowns) => {
    const { requests } = await report(view, [sale]);
    const insights = requests.filter(({edge})=>edge.endsWith("/insights"));
    expect(insights).toHaveLength(1);
    expect(insights[0].params.level).toBe(level);
    expect(insights[0].params.breakdowns).toBe(breakdowns);
    expect(insights[0].params.time_increment).toBe(view === "resultados" ? "monthly" : "all_days");
  });
});
