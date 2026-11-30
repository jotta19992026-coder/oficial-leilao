// Leilão Oficial — página inicial: lotes em destaque + seções por categoria.
(function () {
  'use strict';

  var CAT_LABEL = {
    carro:       { label: 'Veículos',    href: 'lotes.html?cat=carro',       promo: 'Recuperados de bancos e financeiras, com documentação em dia e lances 100% online.' },
    moto:        { label: 'Motos',       href: 'lotes.html?cat=moto',         promo: 'Modelos populares e esportivas, com lance inicial acessível.' },
    imovel:      { label: 'Imóveis',     href: 'lotes.html?cat=imovel',       promo: 'Apartamentos, casas e imóveis comerciais disponíveis para arrematação em dezembro.' },
    pesado:      { label: 'Pesados',     href: 'lotes.html?cat=pesado',       promo: 'Caminhões, vans e implementos prontos para arrematar.' },
    nautico:     { label: 'Náuticos',    href: 'lotes.html?cat=nautico',      promo: 'Barcos e embarcações em leilão com documentação regularizada.' },
    equipamento: { label: 'Equipamentos', href: 'lotes.html?cat=equipamento', promo: 'Máquinas e equipamentos industriais e agrícolas.' }
  };

  (window.NLStore ? window.NLStore.ready : Promise.resolve()).then(function () {
    var lots = window.NLStore ? window.NLStore.lots() : (window.NL_LOTS || []);
    var card = window.NLCard;

    var hideCats = { imovel: true, equipamento: true, nautico: true };
    var homeLots = lots.filter(function (l) { return !hideCats[l.cat]; });

    var byDate = homeLots.slice().sort(function (a, b) {
      return window.NL_DATEINFO(a).sortKey - window.NL_DATEINFO(b).sortKey;
    });

    // Próximos leilões — apenas datas de hoje em diante
    var events = document.getElementById('upcoming-events');
    if (events && window.NL_EVENT_LIST) {
      var hoje = new Date();
      hoje.setHours(0, 0, 0, 0);
      var lotsAgenda = homeLots.filter(function (l) {
        return window.NL_DATEINFO(l).sortKey >= hoje.getTime();
      });
      events.innerHTML = window.NL_EVENT_LIST(lotsAgenda, 4, true) ||
        '<p class="empty">Nenhum leilão programado no momento.</p>';
    }

    // Datas do filtro da home (apenas veículos e motos)
    var dateSel = document.getElementById('finder-date');
    if (dateSel) {
      var seen = {};
      var dates = [];
      homeLots.forEach(function (l) {
        var di = window.NL_DATEINFO(l);
        if (!seen[di.dm]) { seen[di.dm] = true; dates.push(di); }
      });
      dates.sort(function (a, b) { return a.sortKey - b.sortKey; });
      dates.forEach(function (di) {
        var o = document.createElement('option');
        o.value = di.dm;
        o.textContent = di.dm;
        dateSel.appendChild(o);
      });
    }

    // Lotes em destaque — agrupados por dia de leilão
    var grid = document.getElementById('featured-grid');
    if (grid) {
      var catPriority = { carro: 0, moto: 1, pesado: 2 };
      var sorted = byDate.slice().sort(function (a, b) {
        var da = window.NL_DATEINFO(a).sortKey, db = window.NL_DATEINFO(b).sortKey;
        if (da !== db) return da - db;
        var pa = catPriority[a.cat] != null ? catPriority[a.cat] : 99;
        var pb = catPriority[b.cat] != null ? catPriority[b.cat] : 99;
        return pa - pb;
      });
      var dateGroups = {};
      var dateKeys = [];
      sorted.forEach(function (l) {
        var di = window.NL_DATEINFO(l);
        var key = di.dm || 'sem-data';
        if (!dateGroups[key]) { dateGroups[key] = { lots: [], info: di }; dateKeys.push(key); }
        dateGroups[key].lots.push(l);
      });
      var featHtml = '';
      dateKeys.forEach(function (key) {
        var g = dateGroups[key];
        var di = g.info;
        var label = di.weekday ? di.weekday + ', ' + di.date + ' às ' + di.time : key;
        var show = g.lots.slice(0, 12);
        featHtml += '<div class="lots-day-group">' +
          '<h2 class="lots-day-group__title">' +
          '<span class="lots-day-group__date">' + label + '</span>' +
          '<span class="lots-day-group__badge">' + g.lots.length + ' lotes</span>' +
          '</h2>' +
          '<div class="lot-grid lot-grid--4">' + show.map(card).join('') + '</div>';
        if (g.lots.length > 12) {
          featHtml += '<div style="text-align:center;margin-top:1rem">' +
            '<a class="btn btn--ghost" href="lotes.html?date=' + di.dm + '">Ver todos do dia ' + di.dm + ' (' + g.lots.length + ' lotes) →</a></div>';
        }
        featHtml += '</div>';
      });
      grid.innerHTML = featHtml;
    }

    if (window.NLTimers) window.NLTimers.scan();

    // Seções por categoria — carregamento lazy via IntersectionObserver
    var catWrap = document.getElementById('cat-sections');
    if (!catWrap) return;

    var groups = {};
    byDate.forEach(function (l) { (groups[l.cat] = groups[l.cat] || []).push(l); });
    var catPri = { carro: 0, moto: 1, pesado: 2 };
    var catOrder = Object.keys(groups).sort(function (a, b) {
      var pa = catPri[a] != null ? catPri[a] : 99;
      var pb = catPri[b] != null ? catPri[b] : 99;
      return pa - pb || groups[b].length - groups[a].length;
    });

    var placeholders = '';
    var alt = false;
    catOrder.forEach(function (cat) {
      if ((groups[cat] || []).length < 2) return;
      placeholders += '<div class="cat-lazy" data-cat="' + cat + '" data-alt="' + alt + '" style="min-height:200px"></div>';
      alt = !alt;
    });
    catWrap.innerHTML = placeholders;

    function renderCat(el) {
      var cat = el.getAttribute('data-cat');
      var isAlt = el.getAttribute('data-alt') === 'true';
      var items = groups[cat]; if (!items) return;
      var meta = CAT_LABEL[cat] || { label: cat, href: 'lotes.html?cat=' + cat, promo: '' };
      var show = items.slice(0, 18);
      var total = items.length;
      var h = '<section class="section' + (isAlt ? ' section--alt' : '') + '" id="cat-' + cat + '">' +
        '<div class="container"><div class="section__head"><h2>' + meta.label + '</h2>' +
        '<a class="link" href="' + meta.href + '">Ver todos (' + total + ') →</a></div>';
      if (meta.promo) h += '<p class="cat-section__sub">' + meta.promo + '</p>';
      h += '<div class="lot-carousel">' + show.map(card).join('') + '</div>';
      if (total > 18) h += '<div style="text-align:center;margin-top:1rem"><a class="btn btn--ghost" href="' + meta.href + '">Ver mais ' + meta.label.toLowerCase() + ' (' + (total - 18) + ' restantes) →</a></div>';
      h += '</div></section>';
      var temp = document.createElement('div');
      temp.innerHTML = h;
      var sec = temp.firstElementChild;
      el.parentNode.replaceChild(sec, el);
      if (window.NLTimers) window.NLTimers.scan();
    }

    if ('IntersectionObserver' in window) {
      var obs = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { obs.unobserve(e.target); renderCat(e.target); }
        });
      }, { rootMargin: '300px' });
      Array.prototype.forEach.call(catWrap.querySelectorAll('.cat-lazy'), function (el) { obs.observe(el); });
    } else {
      Array.prototype.forEach.call(catWrap.querySelectorAll('.cat-lazy'), renderCat);
    }
  });
})();

// Painel de login/cadastro na página inicial
(function () {
  'use strict';
  var panel = document.getElementById('authpanel');
  if (!panel || !window.NLAuth) return;

  var u = window.NLAuth.current();
  if (u) {
    document.getElementById('authpanel-forms').innerHTML =
      '<div class="authpanel__card authpanel__welcome"><h3>Olá, ' + u.name + '!</h3>' +
      '<p class="muted">Você já está conectado.</p>' +
      '<a class="btn btn--primary btn--block" href="minha-conta.html">Ir para Minha conta</a>' +
      '<a class="btn btn--ghost btn--block" href="#" id="home-logout" style="margin-top:.6rem">Sair</a></div>';
    document.getElementById('home-logout').addEventListener('click', function (e) {
      e.preventDefault(); window.NLAuth.logout().then(function () { location.reload(); });
    });
    return;
  }

  document.getElementById('home-login').addEventListener('submit', function (e) {
    e.preventDefault();
    var m = document.getElementById('hl-msg');
    window.NLAuth.login(document.getElementById('hl-email').value, document.getElementById('hl-pass').value).then(function (r) {
      if (r.ok) location.href = 'minha-conta.html';
      else { m.textContent = r.error; m.className = 'form__msg form__msg--err'; }
    });
  });

  document.getElementById('home-signup').addEventListener('submit', function (e) {
    e.preventDefault();
    var m = document.getElementById('hs-msg');
    window.NLAuth.signup(document.getElementById('hs-name').value, document.getElementById('hs-email').value, document.getElementById('hs-pass').value).then(function (r) {
      if (r.ok && r.needsConfirm) { m.textContent = 'Conta criada! Confirme pelo link enviado ao seu e-mail para entrar.'; m.className = 'form__msg form__msg--ok'; }
      else if (r.ok) location.href = 'minha-conta.html';
      else { m.textContent = r.error; m.className = 'form__msg form__msg--err'; }
    });
  });
})();
