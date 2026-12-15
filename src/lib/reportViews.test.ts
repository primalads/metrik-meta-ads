import { describe, expect, it } from "vitest";
import { reportInsights } from "../../worker/src/report.mjs";

const env = { META_ACCESS_TOKEN: "test-token", META_AD_ACCOUNT_ID: "123" };
const day = "2025-02-10";

async function runReport(view?: string) {
  const calls: URL[] = [];
  const rows = [{
    date_start: day, campaign_id: "1", campaign_name: "Campanha", adset_id: "2", adset_name: "Conjunto",
    ad_id: "3", ad_name: "Anúncio", spend: 50, impressions: 500,
    actions: [{ action_type: "onsite_conversion.lead_grouped", value: 6 }],
  }];
  const fetchMeta = async (input: string) => {
    const url = new URL(input);
    calls.push(url);
    const edge = url.pathname.split("/").at(-1);
    const records =
      edge === "adsets" ? [{ id: "2", effective_status: "ACTIVE", optimization_goal: "LEAD_GENERATION" }] :
      edge === "campaigns" ? [{ id: "1", effective_status: "ACTIVE" }] :
      edge === "ads" ? [{ id: "3", effective_status: "ACTIVE" }] : rows;
    return Response.json({ data: records });
  };
  const query = new URLSearchParams({ account: "act_123", panel: "1", since: day, until: day });
  if (view) query.set("view", view);
  const response = await reportInsights(env, fetchMeta, query);
  return { status: response.status, data: await response.json(), calls };
}

const breakdowns = (calls: URL[]) => calls.map((url) => url.searchParams.get("breakdowns")).filter(Boolean);
const adInsights = (calls: URL[]) => calls.filter((url) => url.searchParams.get("level") === "ad");
const adMetadata = (calls: URL[]) => calls.filter((url) => url.pathname.endsWith("/ads"));
const insightRanges = (calls: URL[]) => calls.flatMap((url) => {
  const timeRange = url.searchParams.get("time_range");
  return timeRange ? [JSON.parse(timeRange).since] : [];
});

describe("Meta report requests by tab", () => {
  it("loads the current summary without ad, demographic, region, placement, or prior-month requests", async () => {
    const { status, data, calls } = await runReport("overview");
    expect(status).toBe(200);
    expect(data.rows[0][9]).toBe(6);
    expect(data.active.campaigns).toEqual(["1"]);
    expect(breakdowns(calls)).toEqual([]);
    expect(adInsights(calls)).toEqual([]);
    expect(adMetadata(calls)).toEqual([]);
    expect(insightRanges(calls).every((since) => since === day)).toBe(true);
  });

  it.each([
    ["publico", ["age,gender"]],
    ["anuncios", []],
    ["regiao", ["region"]],
    ["posicionamento", ["publisher_platform,platform_position"]],
    ["resultados", []],
  ])("requests only the relevant detail for %s", async (view, expectedBreakdowns) => {
    const { status, data, calls } = await runReport(view);
    expect(status).toBe(200);
    expect(breakdowns(calls)).toEqual(expectedBreakdowns);
    expect(adInsights(calls)).toHaveLength(view === "anuncios" ? 1 : 0);
    expect(adMetadata(calls)).toHaveLength(view === "anuncios" ? 1 : 0);
    expect(insightRanges(calls).includes("2025-01-01")).toBe(view === "resultados");
    if (view === "anuncios") expect(data.active.ads).toEqual(["3"]);
  });

  it("preserves the full response for existing callers", async () => {
    const { status, calls } = await runReport();
    expect(status).toBe(200);
    expect(breakdowns(calls)).toEqual(expect.arrayContaining(["age,gender", "region", "publisher_platform,platform_position"]));
    expect(insightRanges(calls)).toContain("2025-01-01");
  });
});
