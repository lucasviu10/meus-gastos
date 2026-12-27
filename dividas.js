// Dívidas (Serasa): aba própria, separada das contas do mês.
// Mostra as que já negativaram e as atrasadas que ainda podem negativar,
// com o simulador de parcelamento de cada uma (parcela e total).
'use strict';
(function () {
  const $ = id => document.getElementById(id);
  const r2 = v => Math.round(v * 100) / 100;
  const lista = () => { if (!Array.isArray(dados.negativacoes)) dados.negativacoes = []; return dados.negativacoes; };
  const abertas = () => lista().filter(n => !n.quitada && !n.acordo);
  const opcoes = n => (Array.isArray(n.opcoes) ? n.opcoes : []).filter(o => o && o.n >= 2 && o.total > 0).sort((a, b) => a.n - b.n);
  const parcelaDe = o => o.parcela > 0 ? o.parcela : r2(o.total / o.n);
  const escolhida = n => opcoes(n).find(o => o.n === n.escolha) || null;
  // valor que entra no plano do mês quando "Somar no meu plano" está ligado
  const noMes = n => { const o = escolhida(n); return o ? parcelaDe(o) : (n.oferta || n.valor); };

  function resumo() {
    const ab = abertas();
    return {
      total: r2(ab.reduce((s, n) => s + n.valor, 0)),
      noPlano: r2(ab.filter(n => n.incluir).reduce((s, n) => s + noMes(n), 0)),
      ofertas: r2(ab.reduce((s, n) => s + (n.oferta || n.valor), 0)),
      qtd: ab.length,
    };
  }
  window.negativacoesResumo = resumo;

  function cartao(n) {
    const neg = (n.status || 'negativada') === 'negativada';
    const desc = n.oferta ? Math.floor((1 - n.oferta / n.valor) * 100) : 0;
    const ops = opcoes(n), o = escolhida(n);
    let simulador = '';
    if (!n.quitada && !n.acordo && n.oferta) {
      const chips = [`<button type="button" data-neg-esc="${n.id}" data-n="1" class="${!o ? 'sel' : ''}">À vista</button>`]
        .concat(ops.map(x => `<button type="button" data-neg-esc="${n.id}" data-n="${x.n}" class="${o && o.n === x.n ? 'sel' : ''}">${x.n}x</button>`)).join('');
      const caixa = o
        ? `<div class="sim-caixa"><div><small>Parcela</small><strong class="num">${o.parcela > 0 ? '' : '≈ '}${brl(parcelaDe(o))}</strong><small>${o.n}x por mês</small></div>
            <div><small>Total</small><strong class="num">${brl(o.total)}</strong><small class="bad">+${brl(o.total - n.oferta)} que à vista</small></div></div>
            ${o.parcela > 0 ? '' : '<p class="sub">≈ média: a 1ª parcela pode ser diferente. Confira no app do Serasa.</p>'}`
        : `<div class="sim-caixa"><div><small>À vista</small><strong class="num">${brl(n.oferta)}</strong><small class="ok">economia de ${brl(n.valor - n.oferta)}</small></div>
            <div><small>Parcelado</small><strong class="num">${ops.length ? `até ${ops[ops.length - 1].n}x` : '—'}</strong><small>${ops.length ? 'toque para simular' : 'sem opções cadastradas'}</small></div></div>`;
      simulador = `<div class="sim"><p class="rotulo-suave">Como ficaria o pagamento</p><div class="sim-chips">${chips}</div>${caixa}</div>`;
    }
    const tagSt = n.quitada ? '<span class="tag tag-emdia">Quitada 🎉</span>'
      : n.acordo ? `<span class="tag tag-emdia">${icone('acordo', 13)} Em acordo · parcelas em Contas</span>`
      : neg ? '<span class="tag tag-atrasada">Negativada · impacta o score</span>' : '<span class="tag tag-pagar">Atrasada · ainda pode negativar</span>';
    return `<div class="card divida ${n.quitada || n.acordo ? 'fechada' : neg ? 'negativada' : 'atrasada'}">
      <div class="div-topo"><span class="div-credor">${escapar(n.credor)} <span class="selo-serasa">Serasa</span></span>${desc ? `<span class="div-desc">−${desc}%</span>` : ''}</div>
      <div class="conta-tags">${tagSt}</div>
      ${n.obs ? `<p class="sub">${escapar(n.obs)}</p>` : ''}
      <div class="div-valores">
        ${n.oferta ? `<span class="riscado num">De ${brl(n.valor)}</span><strong class="num">${brl(n.oferta)}</strong>` : `<strong class="num">${brl(n.valor)}</strong>`}
      </div>
      ${simulador}
      ${n.quitada || n.acordo ? '' : `<label class="check troca"><input type="checkbox" data-neg-incluir="${n.id}" ${n.incluir ? 'checked' : ''}> Somar no meu plano deste mês${n.incluir ? ` <b class="num">(${brl(noMes(n))})</b>` : ''}</label>`}
      <div class="conta-acoes">
        ${n.quitada ? '' : `<button type="button" class="btn-pagar" data-neg-quitei="${n.id}">✓ Quitei</button>`}
        <button type="button" class="btn-link" data-neg-apagar="${n.id}">Apagar</button>
      </div></div>`;
  }

  function desenhar() {
    const ab = abertas();
    const negs = ab.filter(n => (n.status || 'negativada') === 'negativada');
    const atr = ab.filter(n => n.status === 'atrasada');
    const soma = (l, f) => r2(l.reduce((s, n) => s + f(n), 0));
    const r = resumo();
    $('neg-resumo').innerHTML = ab.length ? `
      <div class="card neg-total"><span class="rotulo-suave">Total das dívidas</span><strong class="valor-grande num">${brl(r.total)}</strong>
        <span class="sub">Pagando à vista nas ofertas: <b class="ok">${brl(r.ofertas)}</b> · economia de ${brl(r.total - r.ofertas)}</span>
        ${r.noPlano ? `<span class="sub">${brl(r.noPlano)} somado no plano deste mês.</span>` : ''}</div>
      <div class="neg-duas">
        <div class="card neg-mini negativada"><small>Já negativadas</small><strong class="num">${negs.length}</strong><span class="num">${brl(soma(negs, n => n.valor))}</span></div>
        <div class="card neg-mini atrasada"><small>Atrasadas (ainda não)</small><strong class="num">${atr.length}</strong><span class="num">${brl(soma(atr, n => n.valor))}</span></div>
      </div>` : '<div class="card"><p class="sub">Nenhuma dívida cadastrada.</p></div>';
    const ordenar = l => [...l].sort((a, b) => (b.oferta || b.valor) - (a.oferta || a.valor));
    const fechadas = lista().filter(n => n.quitada || n.acordo);
    let html = '';
    if (negs.length) html += `<h2 class="div-grupo negativada">Já negativadas</h2>` + ordenar(negs).map(cartao).join('');
    if (atr.length) html += `<h2 class="div-grupo atrasada">Atrasadas · ainda podem negativar</h2>` + ordenar(atr).map(cartao).join('');
    if (fechadas.length) html += `<h2 class="div-grupo">Em acordo e quitadas</h2>` + fechadas.map(cartao).join('');
    $('neg-lista').innerHTML = html;
  }

  // abas internas da aba Contas: Contas e parcelas | Dívidas
  function mostrarSeg(qual) {
    document.querySelectorAll('[data-seg2]').forEach(x => x.classList.toggle('sel', x.dataset.seg2 === qual));
    $('seg-contas').hidden = qual !== 'contas';
    $('seg-neg').hidden = qual !== 'neg';
  }
  document.querySelectorAll('[data-seg2]').forEach(b => b.addEventListener('click', () => mostrarSeg(b.dataset.seg2)));
  const irDividas = $('btn-ir-dividas');
  if (irDividas) irDividas.addEventListener('click', () => { document.querySelector('.abas button[data-tab="contas"]').click(); mostrarSeg('neg'); window.scrollTo(0, 0); });
  const irEmpresa = $('btn-ir-empresa');
  if (irEmpresa) irEmpresa.addEventListener('click', () => { document.querySelector('.abas button[data-tab="empresa"]').click(); window.scrollTo(0, 0); });

  // formulário
  let stNovo = 'negativada';
  $('neg-status-esc').addEventListener('click', e => { const b = e.target.closest('[data-st]'); if (!b) return; stNovo = b.dataset.st;
    document.querySelectorAll('#neg-status-esc [data-st]').forEach(x => x.classList.toggle('sel', x === b)); });
  const abrir = sim => { $('form-neg').hidden = !sim; $('btn-nova-neg').hidden = sim; if (sim) { $('form-neg').reset(); $('neg-credor').focus(); } };
  $('btn-nova-neg').addEventListener('click', () => abrir(true));
  $('neg-cancelar').addEventListener('click', () => abrir(false));
  $('form-neg').addEventListener('submit', e => {
    e.preventDefault();
    const credor = $('neg-credor').value.trim();
    const valor = valorDeTexto($('neg-valor').value), oferta = valorDeTexto($('neg-oferta').value);
    if (!credor) { $('neg-credor').focus(); return; }
    if (!(valor > 0)) { $('neg-valor').focus(); return; }
    lista().push({ id: 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), credor: credor.slice(0, 60), valor: r2(valor),
      ...(oferta > 0 && oferta < valor ? { oferta: r2(oferta) } : {}), status: stNovo,
      obs: $('neg-obs').value.trim().slice(0, 100), incluir: false, quitada: false });
    salvar(); abrir(false); desenharTudo();
  });

  document.addEventListener('change', e => {
    const c = e.target.closest('[data-neg-incluir]'); if (!c) return;
    const n = lista().find(x => x.id === c.dataset.negIncluir); if (!n) return;
    n.incluir = c.checked; salvar(); desenharTudo();
  });
  document.addEventListener('click', e => {
    const s = e.target.closest('[data-neg-esc]');
    if (s) {
      const n = lista().find(x => x.id === s.dataset.negEsc); if (!n) return;
      n.escolha = +s.dataset.n > 1 ? +s.dataset.n : null; salvar(); desenharTudo(); return;
    }
    const q = e.target.closest('[data-neg-quitei]');
    if (q) {
      const n = lista().find(x => x.id === q.dataset.negQuitei);
      if (n && confirm(`Marcar ${n.credor} como quitada? (Se pagou agora, lance o valor pago como gasto também.)`)) { n.quitada = true; n.incluir = false; salvar(); desenharTudo(); }
      return;
    }
    const a = e.target.closest('[data-neg-apagar]');
    if (a) {
      const n = lista().find(x => x.id === a.dataset.negApagar);
      if (n && confirm(`Apagar ${n.credor} da lista?`)) { dados.negativacoes = lista().filter(x => x.id !== n.id); salvar(); desenharTudo(); }
    }
  });

  // pelo chat: {"negativacoes": [{"id", "credor", "valor", "oferta", "status", "opcoes": [{"n","parcela","total"}], "obs"}]}
  const limparOpcoes = l => (Array.isArray(l) ? l : []).map(o => ({ n: o.n | 0, parcela: r2(Number(o.parcela) || 0), total: r2(Number(o.total) || 0) }))
    .filter(o => o.n >= 2 && o.n <= 72 && o.total > 0);
  window.negativacoesAplicarRemoto = function (remoto, vistos) {
    let n = 0;
    (Array.isArray(remoto.negativacoes) ? remoto.negativacoes : []).forEach(x => {
      if (!x || typeof x.id !== 'string' || vistos.has(x.id) || !(Number(x.valor) > 0)) return;
      vistos.add(x.id); dados.importados.push(x.id);
      lista().push({ id: x.id, credor: String(x.credor || 'dívida').slice(0, 60), valor: r2(Number(x.valor)),
        obs: String(x.obs || '').slice(0, 100), incluir: !!x.incluir, quitada: !!x.quitada, acordo: !!x.acordo,
        status: x.status === 'atrasada' ? 'atrasada' : 'negativada', opcoes: limparOpcoes(x.opcoes),
        ...(Number(x.oferta) > 0 ? { oferta: r2(Number(x.oferta)) } : {}) });
      n++;
    });
    return n;
  };

  const _anterior = desenharTudo;
  desenharTudo = function () { _anterior(); desenhar(); };
  desenhar();
})();
