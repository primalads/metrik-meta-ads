import { describe, expect, it } from "vitest";
import { aggregateMetrics } from "@/lib/adsData";
import { insightToAdRow, insightsToParsedFile, insightsSearchParams, isValidApiDateRange, type MetaInsightsResponse } from "@/lib/metaApi";

const response: MetaInsightsResponse = {
  account: "act_123",
  datePreset: "last_7d",
  fetchedAt: "2026-12-10T12:00:00.000Z",
  rows: [
    {
      account_name: "NACIONAL",
      campaign_name: "[FORM] Certificação",
      date_start: "2026-12-08",
      spend: "100.50",
      impressions: "10000",
      reach: "8000",
      frequency: "1.25",
      cpm: "10.05",
      inline_link_clicks: "200",
      inline_link_click_ctr: "2",
      cost_per_inline_link_click: "0.5025",
      actions: [
        { action_type: "lead", value: "20" },
        { action_type: "onsite_conversion.lead_grouped", value: "20" },
        { action_type: "post_engagement", value: "300" },
      ],
    },
    {
      account_name: "NACIONAL",
      campaign_name: "LP Site",
      date_start: "2026-12-09",
      spend: "50",
      impressions: "5000",
      inline_link_clicks: "100",
      inline_link_click_ctr: "2",
      actions: [
        { action_type: "offsite_conversion.fb_pixel_lead", value: "4" },
        { action_type: "offsite_conversion.fb_pixel_complete_registration", value: "5" },
        { action_type: "onsite_conversion.messaging_conversation_started_7d", value: "3" },
        { action_type: "omni_purchase", value: "2" },
      ],
      action_values: [{ action_type: "omni_purchase", value: "300" }],
      video_p75_watched_actions: [{ action_type: "video_view", value: "40" }],
    },
  ],
};

describe("insightToAdRow", () => {
  it("lê métricas básicas e formulários sem duplicar o total de lead", () => {
    const row = insightToAdRow(response.rows[0], 0);
    expect(row.campaign).toBe("[FORM] Certificação");
    expect(row.date?.getDate()).toBe(8);
    expect(row.spend).toBe(100.5);
    expect(row.clicks).toBe(200);
    expect(row.ctr).toBe(2);
    expect(row.forms).toBe(20);
    expect(row.leads).toBeUndefined();
    expect(row.engagements).toBe(300);
  });

  it("prioriza CompleteRegistration como lead, igual ao CSV", () => {
    const row = insightToAdRow(response.rows[1], 1);
    expect(row.leads).toBe(5);
    expect(row.conversations).toBe(3);
    expect(row.purchases).toBe(2);
    expect(row.revenue).toBe(300);
    expect(row.videoViews75).toBe(40);
  });
});

describe("insightsToParsedFile", () => {
  it("entrega o mesmo formato consumido pelos cards", () => {
    const parsed = insightsToParsedFile(response);
    expect(parsed.accountName).toBe("NACIONAL");
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.dateRange?.start.getDate()).toBe(8);
    expect(parsed.dateRange?.end.getDate()).toBe(9);
    const metrics = aggregateMetrics(parsed.rows);
    expect(metrics.spend).toBeCloseTo(150.5);
    expect(metrics.impressions).toBe(15000);
    expect(metrics.ctr).toBeCloseTo(2);
    expect(metrics.forms).toBe(20);
    expect(metrics.leads).toBe(5);
    expect(metrics.costPerLead).toBeCloseTo(10);
    expect(metrics.roas).toBeCloseTo(300 / 150.5);
    expect(parsed.missing).toContain("Contatos");
  });
});

describe("filtros da API Meta", () => {
  it("envia datas inclusive para um intervalo de um único dia", () => {
    const params = insightsSearchParams("act_123", { since: "2026-12-12", until: "2026-12-12" }, "campaign");
    expect(Object.fromEntries(params)).toEqual({ account: "act_123", since: "2026-12-12", until: "2026-12-12" });
  });

  it("rejeita datas impossíveis ou em ordem invertida", () => {
    expect(isValidApiDateRange({ since: "2026-02-30", until: "2026-03-01" })).toBe(false);
    expect(isValidApiDateRange({ since: "2026-12-12", until: "2026-12-11" })).toBe(false);
  });

  it("solicita dados por conjunto e conserva a identidade do público", () => {
    const params = insightsSearchParams("act_123", "last_14d", "adset");
    expect(Object.fromEntries(params)).toEqual({ account: "act_123", date_preset: "last_14d", level: "adset" });
    const row = insightToAdRow({ campaign_name: "Campanha", adset_id: "123", adset_name: "Público técnico" }, 0);
    expect(row.adSet).toEqual({ id: "123", name: "Público técnico" });
  });
});
