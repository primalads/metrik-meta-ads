import { reportInsights } from "./report.mjs";

/**
 * Metrik · Meta Insights API (Cloudflare Worker)
 *
 * GET /api/meta-accounts
 *   Lista as contas de anúncios que o token do usuário do sistema enxerga.
 *
 * GET /api/meta-insights?account=act_123&date_preset=last_7d
 * GET /api/meta-insights?account=act_123&since=2026-12-01&until=2026-12-10
 *   Linhas diárias por campanha. Use level=adset para consultar por conjunto de anúncios. O front-end converte para o formato do parser de CSV.
 *
 * O token fica só aqui, no segredo META_ACCESS_TOKEN.
 * META_AD_ACCOUNT_ID (opcional) restringe as contas liberadas: "act_111,act_222".
 */

export interface Env {
  META_ACCESS_TOKEN: string;
  META_AD_ACCOUNT_ID?: string;
  ALLOWED_ORIGINS?: string;
  GRAPH_VERSION?: string;
}

const DATE_PRESETS = new Set(["today", "yesterday", "last_7d", "last_14d", "last_30d", "this_month", "last_month", "maximum"]);

const INSIGHT_FIELDS = [
  "account_id",
  "account_name",
  "campaign_id",
  "campaign_name",
  "objective",
  "date_start",
  "date_stop",
  "spend",
  "impressions",
  "reach",
  "frequency",
  "cpm",
  "inline_link_clicks",
  "inline_link_click_ctr",
  "cost_per_inline_link_click",
  "actions",
  "action_values",
  "video_p75_watched_actions",
].join(",");

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ACCOUNT_ID = /^act_\d+$/;

type GraphError = Error & { code?: number; status?: number };

function corsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get("Origin") ?? "";
  const allowed = (env.ALLOWED_ORIGINS ?? "").split(",").map((value) => value.trim()).filter(Boolean);
  const allowOrigin = allowed.includes("*") ? "*" : allowed.includes(origin) ? origin : allowed[0] ?? "";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };
}

function json(body: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}

async function graphGetAll(url: string): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = [];
  let next: string | undefined = url;
  for (let page = 0; next && page < 50; page += 1) {
    const response = await fetch(next);
    const body = (await response.json()) as {
      data?: Record<string, unknown>[];
      paging?: { next?: string };
      error?: { message?: string; code?: number };
    };
    if (!response.ok || body.error) {
      const error: GraphError = new Error(body.error?.message ?? `Graph API respondeu ${response.status}`);
      error.code = body.error?.code;
      error.status = response.status;
      throw error;
    }
    rows.push(...(body.data ?? []));
    next = body.paging?.next;
  }
  return rows;
}

function friendlyError(error: unknown): { status: number; message: string } {
  const code = (error as GraphError)?.code;
  const raw = error instanceof Error ? error.message : String(error);
  if (code === 190) return { status: 401, message: "O token da Meta expirou ou foi revogado. Gere um novo token do usuário do sistema e atualize o segredo META_ACCESS_TOKEN no Worker." };
  if (code === 10 || code === 200 || (code === 100 && /permission|permiss/i.test(raw))) return { status: 403, message: "O token não tem acesso a essa conta de anúncios. Confira se ela foi atribuída ao usuário do sistema Dashboard_API." };
  if (code === 4 || code === 17 || code === 613 || code === 80000 || code === 80004) return { status: 429, message: "A Meta limitou as consultas por alguns minutos. Tente atualizar daqui a pouco." };
  return { status: 502, message: `A Meta não respondeu como esperado: ${raw}` };
}

function allowList(env: Env): string[] {
  return (env.META_AD_ACCOUNT_ID ?? "").split(",").map((value) => value.trim()).filter((value) => ACCOUNT_ID.test(value));
}

async function listAccounts(env: Env, version: string) {
  const params = new URLSearchParams({
    fields: "id,account_id,name,account_status,currency,business_name",
    limit: "200",
    access_token: env.META_ACCESS_TOKEN,
  });
  const accounts = await graphGetAll(`https://graph.facebook.com/${version}/me/adaccounts?${params}`);
  const allowed = allowList(env);
  return accounts
    .map((account) => ({
      id: String(account.id),
      name: String(account.name ?? account.id),
      status: Number(account.account_status),
      currency: account.currency ? String(account.currency) : undefined,
      business: account.business_name ? String(account.business_name) : undefined,
    }))
    .filter((account) => !allowed.length || allowed.includes(account.id))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const cors = corsHeaders(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "GET") return json({ error: "Use GET" }, 405, cors);

    const url = new URL(request.url);
    if (!env.META_ACCESS_TOKEN) {
      return json({ error: "API não configurada: cadastre o segredo META_ACCESS_TOKEN no Worker." }, 500, cors);
    }
    const version = env.GRAPH_VERSION || "v21.0";

    try {
      if (url.pathname === "/api/meta-accounts") {
        return json({ accounts: await listAccounts(env, version) }, 200, cors);
      }

      if (url.pathname === "/api/meta-report-status") return json({ ready: true, views: true, sales: true }, 200, cors);
      const detailed = url.pathname === "/api/meta-report";
      if (!detailed && url.pathname !== "/api/meta-insights") return json({ error: "Rota não encontrada" }, 404, cors);

      const account = url.searchParams.get("account") ?? "";
      if (!ACCOUNT_ID.test(account)) return json({ error: "Informe a conta no formato act_123456789." }, 400, cors);
      const allowed = allowList(env);
      if (allowed.length && !allowed.includes(account)) return json({ error: "Conta de anúncios não liberada neste painel." }, 403, cors);

      if (detailed) {
        const response = await reportInsights({ META_ACCESS_TOKEN: env.META_ACCESS_TOKEN, META_AD_ACCOUNT_ID: account.slice(4), GRAPH_VERSION: version }, fetch, url.searchParams);
        const headers = new Headers(response.headers);
        for (const [key, value] of Object.entries(cors)) headers.set(key, value);
        return new Response(response.body, { status: response.status, headers });
      }

      const since = url.searchParams.get("since");
      const until = url.searchParams.get("until");
      const preset = url.searchParams.get("date_preset") ?? "last_30d";
      const level = url.searchParams.get("level") ?? "campaign";
      if (level !== "campaign" && level !== "adset") {
        return json({ error: "Informe level=campaign ou level=adset." }, 400, cors);
      }
      const params = new URLSearchParams({
        level,
        time_increment: "1",
        fields: level === "adset" ? `${INSIGHT_FIELDS},adset_id,adset_name` : INSIGHT_FIELDS,
        limit: "500",
        access_token: env.META_ACCESS_TOKEN,
      });
      if (since || until) {
        if (!since || !until || !ISO_DATE.test(since) || !ISO_DATE.test(until) || since > until) {
          return json({ error: "Período inválido. Envie since e until no formato AAAA-MM-DD." }, 400, cors);
        }
        params.set("time_range", JSON.stringify({ since, until }));
      } else if (DATE_PRESETS.has(preset)) {
        params.set("date_preset", preset);
      } else {
        return json({ error: `date_preset inválido. Use: ${[...DATE_PRESETS].join(", ")}.` }, 400, cors);
      }

      const rows = await graphGetAll(`https://graph.facebook.com/${version}/${account}/insights?${params}`);
      return json({
        source: "meta-graph-api",
        graphVersion: version,
        account,
        level,
        datePreset: since ? undefined : preset,
        timeRange: since ? { since, until } : undefined,
        fetchedAt: new Date().toISOString(),
        rows,
      }, 200, cors);
    } catch (error) {
      const { status, message } = friendlyError(error);
      return json({ error: message }, status, cors);
    }
  },
};
