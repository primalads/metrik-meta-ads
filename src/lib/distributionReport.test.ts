import { describe, expect, it } from "vitest";
import { distributionMetrics, distributionReport } from "../../worker/src/distribution.mjs";

const range = { since: "2025-12-01", until: "2025-12-01" };
const delivery = {
  spend: "42.00",
  impressions: "3500",
  actions: [{ action_type: "post_engagement", value: "210" }, { action_type: "page_engagement", value: "230" }],
  video_p75_watched_actions: [{ action_type: "video_view", value: "35" }],
};

describe("Meta distribution report", () => {
  it("uses post engagement, 75% video views, and attributed Instagram follows", () => {
    expect(distributionMetrics({ ...delivery, instagram_profile_follow: "4", follower_count: "900" })).toEqual({
      spend: 42, impressions: 3500, engagement: 210, video75: 35, followers: 4,
    });
    expect(distributionMetrics({ ...delivery, follower_count: "900" }).followers).toBeNull();
    expect(distributionMetrics({ instagram_profile_follow: "0" }).followers).toBe(0);
  });

  it("requests the account summary once and keeps missing followers unavailable", async () => {
    const calls: Array<{ edge: string; params: Record<string, string>; version?: string }> = [];
    const result = await distributionReport({
      account: "act_1", view: "overview", range, graphVersion: "v21.0",
      pages: async (edge: string, params: Record<string, string>, version?: string) => {
        calls.push({ edge, params, version });
        return [delivery];
      },
    });
    expect(await result.json()).toMatchObject({ report: "distribution", totals: { video75: 35, followers: null }, items: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ edge: "act_1/insights", params: { level: "account" }, version: "v27.0" });
    expect(calls[0].params.fields).toContain("instagram_profile_follow");
  });

  it("retries without the follower field only when Graph rejects the query", async () => {
    const calls: string[] = [];
    const result = await distributionReport({
      account: "act_1", view: "overview", range, graphVersion: "v21.0",
      pages: async (_edge: string, params: Record<string, string>) => {
        calls.push(params.fields);
        if (params.fields.includes("instagram_profile_follow")) throw Object.assign(new Error("Unsupported"), { graphCode: 100 });
        return [delivery];
      },
    });
    expect(await result.json()).toMatchObject({ totals: { engagement: 210, video75: 35, followers: null } });
    expect(calls).toHaveLength(2);
    expect(calls[1]).not.toContain("instagram_profile_follow");
  });

  it("does not retry a rate-limited request", async () => {
    let calls = 0;
    const request = distributionReport({
      account: "act_1", view: "overview", range, graphVersion: "v21.0",
      pages: async () => {
        calls++;
        throw Object.assign(new Error("Limited"), { status: 429 });
      },
    });
    await expect(request).rejects.toMatchObject({ status: 429 });
    expect(calls).toBe(1);
  });
});
