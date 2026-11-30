// Leilão Oficial — listagem de lotes com filtros laterais (categoria, preço, data) + busca.
// Exibição padrão agrupa por dia de leilão; prioridade: carro > moto > pesado.
(function () {
  'use strict';
  var grid = document.getElementById('lots-grid');
  if (!grid) return;
  grid.innerHTML = '<p class="empty">Carregando lotes…</p>';

  (window.NLStore ? window.NLStore.ready : Promise.resolve()).then(function () {

    function allLots() { return window.NLStore ? window.NLStore.lots() : (window.NL_LOTS || []); }
    function dateOf(lot) { return window.NL_DATEINFO(lot).dm || ''; }
    var state = { cats: [], price: '', date: '', q: '', sort: 'default' };

    var card = window.NLCard;
    var catPriority = { carro: 0, moto: 1, pesado: 2, nautico: 3, imovel: 4, equipamento: 5 };

    function inPrice(p) {
      if (!state.price) return true;
      var parts = state.price.split('-');
      var min = parseInt(parts[0], 10) || 0;
      var max = parts[1] === '' ? Infinity : (parseInt(parts[1], 10) || Infinity);
      return p >= min && p <= max;
    }

    function sortByCatPriority(a, b) {
      var pa = catPriority[a.cat] != null ? catPriority[a.cat] : 99;
      var pb = catPriority[b.cat] != null ? catPriority[b.cat] : 99;
      return pa - pb || a.price - b.price;
    }

    function render() {
      var list = allLots().filter(function (l) {
        var okCat = !state.cats.length || state.cats.indexOf(l.cat) > -1;
        var okQ = !state.q || (l.title + ' ' + l.catLabel).toLowerCase().indexOf(state.q) > -1;
        var okPrice = inPrice(l.price);
        var okDate = !state.date || dateOf(l) === state.date;
        return okCat && okQ && okPrice && okDate;
      });

      if (state.sort === 'price-asc') list.sort(function (a, b) { return a.price - b.price; });
      else if (state.sort === 'price-desc') list.sort(function (a, b) { return b.price - a.price; });
      else if (state.sort === 'name') list.sort(function (a, b) { return a.title.localeCompare(b.title, 'pt-BR'); });
      else list.sort(sortByCatPriority);

      var count = document.getElementById('lots-count');
      if (count) count.textContent = list.length + (list.length === 1 ? ' lote encontrado' : ' lotes encontrados');

      if (!list.length) {
        grid.innerHTML = '<p class="empty">Nenhum lote encontrado para os filtros selecionados.</p>';
        if (window.NLTimers) window.NLTimers.scan();
        return;
      }

      // Agrupar por dia de leilão
      var byDate = {};
      var dateOrder = [];
      list.forEach(function (l) {
        var di = window.NL_DATEINFO(l);
        var key = di.dm || 'sem-data';
        if (!byDate[key]) {
          byDate[key] = { lots: [], info: di };
          dateOrder.push(key);
        }
        byDate[key].lots.push(l);
      });
      dateOrder.sort(function (a, b) {
        return (byDate[a].info.sortKey || 0) - (byDate[b].info.sortKey || 0);
      });

      var INITIAL_CARDS = 20;
      var html = '';
      var cardCount = 0;
      var deferredHtml = '';
      var pastInitial = false;

      dateOrder.forEach(function (key) {
        var group = byDate[key];
        var di = group.info;
        var label = di.weekday ? di.weekday + ', ' + di.date + ' às ' + di.time : key;
        var groupHtml = '<div class="lots-day-group">' +
          '<h2 class="lots-day-group__title">' +
          '<span class="lots-day-group__date">' + label + '</span>' +
          '<span class="lots-day-group__badge">' + group.lots.length + ' lotes</span>' +
          '</h2>' +
          '<div class="lot-grid lot-grid--4">' + group.lots.map(card).join('') + '</div>' +
          '</div>';
        cardCount += group.lots.length;
        if (!pastInitial && cardCount <= INITIAL_CARDS) {
          html += groupHtml;
        } else {
          pastInitial = true;
          deferredHtml += groupHtml;
        }
      });

      grid.innerHTML = html + (deferredHtml ? '<div id="lots-deferred" style="min-height:100px"></div>' : '');
      if (window.NLTimers) window.NLTimers.scan();

      if (deferredHtml) {
        var placeholder = document.getElementById('lots-deferred');
        if (placeholder && 'IntersectionObserver' in window) {
          var obs = new IntersectionObserver(function (entries) {
            if (entries[0].isIntersecting) {
              obs.disconnect();
              placeholder.outerHTML = deferredHtml;
              if (window.NLTimers) window.NLTimers.scan();
            }
          }, { rootMargin: '400px' });
          obs.observe(placeholder);
        } else if (placeholder) {
          placeholder.outerHTML = deferredHtml;
        }
      }
    }

    // Popular datas disponíveis
    var dateSel = document.getElementById('f-date');
    if (dateSel) {
      var seenDates = {};
      var dateList = [];
      allLots().forEach(function (l) {
        var di = window.NL_DATEINFO(l);
        if (di.dm && !seenDates[di.dm]) { seenDates[di.dm] = true; dateList.push(di); }
      });
      dateList.sort(function (a, b) { return a.sortKey - b.sortKey; });
      dateList.forEach(function (di) { var o = document.createElement('option'); o.value = di.dm; o.textContent = di.dm; dateSel.appendChild(o); });
      dateSel.addEventListener('change', function () { state.date = dateSel.value; render(); });
    }

    // Categorias (checkboxes)
    var catBoxes = document.querySelectorAll('[data-f="cat"]');
    catBoxes.forEach(function (cb) {
      cb.addEventListener('change', function () {
        state.cats = Array.prototype.filter.call(catBoxes, function (c) { return c.checked; }).map(function (c) { return c.value; });
        render();
      });
    });

    // Preço
    var priceSel = document.getElementById('f-price');
    if (priceSel) priceSel.addEventListener('change', function () { state.price = priceSel.value; render(); });

    // Ordenação
    var sortSel = document.getElementById('f-sort');
    if (sortSel) sortSel.addEventListener('change', function () { state.sort = sortSel.value; render(); });

    // Busca textual
    var search = document.getElementById('lots-search');
    if (search) {
      search.addEventListener('submit', function (e) { e.preventDefault(); });
      var input = search.querySelector('input');
      input.addEventListener('input', function () { state.q = input.value.trim().toLowerCase(); render(); });
    }

    // Limpar
    var clear = document.getElementById('filters-clear');
    if (clear) clear.addEventListener('click', function () {
      state = { cats: [], price: '', date: '', q: '', sort: 'default' };
      catBoxes.forEach(function (c) { c.checked = false; });
      if (priceSel) priceSel.value = '';
      if (dateSel) dateSel.value = '';
      if (sortSel) sortSel.value = 'default';
      if (search) search.querySelector('input').value = '';
      render();
    });

    // Pré-filtros vindos da URL (?cat= / ?q= / ?date=)
    var params = new URLSearchParams(location.search);
    var pc = params.get('cat');
    if (pc) {
      var cb = document.querySelector('[data-f="cat"][value="' + pc + '"]');
      if (cb) { cb.checked = true; state.cats = [pc]; }
    }
    var pq = params.get('q');
    if (pq && search) { state.q = pq.toLowerCase(); search.querySelector('input').value = pq; }
    var pd = params.get('date');
    if (pd && dateSel) { dateSel.value = pd; state.date = pd; }

    render();
  });
})();
