// Leilão Oficial — agenda de leilões montada a partir dos lotes do banco.
// As datas vêm de auction_date/auction_time/ends_at, editáveis no painel admin.
(function () {
  'use strict';
  var box = document.getElementById('agenda-events');
  if (!box) return;

  (window.NLStore ? window.NLStore.ready : Promise.resolve()).then(function () {
    var lots = window.NLStore ? window.NLStore.lots() : (window.NL_LOTS || []);
    var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    var futuros = lots.filter(function (l) {
      return window.NL_DATEINFO(l).sortKey >= hoje.getTime();
    });
    var html = window.NL_EVENT_LIST ? window.NL_EVENT_LIST(futuros, 0, false) : '';
    box.innerHTML = html || '<p class="empty">Nenhum leilão cadastrado no momento.</p>';
  });
})();
