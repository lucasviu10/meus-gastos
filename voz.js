// Comando de voz: toque no 🎤 e fale "45 reais no mercado" ou "quanto eu gastei?".
'use strict';
(function () {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const botao = document.getElementById('btn-voz');
  if (!SR) return; // navegador sem voz: o botão continua escondido
  botao.hidden = false;

  const preview = document.getElementById('preview');
  let rec = null, ouvindo = false;

  function falar(texto) {
    try {
      const u = new SpeechSynthesisUtterance(texto);
      u.lang = 'pt-BR';
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    } catch (e) { /* sem voz de saída, tudo bem */ }
  }
  const reais = v => brl(v).replace('R$', '').trim() + ' reais';

  // "gastei 23 reais e 50 no uber" -> "23,50 no uber"
  function limparFala(t) {
    return (' ' + t.toLowerCase() + ' ')
      .replace(/\s(gastei|paguei|foi|foram|deu|coloca|anota|lança|lanca)\s/g, ' ')
      .replace(/(\d+)\s*(?:reais|real|conto|contos)?\s+e\s+(\d{1,2})\s*(?:centavos?)?(?=\s)/g, '$1,$2')
      .replace(/\s(reais|real|contos|conto|pila|centavos)(?=\s)/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function abrirAba(nome) {
    const b = document.querySelector(`.abas button[data-tab="${nome}"]`);
    if (b) b.click();
  }

  function resumoFalado() {
    const km = chaveMes(new Date());
    const total = dados.gastos.filter(g => g.data.startsWith(km)).reduce((s, g) => s + g.valor, 0);
    let t = `Este mês você gastou ${reais(total)}.`;
    if (dados.orcamento > 0) {
      const resta = dados.orcamento - total;
      t += resta >= 0 ? ` Ainda pode gastar ${reais(resta)}.` : ` Passou do limite em ${reais(-resta)}.`;
    }
    return t;
  }

  function processar(fala) {
    const texto = limparFala(fala);
    const sa = semAcento(texto);

    if (!/\d/.test(texto)) {
      if (/quanto|resumo|painel|saldo|sobra|limite/.test(sa)) {
        abrirAba('painel');
        falar(resumoFalado());
        return;
      }
      if (/assistente|gargalo|dica|ajuda|analise/.test(sa)) {
        abrirAba('assistente');
        const primeiro = document.querySelector('#ia-gargalos li b');
        falar(primeiro ? `Seu principal ponto agora: ${primeiro.textContent}.` : 'Abri sua assistente.');
        return;
      }
      preview.textContent = `Ouvi "${fala}", mas faltou o valor. Fale assim: 45 reais no mercado.`;
      falar('Faltou o valor. Fale, por exemplo: 45 reais no mercado.');
      return;
    }

    abrirAba('lancar');
    // vários itens numa frase: "uma pizza de 50 e um sorvete de 30" -> dois gastos
    if (!/(^|\s)(recebi|entrou|caiu|ganhei)(\s|$)|vai entrar|a receber|falta entrar/.test(sa)) {
      const itens = dividirItens(texto);
      if (itens.length >= 2) { lancarVarios(itens); return; }
    }
    // entrada de dinheiro ("recebi 745 do décimo") segue como foi dita; gasto sai no padrão "O que é + valor"
    const ehEntradaFalada = /(^|\s)(recebi|entrou|caiu|ganhei)(\s|$)|vai entrar|a receber|falta entrar/.test(sa);
    if (ehEntradaFalada) {
      entrada.value = texto;
    } else {
      const r = interpretar(texto);
      if (!(r.valor > 0)) { preview.textContent = `Ouvi "${fala}", mas faltou o valor.`; return; }
      const hoje = isoDia(new Date());
      const data = r.data !== hoje ? ' ' + r.data.slice(8) + '/' + r.data.slice(5, 7) : '';
      entrada.value = `${r.descricao || CAT[r.categoria].nome} ${String(r.valor).replace('.', ',')}${data}`;
      catEscolhida = r.categoria; // a categoria certa vai junto, mesmo que tenha sido dita ("na saúde")
    }
    atualizarPreview();
    if (!document.getElementById('btn-salvar').disabled) {
      document.getElementById('form-gasto').requestSubmit();
      const t = document.getElementById('toast-text').textContent.replace('✓', '').trim();
      falar('Anotado: ' + t.replace(/R\$\s?([\d.,]+)/, (_, v) => reais(valorDeTexto(v))));
    }
  }

  // Separa os itens pelos valores. Se a frase começa pelo item ("pizza de 50, sorvete de 30"),
  // cada valor fica com o texto de antes; se começa pelo valor ("50 de pizza e 30 de sorvete"), com o de depois.
  const VALOR = /(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)/gi;
  function dividirItens(texto) {
    let data = '';
    const t = texto.replace(/(^|\s)(anteontem|ontem|hoje)(?=\s|$)/i, (m, a, d) => { data = ' ' + d; return ' '; })
      .replace(/(^|\s)(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)(?=\s|$)/, (m, a, d) => { data = ' ' + d; return ' '; });
    const valores = [...t.matchAll(VALOR)];
    if (valores.length < 2) return [];
    const partes = []; let ini = 0;
    valores.forEach(m => { partes.push(t.slice(ini, m.index)); ini = m.index + m[0].length; });
    partes.push(t.slice(ini));
    const util = x => interpretar('1 ' + x).descricao.trim().length > 0;
    const antes = util(partes[0]);
    return valores.map((m, i) => {
      const desc = antes ? partes[i] : partes[i + 1];
      const r = interpretar(`${desc} ${m[1]}${data}`);
      return r.valor > 0 ? r : null;
    }).filter(Boolean);
  }
  let desfazerVoz = null;
  function lancarVarios(itens) {
    const ids = [];
    itens.forEach(r => {
      const g = adicionar(`${r.descricao || CAT[r.categoria].nome} ${String(r.valor).replace('.', ',')} ${r.data.slice(8)}/${r.data.slice(5, 7)}`, r.categoria);
      if (g) ids.push(g.id);
    });
    salvar(); desenharTudo();
    const lancados = dados.gastos.filter(g => ids.includes(g.id));
    preview.innerHTML = lancados.map(g => `✓ <strong>${escapar(g.descricao)}</strong> — ${brl(g.valor)} · ${CAT[g.categoria].nome}`).join('<br>');
    ultimoId = null; desfazerVoz = ids;
    const total = lancados.reduce((t, g) => t + g.valor, 0);
    document.getElementById('toast-text').textContent = `✓ ${lancados.length} gastos lançados: ${brl(total)}`;
    document.getElementById('toast-undo').hidden = false; document.getElementById('toast').hidden = false;
    setTimeout(() => { document.getElementById('toast').hidden = true; desfazerVoz = null; }, 7000);
    falar(`Anotados ${lancados.length} gastos: ` + lancados.map(g => `${g.descricao}, ${reais(g.valor)}`).join('; '));
  }
  document.getElementById('toast-undo').addEventListener('click', () => {
    if (!desfazerVoz) return;
    dados.gastos = dados.gastos.filter(g => !desfazerVoz.includes(g.id));
    desfazerVoz = null; salvar(); desenharTudo(); preview.textContent = 'Lançamentos desfeitos.';
  });

  function parar() {
    ouvindo = false;
    botao.classList.remove('ouvindo');
    botao.innerHTML = icone('mic', 24);
  }

  botao.addEventListener('click', () => {
    if (ouvindo) { rec && rec.stop(); return; }
    rec = new SR();
    rec.lang = 'pt-BR';
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    let final = '';
    rec.onresult = e => {
      let parcial = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) final += e.results[i][0].transcript;
        else parcial += e.results[i][0].transcript;
      }
      preview.textContent = '🎤 ' + (final || parcial);
    };
    rec.onerror = e => {
      parar();
      preview.textContent = e.error === 'not-allowed' || e.error === 'service-not-allowed'
        ? 'Libere o microfone: toque no cadeado ao lado do endereço ou nas permissões do app.'
        : e.error === 'no-speech' ? 'Não ouvi nada. Toque no 🎤 e fale de novo.'
        : 'A voz falhou. Verifique a internet e tente de novo.';
    };
    rec.onend = () => { parar(); if (final.trim()) processar(final.trim()); };
    try {
      rec.start();
      ouvindo = true;
      botao.classList.add('ouvindo');
      botao.innerHTML = icone('parar', 22);
      preview.textContent = 'Ouvindo… fale: "45 reais no mercado"';
    } catch (e) { parar(); }
  });

  // deixa a função de limpeza visível para testes
  window.__limparFala = limparFala;
  window.__processarFala = processar;
  window.__dividirItens = dividirItens;
})();
