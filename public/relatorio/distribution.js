function distributionCostRow(symbol,label,value) {
  return '<div class="row plain"><i>'+icon(symbol)+'</i><div>'+label+'</div><b>'+value+'</b></div>';
}

function renderDistributionSummary(m) {
  const stages = [
    ["money","Valor investido",cash(m.spend),"#10328c","#fff"],
    ["eye","Impressões",fmt(m.impressions),"#205bd7","#fff"],
    ["users","Engajamento com a publicação",fmt(m.engagement),"#83baff","#082154"],
    ["target","Visualizações de 75% do vídeo",fmt(m.video75),"#ffda24","#082154"]
  ];
  $("funnel").innerHTML = stages.map(([symbol,label,value,color,text],i)=>
    '<div class="step" style="background:'+color+';color:'+text+';width:'+(100-i*9)+'%">'+icon(symbol,18)+'<div class="distribution-stage-label">'+label+'</div><strong>'+value+'</strong></div>'
  ).join("");
  const followers = m.followers === null ? '<div class="distribution-pair-empty" aria-hidden="true"></div>' :
    '<div class="row plain distribution-followers"><i>'+icon("users")+'</i><div>Seguidores do Instagram<small>Custo por seguidor</small></div>'+
      '<b>'+fmt(m.followers)+'<small>'+cash(div(m.spend,m.followers))+'</small></b></div>';
  $("metrics").innerHTML = followers+
    distributionCostRow("eye","CPM",cash(div(m.spend,m.impressions,1000)))+
    distributionCostRow("users","Custo por engajamento",cash(div(m.spend,m.engagement)))+
    distributionCostRow("target","Custo por visualização de 75%",cash(div(m.spend,m.video75)));
}

function renderDistribution(data,tab) {
  $("report").hidden = false;
  $("empty").hidden = true;
  $("basis").hidden = !data.statusUnavailable;
  $("basis").textContent = data.statusUnavailable ? "A Meta não retornou o status atual dos itens neste recorte." : "";
  if (tab === "geral") return renderDistributionSummary(data.totals);
  const columns = ["Investimento","Impressões","CPM","Engajamentos","Custo por engajamento","Visualizações de 75%","Custo por visualização"];
  const showFollows = data.items.some(item=>item.metrics.followers!==null);
  if (showFollows) columns.push("Seguidores do Instagram","Custo por seguidor");
  const cells = m => [
    cash(m.spend),fmt(m.impressions),cash(div(m.spend,m.impressions,1000)),
    fmt(m.engagement),cash(div(m.spend,m.engagement)),fmt(m.video75),cash(div(m.spend,m.video75)),
    ...(showFollows ? [fmt(m.followers),cash(div(m.spend,m.followers))] : [])
  ];
  const tabs = {
    publico:["aud",["Conjunto de anúncios"],item=>[item.name]],
    anuncios:["ads",["Anúncio"],item=>[item.name]],
    regiao:["regions",["Região"],item=>[readablePlacement(item.name)]],
    posicionamento:["placements",["Plataforma","Posicionamento"],item=>[readablePlacement(item.name),readablePlacement(item.extra)]],
    resultados:["res",["Campanha"],item=>[item.name]]
  };
  const [id,labels,identify] = tabs[tab];
  const rows = data.items.map(item=>[...identify(item),...cells(item.metrics)]);
  const markup = rows.length ? table([...labels,...columns],rows) : "";
  if (["publico","anuncios","resultados"].includes(tab)) {
    activeEntities = {distribution:[]};
    setRanking(id,"distribution",labels[0],markup,"Nenhum item ativo com dados neste período.");
  } else {
    $(id).innerHTML = markup || "<p>Sem dados para o período selecionado.</p>";
  }
}
