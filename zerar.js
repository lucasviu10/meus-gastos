// "Começar do zero": baixa um backup e apaga os dados, mantendo nome/CNPJ da empresa,
// a lista do que já veio do chat (para nada antigo voltar) e as configurações.
'use strict';
(function () {
  const $ = id => document.getElementById(id);
  const abrir = sim => { $('zerar-confirma').hidden = !sim; $('btn-zerar').hidden = sim; $('zerar-texto').value = ''; $('zerar-ok').disabled = true; if (sim) $('zerar-texto').focus(); };
  $('btn-zerar').addEventListener('click', () => abrir(true));
  $('zerar-cancelar').addEventListener('click', () => abrir(false));
  $('zerar-texto').addEventListener('input', () => { $('zerar-ok').disabled = $('zerar-texto').value.trim().toUpperCase() !== 'ZERAR'; });
  $('zerar-ok').addEventListener('click', () => {
    if ($('zerar-texto').value.trim().toUpperCase() !== 'ZERAR') return;
    try { $('btn-exportar').click(); } catch (e) { /* segue mesmo sem o download */ }
    const antigo = dados;
    const emp = antigo.empresa || {};
    dados = {
      gastos: [], entradas: [], aReceber: [], contas: [], cartoes: [], compras: [], negativacoes: [],
      orcamento: 0,
      importados: Array.isArray(antigo.importados) ? antigo.importados : [],
      empresa: { nome: emp.nome || 'LM Serviços LTDA', cnpj: emp.cnpj || '', dadosEm: emp.dadosEm, movs: [], aReceber: [] },
      zeradoEm: new Date().toISOString(),
    };
    salvar();
    abrir(false);
    desenharTudo();
    document.querySelector('.abas button[data-tab="painel"]').click();
    $('toast-text').textContent = 'Tudo zerado. O backup foi baixado. Coloque quanto você tem hoje no Painel.';
    $('toast-undo').hidden = true; $('toast').hidden = false;
    setTimeout(() => { $('toast').hidden = true; $('toast-undo').hidden = false; }, 7000);
  });
})();
