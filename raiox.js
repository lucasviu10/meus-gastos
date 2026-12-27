// Raio-X: tela cheia com gráficos redondos, filtro dia/semana/mês/ano, comparação,
// gastos x receitas, previsão dos próximos meses e dicas de onde cortar.
'use strict';
(function () {
  const $ = id => document.getElementById(id);
  const tela = $('raiox');
  if (!tela) return;
  let periodo = 'mes', deslocamento = 0, catAberta = null, detAberto = null;

  const CORES = ['#0e5a47', '#2f9e78', '#7cc9a8', '#e3a32b', '#d9603b', '#5b6fd6', '#a45bd6', '#3aa0c8', '#c7487a', '#8a8f8c', '#b5b9b7'];
  const corCat = id => CORES[Math.max(0, CATEGORIAS.findIndex(c => c.id === id)) % CORES.length];
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const r2 = v => Math.round(v * 100) / 100;
  const soma = (l, f = x => x.valor) => r2(l.reduce((s, x) => s + f(x), 0));

  // ---------- período ----------
  function intervalo(tipo, desl) {
    const h = new Date(); h.setHours(12, 0, 0, 0);
    let ini, fim, nome;
    if (tipo === 'dia') {
      ini = new Date(h); ini.setDate(h.getDate() + desl); fim = new Date(ini);
      nome = desl === 0 ? 'Hoje' : desl === -1 ? 'Ontem' : ini.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
    } else if (tipo === 'semana') {
      ini = new Date(h); ini.setDate(h.getDate() - ((h.getDay() + 6) % 7) + desl * 7);
      fim = new Date(ini); fim.setDate(ini.getDate() + 6);
      nome = desl === 0 ? 'Esta semana' : desl === -1 ? 'Semana passada' : `${ini.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} a ${fim.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`;
    } else if (tipo === 'mes') {
      ini = new Date(h.getFullYear(), h.getMonth() + desl, 1, 12); fim = new Date(h.getFullYear(), h.getMonth() + desl + 1, 0, 12);
      nome = ini.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    } else {
      ini = new Date(h.getFullYear() + desl, 0, 1, 12); fim = new Date(h.getFullYear() + desl, 11, 31, 12);
      nome = String(ini.getFullYear());
    }
    return { ini: iso(ini), fim: iso(fim), nome: nome.charAt(0).toUpperCase() + nome.slice(1) };
  }
  const NOME_ANT = { dia: 'ontem', semana: 'semana passada', mes: 'mês passado', ano: 'ano passado' };
  const noPeriodo = (l, p) => l.filter(x => x.data >= p.ini && x.data <= p.fim);

  function numeros(p) {
    const gastos = noPeriodo(dados.gastos, p);
    const ent = noPeriodo(dados.entradas || [], p);
    const entradas = ent.filter(e => !e.ajuste);
    const semRegistro = -soma(ent.filter(e => e.ajuste && e.valor < 0));
    const porCat = {};
    gastos.forEach(g => { porCat[g.categoria] = (porCat[g.categoria] || 0) + g.valor; });
    const fixo = soma(gastos.filter(g => g.origem === 'conta' || ['contas', 'assinaturas'].includes(g.categoria)));
    const ehFixo = g => g.origem === 'conta' || ['contas', 'assinaturas'].includes(g.categoria);
    return { gastos, entradas, ajustes: ent.filter(e => e.ajuste && e.valor < 0), saiu: soma(gastos), entrou: soma(entradas), semRegistro, porCat, fixo, ehFixo };
  }

  // ---------- desenho: anel SVG ----------
  function anel(partes, centro, sub, tam = 190) {
    const total = partes.reduce((s, x) => s + Math.max(0, x.valor), 0);
    const R = 70, C = 2 * Math.PI * R;
    let acc = 0;
    const positivas = partes.filter(x => x.valor > 0);
    const arcos = total > 0 ? positivas.map(x => {
      const frac = x.valor / total, len = Math.max(0, frac * C - (positivas.length > 1 ? 2 : 0));
      const el = `<circle r="${R}" cx="90" cy="90" fill="none" stroke="${x.cor}" stroke-width="20" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-acc * C}" ${x.id ? `data-fatia="${x.id}"` : x.det ? `data-det="${x.det}"` : ''} style="cursor:${x.id || x.det ? 'pointer' : 'default'}"/>`;
      acc += frac; return el;
    }).join('') : '';
    return `<svg class="rx-anel" viewBox="0 0 180 180" width="${tam}" height="${tam}" role="img">
      <circle r="${R}" cx="90" cy="90" fill="none" stroke="var(--bar-bg, var(--soft))" stroke-width="20"/>
      <g transform="rotate(-90 90 90)">${arcos}</g>
      <text x="90" y="${sub ? 88 : 96}" text-anchor="middle" class="rx-centro">${centro}</text>
      ${sub ? `<text x="90" y="110" text-anchor="middle" class="rx-centro-sub">${sub}</text>` : ''}
    </svg>`;
  }
  function medidor(frac, cor) { // meia-lua
    const R = 70, C = Math.PI * R, len = Math.min(1, Math.max(0, frac)) * C;
    return `<svg class="rx-medidor" viewBox="0 0 180 100" width="200" height="112">
      <path d="M20 90 A70 70 0 0 1 160 90" fill="none" stroke="var(--bar-bg, var(--soft))" stroke-width="18" stroke-linecap="round"/>
      <path d="M20 90 A70 70 0 0 1 160 90" fill="none" stroke="${cor}" stroke-width="18" stroke-linecap="round" stroke-dasharray="${len} ${C}"/>
      <text x="90" y="82" text-anchor="middle" class="rx-centro">${Math.round(frac * 100)}%</text></svg>`;
  }
  const curto = v => (typeof valoresOcultos !== 'undefined' && valoresOcultos) ? '•••' : v >= 10000 ? `${(v / 1000).toFixed(0)} mil` : v >= 1000 ? `${(v / 1000).toFixed(1).replace('.', ',')} mil` : brl(v).replace('R$', '').trim();
  const rotuloBarra = v => (typeof valoresOcultos !== 'undefined' && valoresOcultos) ? '' : v >= 1000 ? (v / 1000).toFixed(1).replace('.', ',') + 'k' : String(Math.round(v));
  const legenda = itens => `<ul class="rx-legenda">${itens.map(x => `<li ${x.id ? `data-fatia="${x.id}"` : x.det ? `data-det="${x.det}" class="${detAberto === x.det ? 'aberto' : ''}"` : ''}><i style="background:${x.cor}"></i><span>${escapar(x.nome)}</span><b class="num">${brl(x.valor)}</b>${x.extra || ''}</li>`).join('')}</ul>`;
  // lista de detalhes que abre ao tocar num pedaço do gráfico
  function detalhes(det, titulo, itens) {
    if (detAberto !== det) return '';
    if (!itens.length) return `<div class="rx-detalhe"><p class="sub">Nada aqui neste período.</p></div>`;
    return `<div class="rx-detalhe"><p class="rotulo-suave">${escapar(titulo)} · ${itens.length}</p><ul class="lista compacta">${itens.slice(0, 15).map(i =>
      `<li><span class="desc">${escapar(i.nome)}${i.sub ? `<small>${escapar(i.sub)}</small>` : ''}</span><span class="valor num">${brl(i.valor)}</span></li>`).join('')}</ul>${itens.length > 15 ? `<p class="sub">+ ${itens.length - 15} itens</p>` : ''}</div>`;
  }
  const dm = d => `${d.slice(8)}/${d.slice(5, 7)}`;
  const deGastos = l => [...l].sort((a, b) => b.valor - a.valor).map(g => ({ nome: g.descricao, sub: `${dm(g.data)} · ${(CAT[g.categoria] || CAT.outros).nome}`, valor: g.valor }));
  const delta = (a, b) => {
    if (!b) return a ? '<em class="rx-novo">novo</em>' : '';
    const pct = Math.round(((a - b) / b) * 100);
    if (!pct) return '<em class="rx-igual">=</em>';
    return `<em class="${pct > 0 ? 'rx-sobe' : 'rx-desce'}">${pct > 0 ? '▲' : '▼'} ${Math.abs(pct)}%</em>`;
  };

  // ---------- blocos ----------
  function blocoBalanco(n) {
    const saidas = r2(n.saiu + n.semRegistro), saldo = r2(n.entrou - saidas);
    const partes = [{ nome: 'Entrou', valor: n.entrou, cor: 'var(--ok)', det: 'bal-ent' }, { nome: 'Saiu', valor: n.saiu, cor: 'var(--bad)', det: 'bal-sai' }];
    if (n.semRegistro > 0) partes.push({ nome: 'Saiu sem registro', valor: n.semRegistro, cor: 'var(--warn)', det: 'bal-aj' });
    const det = detalhes('bal-ent', 'Entradas', [...n.entradas].sort((a, b) => b.valor - a.valor).map(e => ({ nome: e.descricao, sub: dm(e.data), valor: e.valor })))
      + detalhes('bal-sai', 'Maiores saídas', deGastos(n.gastos))
      + detalhes('bal-aj', 'Ajustes de saldo', (n.ajustes || []).map(e => ({ nome: e.descricao, sub: dm(e.data), valor: -e.valor })));
    const aviso = !n.entrou ? '<p class="sub">Você ainda não lançou receitas neste período. Use <b>Entrada</b> na tela de lançar.</p>' : '';
    return `<div class="card rx-card"><p class="rotulo">Gastos × receitas</p>
      <div class="rx-linha">${anel(partes, (saldo >= 0 ? '+' : '−') + curto(Math.abs(saldo)), 'saldo')}${legenda(partes)}</div>${det}${aviso}</div>`;
  }
  function blocoCategorias(n, nAnt) {
    const cats = Object.entries(n.porCat).sort((a, b) => b[1] - a[1]);
    if (!cats.length) return `<div class="card rx-card"><p class="rotulo">Para onde foi</p><p class="sub">Nenhum gasto neste período.</p></div>`;
    const partes = cats.map(([id, v]) => ({ id, nome: (CAT[id] || CAT.outros).nome, valor: r2(v), cor: corCat(id), extra: delta(v, nAnt.porCat[id] || 0) }));
    let lista = '';
    if (catAberta && n.porCat[catAberta]) {
      const gs = n.gastos.filter(g => g.categoria === catAberta).sort((a, b) => b.valor - a.valor);
      lista = `<div class="rx-detalhe"><p class="rotulo-suave">${escapar(CAT[catAberta].nome)} · ${gs.length} gasto(s)</p><ul class="lista compacta">${gs.slice(0, 12).map(g =>
        `<li><span class="desc">${escapar(g.descricao)}<small>${dataLegivel ? dataLegivel(g.data) : g.data}</small></span><span class="valor num">${brl(g.valor)}</span></li>`).join('')}</ul></div>`;
    }
    return `<div class="card rx-card"><p class="rotulo">Para onde foi <small class="sub">· toque numa categoria</small></p>
      <div class="rx-linha">${anel(partes, curto(n.saiu), 'gasto')}</div>${legenda(partes)}${lista}
      <p class="sub rx-nota">▲▼ comparado com ${NOME_ANT[periodo]}</p></div>`;
  }
  function blocoComparacao(n, nAnt) {
    const a = n.saiu, b = nAnt.saiu;
    const partes = [{ nome: 'Agora', valor: a, cor: 'var(--accent)', det: 'cmp' }, { nome: NOME_ANT[periodo].replace(/^./, c => c.toUpperCase()), valor: b, cor: 'var(--muted)', det: 'cmp' }];
    let tabela = '';
    if (detAberto === 'cmp') {
      const ids = [...new Set([...Object.keys(n.porCat), ...Object.keys(nAnt.porCat)])].sort((x, y) => (n.porCat[y] || 0) - (n.porCat[x] || 0));
      tabela = `<div class="rx-detalhe"><p class="rotulo-suave">Por categoria: agora × ${NOME_ANT[periodo]}</p><ul class="lista compacta">${ids.map(id =>
        `<li><span class="desc">${escapar((CAT[id] || CAT.outros).nome)}<small>antes ${brl(nAnt.porCat[id] || 0)}</small></span><span class="valor num">${brl(n.porCat[id] || 0)} ${delta(n.porCat[id] || 0, nAnt.porCat[id] || 0)}</span></li>`).join('')}</ul></div>`;
    }
    let frase = 'Ainda não há dados do período anterior para comparar.';
    if (b > 0) {
      const dif = r2(a - b);
      frase = dif > 0 ? `Você gastou <b class="bad">${brl(dif)} a mais</b> que ${NOME_ANT[periodo]}.` : dif < 0 ? `Você gastou <b class="ok">${brl(-dif)} a menos</b> que ${NOME_ANT[periodo]}. Boa!` : 'Igual ao período anterior.';
    }
    return `<div class="card rx-card"><p class="rotulo">Comparação</p><div class="rx-linha">${anel(partes, delta(a, b).replace(/<[^>]+>/g, '') || '—', 'vs anterior', 150)}${legenda(partes)}</div><p class="sub">${frase} <small>Toque para ver por categoria.</small></p>${tabela}</div>`;
  }
  function blocoFixo(n) {
    if (!n.saiu) return '';
    const partes = [{ nome: 'Fixo', valor: n.fixo, cor: 'var(--accent)', det: 'fx-f' }, { nome: 'Dia a dia', valor: r2(n.saiu - n.fixo), cor: '#e3a32b', det: 'fx-d' }];
    const det = detalhes('fx-f', 'Gastos fixos', deGastos(n.gastos.filter(n.ehFixo))) + detalhes('fx-d', 'Dia a dia', deGastos(n.gastos.filter(g => !n.ehFixo(g))));
    const pct = Math.round((n.fixo / n.saiu) * 100);
    return `<div class="card rx-card"><p class="rotulo">Fixo × dia a dia</p><div class="rx-linha">${anel(partes, pct + '%', 'fixo', 150)}${legenda(partes)}</div>${det}
      <p class="sub">Fixo = contas, assinaturas e parcelas. ${pct > 50 ? 'Mais da metade já sai fixo todo mês: o espaço para cortar está nas assinaturas e contas que dá para renegociar.' : 'A maior parte é do dia a dia: é aí que cortar dá resultado mais rápido.'}</p></div>`;
  }
  function blocoMes() {
    if (periodo !== 'mes' || deslocamento !== 0 || !window.compromissos) return '';
    const km = chaveMes(new Date());
    const pago = soma(dados.gastos.filter(g => g.data.startsWith(km) && g.origem === 'conta'));
    const falta = window.compromissos.resumo().aPagar;
    const orc = dados.orcamento || 0, gasto = soma(dados.gastos.filter(g => g.data.startsWith(km)));
    let lim = '';
    if (orc > 0) {
      const f = gasto / orc;
      lim = `<div class="rx-meia">${medidor(f, f > 1 ? 'var(--bad)' : f > 0.8 ? 'var(--warn)' : 'var(--ok)')}<p class="sub">${brl(gasto)} de ${brl(orc)} do limite</p></div>`;
    } else lim = '<p class="sub">Coloque o <b>limite do mês</b> em Ajustes para ver o medidor.</p>';
    const partes = [{ nome: 'Já paguei', valor: pago, cor: 'var(--ok)', det: 'ct-p' }, { nome: 'Falta pagar', valor: falta, cor: 'var(--bad)', det: 'ct-f' }];
    const det = detalhes('ct-p', 'Já pagas', deGastos(dados.gastos.filter(g => g.data.startsWith(km) && g.origem === 'conta')))
      + detalhes('ct-f', 'Falta pagar', window.compromissos.resumo().itens.map(i => ({ nome: i.nome, sub: i.tipo === 'fatura' ? 'fatura do cartão' : 'conta', valor: i.valor })));
    return `<div class="card rx-card"><p class="rotulo">Contas deste mês</p><div class="rx-linha">${anel(partes, curto(falta), 'falta', 150)}${legenda(partes)}</div>${det}
      <p class="rotulo" style="margin-top:14px">Limite do mês</p>${lim}</div>`;
  }
  function blocoFuturo() {
    if (!window.compromissos || !window.compromissos.previsao) return '';
    const prev = window.compromissos.previsao(12);
    if (!prev.some(p => p.total > 0)) return `<div class="card rx-card"><p class="rotulo">Gastos futuros</p><p class="sub">Cadastre contas e compras no cartão para ver a previsão.</p></div>`;
    const max = Math.max(...prev.map(p => p.total), 1);
    const barras = prev.map(p => `<div class="rx-barra" data-mes="${p.mes}" title="${brl(p.total)}"><span class="num">${rotuloBarra(p.total)}</span><i style="height:${Math.max(3, (p.total / max) * 100)}%"></i><small>${window.compromissos.nomeMes(p.mes, true)}</small></div>`).join('');
    // quando cai: itens que somem de um mês para o outro
    const quedas = [];
    for (let i = 0; i < prev.length - 1; i++) {
      const prox = new Set(prev[i + 1].itens.map(x => x.nome));
      const acabam = prev[i].itens.filter(x => !x.fixa && !prox.has(x.nome));
      const dif = r2(prev[i].total - prev[i + 1].total);
      if (acabam.length && dif > 0) quedas.push(`<li><b>${window.compromissos.nomeMes(prev[i + 1].mes, true)}</b>: cai ${brl(dif)} · acaba ${escapar([...new Set(acabam.map(x => x.nome))].slice(0, 3).join(', '))}</li>`);
    }
    return `<div class="card rx-card"><p class="rotulo">Gastos futuros (contas + cartão) <small class="sub">· toque num mês</small></p><div class="rx-barras">${barras}</div>
      ${quedas.length ? `<p class="rotulo-suave" style="margin-top:12px">Quando vai diminuir</p><ul class="rx-quedas">${quedas.slice(0, 5).join('')}</ul>` : '<p class="sub">Nenhuma parcela termina nos próximos 12 meses.</p>'}</div>`;
  }
  function blocoAno() {
    if (periodo !== 'ano') return '';
    const ano = intervalo('ano', deslocamento).ini.slice(0, 4);
    const meses = Array.from({ length: 12 }, (_, i) => {
      const km = `${ano}-${String(i + 1).padStart(2, '0')}`;
      return { km, saiu: soma(dados.gastos.filter(g => g.data.startsWith(km))), entrou: soma((dados.entradas || []).filter(e => !e.ajuste && e.data.startsWith(km))) };
    });
    const max = Math.max(...meses.map(m => Math.max(m.saiu, m.entrou)), 1);
    const nm = km => new Date(km + '-15').toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
    return `<div class="card rx-card"><p class="rotulo">Mês a mês <small class="sub">· toque num mês</small></p><div class="rx-barras duplas">${meses.map(m =>
      `<div class="rx-barra" data-mes="${m.km}"><div class="par"><i class="ent" style="height:${(m.entrou / max) * 100}%"></i><i style="height:${(m.saiu / max) * 100}%"></i></div><small>${nm(m.km)}</small></div>`).join('')}</div>
      <p class="sub"><span class="rx-ponto ent"></span> Entrou · <span class="rx-ponto"></span> Saiu</p></div>`;
  }
  function previstoMeses() { // mapa YYYY-MM -> previsão, até 5 anos à frente
    if (!window.compromissos || !window.compromissos.previsao) return {};
    const m = {}; window.compromissos.previsao(72).forEach(p => { m[p.mes] = p; }); return m;
  }
  function blocoPrevisto(p) {
    const km = chaveMes(new Date());
    if (p.fim.slice(0, 7) < km) return '';
    const prev = previstoMeses();
    const nm = k => new Date(k + '-15').toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
    if (periodo === 'ano') {
      const ano = p.ini.slice(0, 4);
      const meses = Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`).map(k => ({ k, v: k >= km && prev[k] ? prev[k].total : 0 }));
      const total = r2(meses.reduce((s2, x) => s2 + x.v, 0));
      if (!total) return `<div class="card rx-card"><p class="rotulo">Previsto em ${ano}</p><p class="sub">Nenhuma conta ou parcela cadastrada para este ano.</p></div>`;
      const max = Math.max(...meses.map(x => x.v), 1);
      return `<div class="card rx-card"><p class="rotulo">Previsto em ${ano} <small class="sub">· toque num mês</small></p><p class="valor-medio num">${brl(total)}</p>
        <div class="rx-barras">${meses.map(x => `<div class="rx-barra" data-mes="${x.k}"><span class="num">${x.v ? rotuloBarra(x.v) : ''}</span><i style="height:${Math.max(x.v ? 3 : 0, (x.v / max) * 100)}%"></i><small>${nm(x.k)}</small></div>`).join('')}</div>
        <p class="sub">Só o que já está cadastrado. Gastos do dia a dia não entram na previsão.</p></div>`;
    }
    const k = p.ini.slice(0, 7);
    const x = prev[k];
    if (!x || !x.total) return periodo === 'mes' ? `<div class="card rx-card"><p class="rotulo">Previsto para ${p.nome}</p><p class="sub">Nada cadastrado para esse mês.</p></div>` : '';
    if (periodo !== 'mes') return '';
    const grupos = {};
    x.itens.forEach(i => { const g = i.cartao ? `Cartão ${i.cartao}` : i.nome; grupos[g] = (grupos[g] || 0) + i.valor; });
    const partes = Object.entries(grupos).sort((a, b) => b[1] - a[1]).map(([nome, v], i) => ({ nome, valor: r2(v), cor: CORES[i % CORES.length], det: 'pv-' + i }));
    const det = partes.map(pt => detalhes(pt.det, pt.nome, x.itens.filter(i => (i.cartao ? `Cartão ${i.cartao}` : i.nome) === pt.nome).map(i => ({ nome: i.nome, sub: i.fixa ? 'todo mês' : 'parcela', valor: i.valor })))).join('');
    return `<div class="card rx-card"><p class="rotulo">${k === km ? 'Ainda vai sair este mês' : 'Previsto para ' + p.nome}</p>
      <div class="rx-linha">${anel(partes, curto(x.total), 'previsto')}</div>${legenda(partes)}${det}
      <p class="sub">Contas, parcelas e faturas já cadastradas.</p></div>`;
  }
  function blocoTop(n) {
    if (!n.gastos.length) return '';
    const top = [...n.gastos].sort((a, b) => b.valor - a.valor).slice(0, 5);
    return `<div class="card rx-card"><p class="rotulo">Os 5 maiores gastos</p><ul class="lista compacta">${top.map(g =>
      `<li><span class="emoji">${iconeCat(CAT[g.categoria] || CAT.outros, 18)}</span><span class="desc">${escapar(g.descricao)}<small>${g.data.slice(8)}/${g.data.slice(5, 7)}</small></span><span class="valor num">${brl(g.valor)}</span></li>`).join('')}</ul></div>`;
  }
  function blocoDicas(n, nAnt) {
    const dicas = [];
    const cats = Object.entries(n.porCat).sort((a, b) => b[1] - a[1]);
    const essenciais = ['casa', 'contas', 'saude', 'transporte'];
    const cortavel = cats.filter(([id]) => !essenciais.includes(id));
    if (cortavel.length) {
      const [id, v] = cortavel[0];
      dicas.push({ nivel: 'warn', t: `Onde dá para cortar: ${CAT[id].nome}`, x: `Foram ${brl(v)}. Cortando 30%, sobram ${brl(v * 0.3)} ${periodo === 'ano' ? 'no ano' : 'a mais'}.` });
    }
    cats.forEach(([id, v]) => {
      const a = nAnt.porCat[id] || 0;
      if (a > 0 && v > a * 1.3 && v - a > 50) dicas.push({ nivel: 'bad', t: `${CAT[id].nome} subiu ${Math.round((v / a - 1) * 100)}%`, x: `${brl(v - a)} a mais que ${NOME_ANT[periodo]}.` });
    });
    const peq = n.gastos.filter(g => g.valor <= 30);
    if (peq.length >= 5) dicas.push({ nivel: 'warn', t: `${peq.length} gastos pequenos somaram ${brl(soma(peq))}`, x: 'Um de cada vez parece pouco. Juntos viram uma conta.' });
    const ass = (dados.contas || []).filter(c => c.categoria === 'assinaturas' && c.tipo === 'fixa');
    if (ass.length >= 3) dicas.push({ nivel: 'info', t: `${ass.length} assinaturas: ${brl(soma(ass))} por mês`, x: `São ${brl(soma(ass) * 12)} por ano. Vale revisar qual você realmente usa.` });
    if (n.semRegistro > 0) dicas.push({ nivel: 'bad', t: `${brl(n.semRegistro)} saíram sem registro`, x: 'Lance na hora, pela voz, ainda no caixa. Sem isso os gráficos mentem.' });
    if (n.entrou > 0 && n.saiu > n.entrou) dicas.push({ nivel: 'bad', t: 'Gastou mais do que entrou', x: `Faltaram ${brl(n.saiu - n.entrou)} neste período.` });
    if (n.entrou > 0 && n.saiu <= n.entrou * 0.8) dicas.push({ nivel: 'ok', t: 'Sobrou mais de 20% do que entrou', x: 'Separe uma parte antes de gastar: é assim que a reserva nasce.' });
    if (typeof acharGargalos === 'function' && typeof numerosDoMes === 'function' && periodo === 'mes' && deslocamento === 0) {
      acharGargalos(numerosDoMes()).forEach(g => { if (!dicas.some(d => d.t === g.titulo)) dicas.push({ nivel: g.nivel, t: g.titulo, x: g.acao }); });
    }
    if (!dicas.length) dicas.push({ nivel: 'info', t: 'Poucos dados ainda', x: 'Com uma semana de lançamentos eu mostro onde está pesando.' });
    const peso = { bad: 0, warn: 1, info: 2, ok: 3 };
    return `<div class="card rx-card"><p class="rotulo">${icone('cerebro', 16)} Dicas: onde cortar</p><ul class="rx-dicas">${dicas.sort((a, b) => peso[a.nivel] - peso[b.nivel]).slice(0, 6).map(d =>
      `<li class="${d.nivel}"><b>${escapar(d.t)}</b><span>${escapar(d.x)}</span></li>`).join('')}</ul></div>`;
  }

  // ---------- tela ----------
  function desenhar() {
    if (tela.hidden) return;
    const p = intervalo(periodo, deslocamento), pa = intervalo(periodo, deslocamento - 1);
    const n = numeros(p), nAnt = numeros(pa);
    document.querySelectorAll('#rx-periodos [data-per]').forEach(b => b.classList.toggle('sel', b.dataset.per === periodo));
    $('rx-nome').textContent = p.nome;
    $('rx-prox').disabled = deslocamento >= 60;
    const futuro = p.ini > iso(new Date());
    if (futuro) { $('rx-corpo').innerHTML = `<p class="rx-aviso">${icone('calendario', 16)} Período futuro: mostrando a previsão do que já está cadastrado.</p>` + blocoPrevisto(p) + blocoFuturo(); return; }
    $('rx-corpo').innerHTML = blocoPrevisto(p) + blocoBalanco(n) + blocoDicas(n, nAnt) + blocoCategorias(n, nAnt) + blocoComparacao(n, nAnt)
      + blocoMes() + blocoFixo(n) + blocoAno() + blocoFuturo() + blocoTop(n);
  }
  function abrir() { tela.hidden = false; document.body.classList.add('rx-aberto'); tela.scrollTop = 0; desenhar(); }
  function fechar() { tela.hidden = true; document.body.classList.remove('rx-aberto'); }
  window.abrirRaioX = abrir;

  $('rx-fechar').addEventListener('click', fechar);
  $('rx-periodos').addEventListener('click', e => { const b = e.target.closest('[data-per]'); if (!b) return; periodo = b.dataset.per; deslocamento = 0; catAberta = null; detAberto = null; desenhar(); });
  $('rx-ant').addEventListener('click', () => { deslocamento--; desenhar(); });
  $('rx-prox').addEventListener('click', () => { if (deslocamento < 60) { deslocamento++; desenhar(); } });
  // calendário: toque no nome do período para escolher um mês
  $('rx-nome').addEventListener('click', () => { const i = $('rx-cal'); try { i.showPicker(); } catch (e) { i.focus(); i.click(); } });
  $('rx-cal').addEventListener('change', () => {
    const v = $('rx-cal').value; if (!/^\d{4}-\d{2}$/.test(v)) return;
    const h = new Date(), [a, m] = v.split('-').map(Number);
    if (periodo === 'ano') deslocamento = a - h.getFullYear();
    else { periodo = 'mes'; deslocamento = (a - h.getFullYear()) * 12 + (m - 1 - h.getMonth()); }
    catAberta = null; desenhar();
  });
  $('rx-corpo').addEventListener('click', e => {
    const bar = e.target.closest('[data-mes]');
    if (bar) { // abre o mês da barra
      const [a, m] = bar.dataset.mes.split('-').map(Number), h = new Date();
      periodo = 'mes'; deslocamento = (a - h.getFullYear()) * 12 + (m - 1 - h.getMonth()); catAberta = null; detAberto = null;
      desenhar(); tela.scrollTo({ top: 0, behavior: 'smooth' }); return;
    }
    const d = e.target.closest('[data-det]');
    if (d) { detAberto = detAberto === d.dataset.det ? null : d.dataset.det; desenhar(); return; }
    const f = e.target.closest('[data-fatia]'); if (!f || !CAT[f.dataset.fatia]) return;
    catAberta = catAberta === f.dataset.fatia ? null : f.dataset.fatia; desenhar();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !tela.hidden) fechar(); });
  ['btn-raiox', 'btn-raiox-painel'].forEach(id => { const b = $(id); if (b) b.addEventListener('click', abrir); });
  $('card-saldo').addEventListener('click', e => { if (!e.target.closest('button, a, input, form, label') && !$('card-saldo').querySelector('input')) abrir(); });

  const antigo = desenharTudo;
  desenharTudo = function () { antigo(); desenhar(); };
})();
