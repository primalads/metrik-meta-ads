const salesColors = ["#10328c", "#1645a9", "#2055c7", "#2865dd", "#306cd1", "#6195ee", "#82adf6", "#9ec4fc", "#b6d3fc", "#ccdefd", "#e0ecff", "#ffda24"];
const salesRatio = value => value == null ? "—" : fmt(value,2)+"×";
const salesColumns = ["Investimento","Compras","Custo por compra","Receita atribuída","ROAS"];
const salesCells = m => [cash(m.spend),fmt(m.purchases),cash(div(m.spend,m.purchases)),cash(m.revenue),salesRatio(m.roas)];
const salesTable = (labels,rows) => table([...labels,...salesColumns],rows);

function renderSalesSummary(data) {
  const m = data.totals;
  const stages = [
    ["money","Valor gasto",cash(m.spend)],
    ["users","Alcance",fmt(m.reach)],
    ["eye","Impressões",fmt(m.impressions)],
    ["click","Cliques no link",fmt(m.clicks)],
    ["eye","Visitas à página de destino",fmt(m.landing)],
    ["eye","Visualizações de conteúdo",fmt(m.content)],
    ["target","Adições ao carrinho",fmt(m.carts)],
    ["target","Checkouts iniciados",fmt(m.checkouts)],
    ["target","Informações de pagamento adicionadas",fmt(m.payment)],
    ["target","Compras",fmt(m.purchases)],
    ["money","Receita atribuída",cash(m.revenue)],
    ["chart","ROAS",salesRatio(m.roas)]
  ];
  $("funnel").innerHTML = stages.map(([symbol,label,value],i) =>
    '<div class="step" style="background:'+salesColors[i]+';color:'+(i<5?'#fff':'#082154')+';width:'+(100-i*4)+'%">'+icon(symbol)+'<div>'+label+'<strong>'+value+'</strong></div></div>'
  ).join("");
  $("deliveryStats").innerHTML = m.frequency===null ? "" : "<div>Frequência<b>"+fmt(m.frequency,2)+"</b></div>";
  $("deliveryStats").hidden = m.frequency===null;
  const rates = [
    ["target","Custo por compra",cash(div(m.spend,m.purchases))],
    ["percentage","Taxa de compra por visita",pct(div(m.purchases,m.landing,100))],
    ["money","Ticket médio",cash(div(m.revenue,m.purchases))],
    ["eye","CPM",cash(div(m.spend,m.impressions,1000))],
    ["percentage","CTR de link",pct(div(m.clicks,m.impressions,100))],
    ["click","CPC de link",cash(div(m.spend,m.clicks))],
    ["target","Custo por visita à página",cash(div(m.spend,m.landing))],
    ["target","Custo por adição ao carrinho",cash(div(m.spend,m.carts))],
    ["target","Custo por checkout iniciado",cash(div(m.spend,m.checkouts))]
  ];
  $("metrics").innerHTML = rates.map(([symbol,label,value]) => '<div class="row plain"><i>'+icon(symbol)+'</i><div>'+label+'</div><b>'+value+'</b></div>').join("");
  const campaignRows = data.items.map(({name,metrics})=>{
    const [type,count] = data.salesScoped ? ["Compra",metrics.purchases] : ["Clique no link",metrics.clicks];
    return [name,type,cash(metrics.spend),cash(div(metrics.spend,count))];
  });
  const campaignTable = campaignRows.length ? table(["Campanha","Tipo de resultado","Investimento","Custo por resultado"],campaignRows) : "";
  setRanking("campaigns","sales","Campanhas ativas",campaignTable,"Nenhuma campanha ativa com dados neste período.");
  $("method").textContent = "O ROAS divide a receita de compras atribuída pela Meta pelo investimento do recorte. Traços indicam métricas indisponíveis ou taxas sem base de cálculo.";
}

function renderSalesAudience(data) {
  const sets = data.items.map(row=>[row.name,...salesCells(row.metrics)]);
  setRanking("aud","sales","Conjuntos ativos",sets.length?salesTable(["Conjunto de anúncios"],sets):"","Nenhum conjunto ativo com dados neste período.");
  $("demo").hidden = !data.age.length && !data.gender.length;
  const names = {male:"Masculino",female:"Feminino",unknown:"Não informado"};
  const demographic = (items,label) => items.length ? "<div><h3>"+label+"</h3>"+salesTable([label],items.map(r=>[names[r.name]||r.name,...salesCells(r.metrics)]))+"</div>" : "";
  $("demo").innerHTML = demographic(data.age,"Idade")+demographic(data.gender,"Gênero");
}

function renderSalesAds(data) {
  reportData = data;
  const body = data.items.map(row=>{
    const {title,links}=adLinks(row.id,row.name);
    const campaign = row.extra ? "<small>"+esc(row.extra)+"</small>" : "";
    return '<tr><td>'+title+campaign+'</td><td class="linkCell">'+(links||"—")+'</td>'+salesCells(row.metrics).map(value=>"<td>"+esc(value)+"</td>").join("")+"</tr>";
  }).join("");
  const markup = body ? '<div class="scroll"><table><thead><tr><th>Anúncio</th><th class="linkCell">Links</th>'+salesColumns.map(x=>"<th>"+x+"</th>").join("")+"</tr></thead><tbody>"+body+"</tbody></table></div>" : "";
  setRanking("ads","sales","Anúncios ativos",markup,"Nenhum anúncio ativo com dados neste período.");
}

function renderSales(data,tab) {
  $("report").hidden = false;
  $("empty").hidden = true;
  const notes = [];
  if (!data.salesScoped) notes.push("A Meta não identificou campanhas de venda com dados neste recorte. O relatório exibe as métricas de entrega disponíveis.");
  if (data.limited) notes.push("A Meta disponibilizou apenas métricas de entrega neste detalhamento.");
  if (data.activityUnavailable) notes.push("A consulta de status ficou incompleta. A lista exibe os itens que a Meta confirmou como ativos.");
  $("basis").textContent = notes.join(" ");
  $("basis").hidden = !notes.length;
  activeEntities = {sales:[]};

  if (tab==="geral") return renderSalesSummary(data);
  if (tab==="publico") return renderSalesAudience(data);
  if (tab==="anuncios") return renderSalesAds(data);

  const configurations = {
    regiao: ["regions",["Região"],row=>[readablePlacement(row.name)]],
    posicionamento: ["placements",["Plataforma","Posicionamento"],row=>[readablePlacement(row.name),readablePlacement(row.extra)]],
    resultados: ["res",["Mês"],row=>[row.name.split("-").reverse().join("/")]]
  };
  const [id,labels,describe] = configurations[tab];
  $(id).innerHTML = data.items.length ? salesTable(labels,data.items.map(row=>[...describe(row),...salesCells(row.metrics)])) : "<p>Sem dados para o período selecionado.</p>";
}
