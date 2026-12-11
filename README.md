# Metrik · Meta Ads

Painel de relatórios com quatro abas: Visão geral, Detalhamento, Vendas e Distribuição.

Os dados vêm direto da **API oficial da Meta (Graph API)**: ao abrir a página, o painel lista as contas de anúncios liberadas, carrega o período escolhido e monta os cards. O botão **Atualizar dados** busca de novo. A importação de CSV/XLSX continua disponível como opção secundária.

## Arquitetura

- `src/` — front-end estático (Vite + React), publicado no GitHub Pages.
- `worker/` — Cloudflare Worker `metrik-meta-insights`, que guarda o token e consulta a Graph API.
  - `GET /api/meta-accounts` — contas de anúncios que o token enxerga.
  - `GET /api/meta-insights?account=act_123&date_preset=last_7d` — linhas diárias por campanha (aceita também `since` e `until` no formato AAAA-MM-DD).
- `src/lib/metaApi.ts` — converte a resposta da API para o mesmo formato do parser de CSV (`ParsedAdsFile`), então os cálculos não mudam.

### Mapeamento API → painel

| Painel | Graph API |
| --- | --- |
| Campanha / data | `campaign_name`, `date_start` (`time_increment=1`) |
| Gasto, impressões, alcance, frequência, CPM | `spend`, `impressions`, `reach`, `frequency`, `cpm` |
| Cliques, CTR, CPC | `inline_link_clicks`, `inline_link_click_ctr`, `cost_per_inline_link_click` |
| Formulários | `actions` → `onsite_conversion.lead_grouped` |
| Lead | `actions` → `offsite_conversion.fb_pixel_complete_registration` (prioridade) ou `offsite_conversion.fb_pixel_lead` |
| Conversas | `actions` → `onsite_conversion.messaging_conversation_started_7d` |
| Contatos | `actions` → `onsite_web_contact` / `offsite_conversion.fb_pixel_contact` |
| Engajamento | `actions` → `post_engagement` |
| Visualizações 75% | `video_p75_watched_actions` |
| Compras / receita | `actions` / `action_values` → `omni_purchase` |

## Configuração do Worker

Variáveis (em `worker/wrangler.toml`):

- `META_AD_ACCOUNT_ID` — opcional. Restringe as contas liberadas (`act_111,act_222`). Vazio = todas as contas do token.
- `ALLOWED_ORIGINS` — origens liberadas no CORS.
- `GRAPH_VERSION` — versão da Graph API (padrão `v21.0`).

Segredo (nunca no código): `META_ACCESS_TOKEN`, o token do usuário do sistema `Dashboard_API` com `ads_read`.

```bash
cd worker
npx wrangler deploy
npx wrangler secret put META_ACCESS_TOKEN
```

O front-end usa `https://metrik-meta-insights.mktprimalads.workers.dev`. Para trocar, defina `VITE_META_API_URL` no build.

## Desenvolvimento

Use Node.js 22 ou mais recente. Rode `npm install`, depois `npm run dev`. Os comandos `npm test` e `npm run build` validam os cálculos e geram a página estática em `dist/`.
