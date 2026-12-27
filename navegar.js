// Botão "voltar" do celular: de qualquer tela volta para Lançar (o menu principal).
// Em Lançar, voltar fecha o app normalmente.
'use strict';
(function () {
  const abaAtual = () => (document.querySelector('.abas button.ativa') || {}).dataset?.tab || 'lancar';
  const rx = document.getElementById('raiox');
  const rxAberto = () => rx && !rx.hidden;
  let ignorar = false;

  // marca que saímos do menu principal (cria um passo no histórico, uma vez só)
  function marcar() { if (!(history.state && history.state.sub)) history.pushState({ sub: 1 }, ''); }
  function desmarcar() { if (history.state && history.state.sub) { ignorar = true; history.back(); } }

  function irLancar() {
    const b = document.querySelector('.abas button[data-tab="lancar"]');
    if (b && abaAtual() !== 'lancar') { ignorar = true; b.click(); ignorar = false; }
    window.scrollTo(0, 0);
  }

  document.querySelectorAll('.abas button').forEach(b => b.addEventListener('click', () => {
    if (ignorar) return;
    if (b.dataset.tab === 'lancar') { if (!rxAberto()) desmarcar(); }
    else marcar();
  }));
  // atalhos que trocam de tela por dentro (Ajustes, Dívidas, Empresa, gargalos)
  ['btn-ajustes', 'btn-ir-dividas', 'btn-ir-empresa', 'btn-ir-assistente'].forEach(id => {
    const el = document.getElementById(id); if (el) el.addEventListener('click', marcar);
  });
  if (rx) new MutationObserver(() => { if (rxAberto()) marcar(); }).observe(rx, { attributes: true, attributeFilter: ['hidden'] });
  // fechar o Raio-X no ✕ sem sobrar passo no histórico quando estamos em Lançar
  const fechar = document.getElementById('rx-fechar');
  if (fechar) fechar.addEventListener('click', () => { if (abaAtual() === 'lancar') desmarcar(); });

  window.addEventListener('popstate', () => {
    if (ignorar) { ignorar = false; return; }
    if (rxAberto()) { // primeiro fecha o Raio-X
      document.getElementById('rx-fechar').click();
      if (abaAtual() !== 'lancar') marcar();
      return;
    }
    irLancar();
  });
})();
