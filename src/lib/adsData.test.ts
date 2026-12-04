import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import { aggregateCampaigns, aggregateMetrics, combineParsedAdsFiles, filterRowsByPeriod, parseAdsFile, splitWeeklyComparison } from "./adsData";
import { generateReportText, nextReportVariation, REPORT_VARIATION_COUNT } from "./reportText";

describe("importação local Meta Ads", () => {
  it("normaliza CSV separado por ponto e vírgula e agrega valores brasileiros", async () => {
    const csv = [
      "Campaign name;Amount spent (BRL);Impressions;Link clicks;CTR (link);Reach;Frequency;Results;Cost per result;Reporting starts",
      "Campanha A;R$ 1.234,56;10000;250;2,5%;7500;2,0;25;R$ 49,38;14/10/2026",
      "Campanha B;R$ 200,00;5000;50;1,0%;3000;1,5;5;R$ 40,00;15/10/2026",
    ].join("\n");
    const file = new File([csv], "meta-semana.csv", { type: "text/csv" });
    const parsed = await parseAdsFile(file);
    const metrics = aggregateMetrics(parsed.rows);

    expect(parsed.rows).toHaveLength(2);
    expect(parsed.missing).toEqual(["Formulários", "Lead", "Conversas", "Contatos"]);
    expect(metrics.spend).toBeCloseTo(1434.56, 2);
    expect(metrics.impressions).toBe(15000);
    expect(metrics.clicks).toBe(300);
    expect(metrics.ctr).toBeCloseTo(2, 4);
    expect(metrics.results).toBeUndefined();
    expect(metrics.cpm).toBeCloseTo(95.6373, 3);
    expect(metrics.frequency).toBeCloseTo((2 * 10000 + 1.5 * 5000) / 15000, 5);
    expect(parsed.dateRange?.start.getDate()).toBe(14);
    expect(aggregateCampaigns(parsed.rows)).toHaveLength(2);
  });

  it("consolida várias contas, soma leads/resultados e recalcula taxas e custos pelos totais", async () => {
    const accountA = [
      "Account name;Campaign name;Amount spent;Impressions;Link clicks;Results;Result indicator",
      "Conta A;Campanha comum;100;1000;20;5;actions:leadgen.other",
    ].join("\n");
    const accountB = [
      "Account name;Campaign name;Amount spent;Impressions;Link clicks;Instant form leads;Results;Result indicator",
      "Conta B;Campanha comum;200;2000;40;7;;actions:leadgen.other",
    ].join("\n");
    const parsedFiles = await Promise.all([
      new File([accountA], "conta-a.csv", { type: "text/csv" }),
      new File([accountB], "conta-b.csv", { type: "text/csv" }),
    ].map(parseAdsFile));
    const combined = combineParsedAdsFiles(parsedFiles);
    const metrics = aggregateMetrics(combined.rows);
    const campaigns = aggregateCampaigns(combined.rows);
    const report = generateReportText(combined.rows, combined, 0, "Arquivo inteiro");

    expect(combined.fileName).toBe("2 arquivos consolidados");
    expect(combined.accountName).toBe("Conta consolidada (2 contas)");
    expect(combined.sourceFileNames).toEqual(["conta-a.csv", "conta-b.csv"]);
    expect(combined.sourceAccountNames).toEqual(["Conta A", "Conta B"]);
    expect(combined.rows.map((row) => row.id)).toEqual([0, 1]);
    expect(metrics.forms).toBe(12);
    expect(metrics.results).toBe(12);
    expect(metrics.spend).toBe(300);
    expect(metrics.impressions).toBe(3000);
    expect(metrics.clicks).toBe(60);
    expect(metrics.ctr).toBe(2);
    expect(metrics.cpm).toBe(100);
    expect(metrics.cpc).toBe(5);
    expect(metrics.costPerResult).toBe(25);
    expect(campaigns).toHaveLength(1);
    expect(campaigns[0].results).toBe(12);
    expect(combined.missing).not.toContain("Formulários");
    expect(report.split("\n")[0]).toBe("📊 RELATÓRIO REFERENTE AO PERÍODO DE arquivo inteiro:");
    expect(report).not.toContain("CONTA CONSOLIDADA");
  });

  it("lê workbook XLSX, mantém datas nativas e calcula cliques quando CTR não vem no arquivo", async () => {
    const workbook = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([
      ["Campaign name", "Amount spent", "Impressions", "Link clicks", "Results", "Reporting starts"],
      ["Campanha XLSX", 300, 12000, 360, 18, new Date(2026, 9, 18, 12)],
    ]);
    XLSX.utils.book_append_sheet(workbook, sheet, "Meta Ads");
    const workbookBytes = XLSX.write(workbook, { bookType: "xlsx", type: "array", cellDates: true });
    const file = new File([workbookBytes as ArrayBuffer], "meta-semana.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const parsed = await parseAdsFile(file);
    const metrics = aggregateMetrics(parsed.rows);

    expect(parsed.rows).toHaveLength(1);
    expect(parsed.rows[0].date?.getDate()).toBe(18);
    expect(metrics.spend).toBe(300);
    expect(metrics.ctr).toBe(3);
    expect(metrics.results).toBeUndefined();
    expect(parsed.missing).not.toContain("CTR");
    expect(parsed.missing).toContain("Frequência");
  });

  it("identifica o nome da conta pela coluna Meta e, sem ela, usa o prefixo legível do arquivo", async () => {
    const withAccount = [
      "Account name;Campaign name;Amount spent;Impressions;Link clicks;Results",
      "CVC Luxemburgo;Campanha de mensagens;594.65;74315;1512;12",
    ].join("\n");
    const parsedAccount = await parseAdsFile(new File([withAccount], "exportacao-meta.csv", { type: "text/csv" }));
    expect(parsedAccount.accountName).toBe("CVC Luxemburgo");

    const withoutAccount = [
      "Campaign name;Amount spent;Impressions;Link clicks;Results",
      "Campanha de mensagens;594.65;74315;1512;12",
    ].join("\n");
    const parsedFallback = await parseAdsFile(new File([withoutAccount], "PREVIDENCIARIO-Campanhas-12-out-2026.csv", { type: "text/csv" }));
    expect(parsedFallback.accountName).toBe("PREVIDENCIARIO");
  });

  it("classifica resultados de formulário, conversa e contato pelo indicador Meta", async () => {
    const csv = [
      "Nome da campanha,Valor gasto (BRL),Resultados,Indicador de resultados,Custo por resultados,Cliques no link,CPM (custo por 1.000 impressões) (BRL),Alcance,Frequência,Impressões,CPC (custo por clique no link) (BRL),CTR (taxa de cliques no link)",
      "Campanha A,59.39,7,actions:leadgen.other,8.48428571,27,32.921286,1364,1.322581,1804,2.19963,1.496674",
      "Campanha B,67.13,17,actions:leadgen.other,3.94882353,56,44.164474,1136,1.338028,1520,1.19875,3.684211",
      "Campanha de conversa,20,12,actions:onsite_conversion.messaging_conversation_started_7d,1.66666667,12,20,100,1.2,1000,1.66666667,1.2",
      "Campanha de contato,15,5,actions:contact_total,3,5,15,80,1.25,100,3,5",
      "P_ADS | LEADS | SITE,482.39,42,actions:offsite_conversion.fb_pixel_lead,11.48547619,42,20,100,1.2,1000,11.48547619,4.2",
    ].join("\n");
    const parsed = await parseAdsFile(new File([csv], "PREVIDENCIARIO-Campanhas.csv", { type: "text/csv" }));
    const metrics = aggregateMetrics(parsed.rows);

    expect(parsed.rows.map((row) => row.forms)).toEqual([7, 17, undefined, undefined, undefined]);
    expect(parsed.rows.map((row) => row.leads)).toEqual([undefined, undefined, undefined, undefined, 42]);
    expect(metrics.forms).toBe(24);
    expect(metrics.leads).toBe(42);
    expect(metrics.costPerLead).toBeCloseTo(11.48547619, 5);
    expect(metrics.conversations).toBe(12);
    expect(metrics.contacts).toBe(5);
    expect(metrics.results).toBe(41);
    expect(metrics.resultLabel).toBe("Resultados");
    expect(parsed.sources.forms).toBe("Resultados (Indicador de resultados)");
    expect(parsed.sources.conversations).toBe("Resultados (Indicador de resultados)");
    expect(parsed.sources.contacts).toBe("Resultados (Indicador de resultados)");
    expect(parsed.sources.leads).toBe("Resultados (Indicador de resultados)");
    expect(parsed.missing).not.toContain("Formulários");
    expect(parsed.missing).not.toContain("Conversas");
    expect(parsed.missing).not.toContain("Contatos");
    expect(parsed.missing).not.toContain("Lead");
  });

  it("lê uma coluna explícita Lead sem incorporar formulários à métrica", async () => {
    const csv = [
      "Campaign name;Amount spent;Lead;Instant form leads;Result indicator;Cost per result",
      "P_ADS | LEADS | SITE;23;2;;custom_event;11.5",
      "P_ADS | LEAD | FORMULÁRIO;10;;5;actions:leadgen.other;2",
    ].join("\n");
    const parsed = await parseAdsFile(new File([csv], "lead-explicito.csv", { type: "text/csv" }));
    const metrics = aggregateMetrics(parsed.rows);

    expect(parsed.rows.map((row) => row.leads)).toEqual([2, undefined]);
    expect(metrics.leads).toBe(2);
    expect(metrics.costPerLead).toBe(11.5);
    expect(metrics.forms).toBe(5);
    expect(metrics.results).toBe(5);
    expect(parsed.sources.leads).toBe("Lead");
    expect(parsed.missing).not.toContain("Lead");
  });

  it("lê CompleteRegistration como Lead pelo indicador de resultados da Meta", async () => {
    const csv = [
      "Nome da campanha;Valor gasto;Resultados;Indicador de resultados;Custo por resultado",
      "Campanha A;40;4;actions:offsite_conversion.fb_pixel_complete_registration;10",
      "Campanha B;24;2;Cadastros concluídos no site;12",
      "Campanha C;8;8;actions:app_custom_event.fb_mobile_complete_registration;1",
    ].join("\n");
    const parsed = await parseAdsFile(new File([csv], "cadastros.csv"));
    const metrics = aggregateMetrics(parsed.rows);

    expect(parsed.rows.map((row) => row.leads)).toEqual([4, 2, undefined]);
    expect(metrics.leads).toBe(6);
    expect(metrics.costPerLead).toBeCloseTo(64 / 6);
    expect(parsed.missing).not.toContain("Lead");
  });

  it("prioriza o cadastro concluído quando os dois eventos aparecem na mesma linha", async () => {
    const csv = [
      "Campaign name;Amount spent;Lead;Website registrations completed;Results;Result indicator;Cost per result",
      "Campanha A;120;10;4;10;actions:offsite_conversion.fb_pixel_lead;12",
      "Campanha B;30;3;;;;10",
      "Campanha C;20;2;0;2;actions:offsite_conversion.fb_pixel_lead;10",
      "Campanha D;50;7;;5;actions:offsite_conversion.fb_pixel_complete_registration;10",
    ].join("\n");
    const parsed = await parseAdsFile(new File([csv], "lead-e-cadastro.csv"));
    const metrics = aggregateMetrics(parsed.rows);

    expect(parsed.rows.map((row) => row.leads)).toEqual([4, 3, 0, 5]);
    expect(metrics.leads).toBe(12);
    expect(metrics.costPerLead).toBeCloseTo(200 / 12);
  });

  it("lê a coluna CompleteRegistration sem confundir custo com quantidade", async () => {
    const csv = [
      "Campanha;Valor gasto;Custo por cadastro concluído;CompleteRegistration",
      "Campanha A;72;12;6",
    ].join("\n");
    const parsed = await parseAdsFile(new File([csv], "coluna-cadastro.csv"));

    expect(aggregateMetrics(parsed.rows).leads).toBe(6);
    expect(parsed.sources.leads).toBe("CompleteRegistration");
    expect(parsed.missing).not.toContain("Lead");
  });

  it("soma somente Contatos, Formulários e Conversas na métrica Resultados", async () => {
    const csv = [
      "Campaign name;Amount spent;Results;Result indicator;Contacts;Formulário;Conversations started",
      "Campanha alcance;10;2000;reach;2;3;4",
      "Campanha engajamento;20;500;actions:post_engagement;0;0;0",
      "Campanha compra;30;5;actions:offsite_conversion.fb_pixel_purchase;0;0;0",
    ].join("\n");
    const parsed = await parseAdsFile(new File([csv], "resultados-principais.csv", { type: "text/csv" }));
    const metrics = aggregateMetrics(parsed.rows);

    expect(metrics.contacts).toBe(2);
    expect(metrics.forms).toBe(3);
    expect(metrics.conversations).toBe(4);
    expect(metrics.engagements).toBe(500);
    expect(metrics.purchases).toBe(5);
    expect(metrics.results).toBe(9);
    expect(metrics.resultLabel).toBe("Resultados");

    const onlyOtherResultsCsv = [
      "Campaign name;Amount spent;Results;Result indicator",
      "Alcance;10;2000;reach",
      "Engajamento;20;500;actions:post_engagement",
    ].join("\n");
    const onlyOtherResults = await parseAdsFile(new File([onlyOtherResultsCsv], "sem-resultados-de-lead.csv", { type: "text/csv" }));
    expect(aggregateMetrics(onlyOtherResults.rows).results).toBeUndefined();
  });

  it("usa as palavras convencionadas no nome só quando o indicador não identifica o resultado", async () => {
    const csv = [
      "Campaign name;Amount spent;Results;Result indicator",
      "FORM | Captação;10;3;custom_event",
      "WHATSAPP | Atendimento;20;4;custom_event",
      "Campanha CONVERSA;30;5;custom_event",
      "Campanha de Contato;40;6;custom_event",
      "Campanha Performance;50;7;custom_event",
      "FORM | Resultado divergente;60;2;actions:contact_total",
    ].join("\n");
    const parsed = await parseAdsFile(new File([csv], "convencao-campanhas.csv", { type: "text/csv" }));
    const metrics = aggregateMetrics(parsed.rows);
    const performance = parsed.rows.find((row) => row.campaign === "Campanha Performance");

    expect(metrics.forms).toBe(3);
    expect(metrics.conversations).toBe(9);
    expect(metrics.contacts).toBe(8);
    expect(performance?.forms).toBeUndefined();
    expect(parsed.sources.forms).toBe("Results (nome da campanha)");
    expect(parsed.sources.contacts).toBe("Results (Result indicator / nome da campanha)");
    expect(parsed.missing).not.toContain("Formulários");
    expect(parsed.missing).not.toContain("Conversas");
    expect(parsed.missing).not.toContain("Contatos");
  });

  it("calcula custo por tipo apenas nas campanhas identificadas e mantém o custo geral de resultados", async () => {
    const csv = [
      "Campaign name;Amount spent;Contacts;Instant form leads;Conversations started",
      "Campanha CONTATO;100;10;;",
      "Campanha FORMULÁRIO;60;;4;",
      "Campanha FORM_FB;120;;6;",
      "Campanha CONVERSA;30;;;3",
      "Campanha WHATSAPP;90;;;9",
      "Campanha Geral;100;2;3;4",
    ].join("\n");
    const parsed = await parseAdsFile(new File([csv], "custos-por-objetivo.csv", { type: "text/csv" }));
    const metrics = aggregateMetrics(parsed.rows);

    expect(metrics.costPerContact).toBe(10);
    expect(metrics.costPerForm).toBe(18);
    expect(metrics.costPerConversation).toBe(10);
    expect(metrics.contacts).toBe(12);
    expect(metrics.forms).toBe(13);
    expect(metrics.conversations).toBe(16);
    expect(metrics.results).toBe(41);
    expect(metrics.costPerResult).toBeCloseTo(500 / 41, 5);

    const formCampaign = aggregateMetrics(parsed.rows.filter((row) => row.campaign === "Campanha FORM_FB"));
    expect(formCampaign.costPerForm).toBe(20);
    expect(formCampaign.costPerContact).toBeUndefined();
    expect(formCampaign.costPerConversation).toBeUndefined();
  });

  it("usa o custo por resultado da planilha para conversas quando o nome não identifica a campanha", async () => {
    const csv = [
      "Campaign name;Amount spent;Results;Result indicator;Cost per result",
      "Atendimento local;100;5;actions:onsite_conversion.messaging_conversation_started_7d;20",
    ].join("\n");
    const parsed = await parseAdsFile(new File([csv], "conversas-sem-chave.csv", { type: "text/csv" }));
    const metrics = aggregateMetrics(parsed.rows);

    expect(metrics.conversations).toBe(5);
    expect(metrics.costPerConversation).toBe(20);
  });

  it("nomeia como Formulários o resultado de uma campanha leadgen no relatório", async () => {
    const csv = [
      "Account name;Campaign name;Amount spent;Impressions;Link clicks;Results;Result indicator",
      "Cliente Demo;FORM | Cadastro;120;1000;20;24;actions:leadgen.other",
    ].join("\n");
    const parsed = await parseAdsFile(new File([csv], "cliente-demo.csv", { type: "text/csv" }));
    const report = generateReportText(parsed.rows, parsed, 0, "Arquivo inteiro");
    const analysis = report.split("🔍 ANÁLISE:\n")[1];

    expect(report).toContain("Formulários: 24");
    expect(report).toContain("Custo por formulário: R$ 5,00");
    expect(analysis.split("\n")).toHaveLength(3);
  });

  it("relata cada tipo de resultado e seu custo próprio, mais o total geral", async () => {
    const csv = [
      "Campaign name;Amount spent;Results;Result indicator;Cost per result;Impressions;Link clicks",
      "FORM | Leads;600;120;actions:leadgen.other;5;12000;300",
      "Campanha atendimento;24;8;actions:onsite_conversion.messaging_conversation_started_7d;3;1000;50",
    ].join("\n");
    const parsed = await parseAdsFile(new File([csv], "resultados-multiplos.csv", { type: "text/csv" }));
    const report = generateReportText(parsed.rows, parsed, 0, "Arquivo inteiro");
    const analysis = report.split("🔍 ANÁLISE:\n")[1];

    expect(report).toContain("Formulários: 120");
    expect(report).toContain("Custo por formulário: R$ 5,00");
    expect(report).toContain("Conversas iniciadas: 8");
    expect(report).toContain("Custo por conversa: R$ 3,00");
    expect(report).toContain("Total geral de resultados: 128");
    expect(report).toContain("custo geral por resultado: R$ 4,88");
    expect(report).not.toContain("Custo por Conversão: R$ 78,00");
    expect(analysis.split("\n")).toHaveLength(3);
  });

  it("inclui Lead e custo por Lead no relatório sem tratá-lo como Formulário", async () => {
    const csv = [
      "Campaign name;Amount spent;Results;Result indicator;Cost per result",
      "P_ADS | LEADS | SITE;57.45;5;actions:offsite_conversion.fb_pixel_lead;11.49",
      "P_ADS | LEAD | FORMULÁRIO;25;5;actions:leadgen.other;5",
    ].join("\n");
    const parsed = await parseAdsFile(new File([csv], "lead-relatorio.csv", { type: "text/csv" }));
    const report = generateReportText(parsed.rows, parsed, 0, "Arquivo inteiro");

    expect(report).toContain("Lead: 5");
    expect(report).toContain("Custo por Lead: R$ 11,49");
    expect(report).toContain("Formulários: 5");
    expect(report).toContain("Total geral de resultados: 5");
  });

  it("gera o relatório conciso com as métricas e o período do arquivo e varia a análise final", async () => {
    const csv = [
      "Account name;Campaign name;Amount spent;Impressions;Link clicks;Contacts;Conversations started;Results;Reporting starts",
      "CVC Luxemburgo;Campanha A;297.32;37157;756;400;6;6;2026-09-01",
      "CVC Luxemburgo;Campanha B;297.33;37158;756;427;6;6;2026-09-26",
    ].join("\n");
    const parsed = await parseAdsFile(new File([csv], "cvc-exportacao.csv", { type: "text/csv" }));
    const reports = Array.from({ length: REPORT_VARIATION_COUNT }, (_, index) => generateReportText(parsed.rows, parsed, index, "Arquivo inteiro"));
    const report = reports[0];

    expect(report).toContain("RELATÓRIO DA CVC LUXEMBURGO REFERENTE AO PERÍODO DE 01/09/2026 a 26/09/2026");
    expect(report).toContain("investimento de R$ 594,65");
    expect(report).toContain("74.315 impressões e 1.512 cliques");
    expect(report).toContain("Contatos: 827");
    expect(report).toContain("Custo por contato: R$ 0,72");
    expect(report).toContain("Conversas iniciadas: 12");
    expect(report).toContain("Custo por conversa: R$ 49,55");
    expect(report).toContain("CPC: R$ 0,39");
    expect(report).toContain("CPM: R$ 8,00");
    expect(report).toContain("CTR: 2,03%");
    expect(report).toContain("Total geral de resultados: 839");
    expect(report).toContain("custo geral por resultado: R$ 0,71");
    const analyses = reports.map((text) => text.split("🔍 ANÁLISE:\n")[1]);
    expect(REPORT_VARIATION_COUNT).toBe(8);
    expect(analyses).toHaveLength(8);
    expect(analyses.every((analysis) => analysis.split("\n").length === 3 && analysis.split("\n").every((line) => line.trim().length > 0))).toBe(true);
    expect(new Set(analyses).size).toBe(8);
    expect(reports.every((text) => !text.includes("{ctr}") && !text.includes("undefined"))).toBe(true);
  });

  it("seleciona uma das oito análises sem repetir a anterior", () => {
    expect(nextReportVariation(-1, 0)).toBe(0);
    for (let previous = 0; previous < REPORT_VARIATION_COUNT; previous += 1) {
      for (const randomValue of [0, 0.5, 0.999999]) {
        const next = nextReportVariation(previous, randomValue);
        expect(next).toBeGreaterThanOrEqual(0);
        expect(next).toBeLessThan(REPORT_VARIATION_COUNT);
        expect(next).not.toBe(previous);
      }
    }
  });

  it("não atribui custo de outro resultado a conversas explicitamente zeradas", async () => {
    const csv = [
      "Campaign name;Amount spent;Results;Conversations started;Impressions;Link clicks",
      "Campanha A;100;8;0;1000;20",
    ].join("\n");
    const parsed = await parseAdsFile(new File([csv], "conversas-zero.csv", { type: "text/csv" }));
    const report = generateReportText(parsed.rows, parsed, 0, "Arquivo inteiro");

    expect(report).toContain("Conversas iniciadas: 0");
    expect(report).not.toContain("Custo por conversa:");
    expect(report).not.toContain("—");
    expect(report).not.toContain("R$ 12,50");
  });

  it("omite do relatório métricas que não existem no arquivo nem podem ser calculadas", async () => {
    const csv = ["Campaign name;Amount spent", "Campanha A;100"].join("\n");
    const parsed = await parseAdsFile(new File([csv], "gasto-apenas.csv", { type: "text/csv" }));
    const report = generateReportText(parsed.rows, parsed, 0, "Arquivo inteiro");
    const analysis = report.split("🔍 ANÁLISE:\n")[1];

    expect(report).toContain("investimento de R$ 100,00");
    expect(report).not.toContain("—");
    expect(report).not.toContain("CPC:");
    expect(report).not.toContain("CPM:");
    expect(report).not.toContain("CTR:");
    expect(report).not.toContain("Conversões –");
    expect(report).not.toContain("Custo por Conversão:");
    expect(report).not.toContain("não informado");
    expect(analysis.split("\n")).toHaveLength(3);
    expect(analysis.split("\n").every((line) => line.trim().length > 0)).toBe(true);
  });

  it("soma os tipos de resultado reconhecidos mesmo quando um deles vale zero", async () => {
    const csv = [
      "Campanha;Valor gasto;Impressões;Cliques;CTR;Formulário;Conversas iniciadas;Contato;Frequência;CPM;Custo por resultado",
      "Captação local;40,83;1075;27;2,5%;9;4;0;1,51;37,95;4,54",
    ].join("\n");
    const parsed = await parseAdsFile(new File([csv], "relatorio-modelo.csv", { type: "text/csv" }));
    const metrics = aggregateMetrics(parsed.rows);

    expect(parsed.missing).toEqual(["Lead"]);
    expect(metrics.spend).toBeCloseTo(40.83, 2);
    expect(metrics.forms).toBe(9);
    expect(metrics.conversations).toBe(4);
    expect(metrics.contacts).toBe(0);
    expect(metrics.results).toBe(13);
    expect(metrics.resultLabel).toBe("Resultados");
    expect(metrics.costPerResult).toBeCloseTo(40.83 / 13, 2);
  });

  it("calcula CTR com todas as linhas e não soma alcances únicos para inventar frequência", async () => {
    const csv = [
      "Campaign name;Impressions;Reach;Link clicks;CTR",
      "Campanha A;100;50;10;10%",
      "Campanha B;900;700;0;",
    ].join("\n");
    const parsed = await parseAdsFile(new File([csv], "ctr-parcial.csv", { type: "text/csv" }));
    const metrics = aggregateMetrics(parsed.rows);

    expect(metrics.ctr).toBe(1);
    expect(metrics.frequency).toBeUndefined();
    expect(metrics.reach).toBeUndefined();
    expect(parsed.missing).toContain("Frequência");
  });

  it("não confunde valor de conversão com quantidade e mantém Lead fora do total geral", async () => {
    const csv = [
      "Campaign name;Results;Leads;Purchase conversion value;Amount spent;Impressions;Link clicks",
      "Campanha A;0;8;120;80;1000;30",
    ].join("\n");
    const parsed = await parseAdsFile(new File([csv], "valor-conversao.csv", { type: "text/csv" }));
    const metrics = aggregateMetrics(parsed.rows);

    expect(parsed.rows[0].revenue).toBe(120);
    expect(parsed.rows[0].purchases).toBeUndefined();
    expect(metrics.leads).toBe(8);
    expect(metrics.costPerLead).toBe(10);
    expect(metrics.results).toBeUndefined();
    expect(metrics.resultLabel).toBe("Resultados");
    expect(metrics.costPerResult).toBeUndefined();
  });

  it("calcula custo por compra e ROAS sobre totais sem inventar vendas ausentes", async () => {
    const csv = [
      "Campaign name;Amount spent;Results;Result indicator;Purchase conversion value",
      "Campanha A;100;3;actions:offsite_conversion.fb_pixel_purchase;360",
      "Campanha B;50;2;actions:offsite_conversion.fb_pixel_purchase;90",
    ].join("\n");
    const parsed = await parseAdsFile(new File([csv], "vendas-meta.csv", { type: "text/csv" }));
    const metrics = aggregateMetrics(parsed.rows);

    expect(parsed.rows.map((row) => row.purchases)).toEqual([3, 2]);
    expect(metrics.purchases).toBe(5);
    expect(metrics.revenue).toBe(450);
    expect(metrics.costPerPurchase).toBe(30);
    expect(metrics.roas).toBe(3);

    const sparse = await parseAdsFile(new File(["Campaign name;Amount spent\nCampanha A;100"], "sem-vendas.csv", { type: "text/csv" }));
    const sparseMetrics = aggregateMetrics(sparse.rows);
    expect(sparseMetrics.costPerPurchase).toBeUndefined();
    expect(sparseMetrics.roas).toBeUndefined();
  });

  it("reconhece engajamento, vídeo assistido a 75% e calcula custos a partir dos totais", async () => {
    const csv = [
      "Nome da campanha;Valor gasto;Impressões;Engajamento com a publicação;Visualizou 75% do vídeo;Custo por Engajamento;Custo por visualização de 75% do vídeo;Início dos relatórios",
      "Campanha A;30;2000;5;100;6;0.30;2026-09-25",
      "Campanha A;40;3000;10;200;4;0.20;2026-10-08",
    ].join("\n");
    const parsed = await parseAdsFile(new File([csv], "distribuicao-meta.csv", { type: "text/csv" }));
    const metrics = aggregateMetrics(parsed.rows);
    const comparison = splitWeeklyComparison(parsed.rows);

    expect(parsed.rows.map((row) => row.engagements)).toEqual([5, 10]);
    expect(parsed.rows.map((row) => row.videoViews75)).toEqual([100, 200]);
    expect(parsed.rows.map((row) => row.date?.getDate())).toEqual([25, 8]);
    expect(metrics.spend).toBe(70);
    expect(metrics.impressions).toBe(5000);
    expect(metrics.engagements).toBe(15);
    expect(metrics.videoViews75).toBe(300);
    expect(metrics.cpm).toBe(14);
    expect(metrics.costPerEngagement).toBeCloseTo(70 / 15, 6);
    expect(metrics.costPerVideoView75).toBeCloseTo(70 / 300, 6);
    expect(comparison?.current).toHaveLength(1);
    expect(comparison?.previous).toHaveLength(1);
  });

  it("deriva engajamento e visualizações de 75% do indicador de resultados quando vierem como resultado Meta", async () => {
    const csv = [
      "Campaign name;Amount spent;Results;Result indicator",
      "Campanha de engajamento;20;8;actions:post_engagement",
      "Campanha de vídeo;30;212;actions:video_view_75",
    ].join("\n");
    const parsed = await parseAdsFile(new File([csv], "resultados-distribuicao.csv", { type: "text/csv" }));
    const metrics = aggregateMetrics(parsed.rows);

    expect(metrics.engagements).toBe(8);
    expect(metrics.videoViews75).toBe(212);
    expect(metrics.costPerEngagement).toBe(2.5);
    expect(metrics.costPerVideoView75).toBeCloseTo(30 / 212, 6);
  });

  it("decodifica CSV Windows-1252 e separa duas janelas semanais comparáveis", async () => {
    const csv = ["Campaign name;Amount spent;Impressions;Link clicks;Results;Reporting starts", "Campanha ação;10;100;5;1;2026-10-01"].join("\n");
    const bytes = new Uint8Array(Array.from(csv, (character) => character.charCodeAt(0)));
    const parsed1252 = await parseAdsFile(new File([bytes.buffer as ArrayBuffer], "meta-1252.csv", { type: "text/csv" }));
    expect(parsed1252.rows[0].campaign).toBe("Campanha ação");

    const lines = ["Campaign name;Amount spent;Impressions;Link clicks;Results;Reporting starts"];
    for (let day = 1; day <= 14; day += 1) {
      const date = `2026-10-${String(day).padStart(2, "0")}`;
      lines.push(`Campanha A;${day * 10};${day * 100};${day};${day};${date}`);
    }
    const twoWeeks = await parseAdsFile(new File([lines.join("\n")], "duas-semanas.csv", { type: "text/csv" }));
    const comparison = splitWeeklyComparison(twoWeeks.rows);

    expect(comparison?.current).toHaveLength(7);
    expect(comparison?.previous).toHaveLength(7);
    expect(filterRowsByPeriod(twoWeeks.rows, "7d")).toHaveLength(7);
  });
});
