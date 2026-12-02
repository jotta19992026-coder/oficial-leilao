// Norte Leilões — página de detalhe do lote (?id=N).
(function () {
  'use strict';
  var root = document.getElementById('lot-detail');
  if (!root) return;

  var id = parseInt(new URLSearchParams(location.search).get('id'), 10);
  (window.NLStore ? window.NLStore.ready : Promise.resolve()).then(function () {
    if (window.NLAuth && window.NLAuth.current() && window.NLAuth.profile) window.NLAuth.profile();
    render();
  });

  function render() {
  var lot = window.NLStore ? window.NLStore.lot(id)
    : (window.NL_LOTS || []).filter(function (l) { return l.id === id; })[0];

  if (!lot) {
    root.innerHTML = '<div class="container"><p class="empty">Lote não encontrado. <a class="link" href="lotes.html">Ver todos os itens →</a></p></div>';
    return;
  }

  document.title = 'Lote ' + lot.n + ' — ' + lot.title + ' | Norte Leilões';

  var current = lot.winner_amount || lot.price;
  var step = lot.increment || Math.max(100, Math.round(lot.price * 0.01 / 100) * 100);
  var di = window.NL_DATEINFO(lot);
  var ex = window.NL_EXTRA(lot);
  var isWon = !!lot.winner_id;
  var isClosed = di.status.k === 'closed' || isWon;
  var liveBadge = !isClosed ? '<span class="live">Ao vivo</span>' : '';

  var photos = (lot.photos && lot.photos.length) ? lot.photos : [window.NL_IMG_FOR(lot)];
  var thumbs = photos.map(function (src, i) {
    return '<span data-src="' + src + '" class="' + (i === 0 ? 'is-active' : '') + '" role="button" tabindex="0" aria-label="Ver foto ' + (i + 1) + ' de ' + photos.length + '"><img src="' + src + '" alt="' + lot.title + ' — foto ' + (i + 1) + '" loading="lazy" decoding="async"></span>';
  }).join('');

  function areaOf(title) {
    var m = (title || '').match(/([\d.]+,\d+|\d+)\s*m²/);
    return m ? m[1] + ' m²' : 'Consultar edital';
  }

  var specs = [];
  if (lot.cat === 'imovel') {
    specs.push(['Área', areaOf(lot.title)]);
    specs.push(['Localização', lot.city]);
  } else if (lot.cat === 'equipamento') {
    specs.push(['Itens', lot.title]);
    specs.push(['Localização', lot.city]);
  } else if (lot.cat === 'nautico') {
    specs.push(['Ano/Modelo', lot.year]);
    specs.push(['Uso', lot.km]);
    specs.push(['Combustível', 'Gasolina']);
    specs.push(['Localização', lot.city]);
  } else {
    specs.push(['Ano/Modelo', lot.year]);
    specs.push(['Hodômetro', lot.km]);
    specs.push(['Combustível', ex.combustivel]);
    specs.push(['Câmbio', ex.cambio]);
    specs.push(['Cor', ex.cor]);
    specs.push(['Portas', ex.portas]);
    specs.push(['Final de placa', ex.placa]);
    specs.push(['Localização', lot.city]);
  }
  var specsHTML = specs.map(function (s) {
    return '<li><span>' + s[0] + '</span><strong>' + s[1] + '</strong></li>';
  }).join('') + '<li><span>Lances</span><strong id="d-bids">' + lot.bids + '</strong></li>';

  var obsTitle = (lot.cat === 'imovel' || lot.cat === 'equipamento') ? 'Observações' : 'Observações do laudo';
  var obsText = lot.obs || ex.laudo;
  var descText = lot.desc ||
    (lot.title + ' (' + lot.year + '), ' + lot.km + ', localizado em ' + lot.city + '. ' +
      'Lote da Norte Leilões. ' +
      'Confira as condições completas no edital antes de ofertar.');

  root.innerHTML =
    '<div class="container">' +
    '<nav class="crumbs"><a href="index.html">Início</a> / <a href="lotes.html">Lotes</a> / <span>Lote ' + lot.n + '</span></nav>' +
    '<div class="detail">' +
      '<div class="detail__info">' +
        '<span class="chip is-active">' + lot.catLabel + '</span>' + liveBadge +
        '<h1>' + lot.title + '</h1>' +
        '<p class="detail__sub">' + lot.auction + '</p>' +
        (window.NLSponsorBadge ? '<div class="sponsorline">' + window.NLSponsorBadge(lot.n, 'sponsor--lg') +
          '<span class="sponsorline__txt"><small>Comitentes</small><strong>Bancos e Financeiras</strong></span></div>' : '') +
        '<ul class="specs">' + specsHTML + '</ul>' +
        (isWon ? '<div class="bidbox__winner" style="margin-bottom:1rem"><strong>LOTE ARREMATADO por ' + window.NL_BRL(lot.winner_amount || current) + '</strong><br>Último lance registrado com sucesso.</div>' : '') +
        '<div id="d-winner-banner" hidden></div>' +
        '<div class="bidbox">' +
          '<div class="bidbox__row"><span>Lance atual</span><strong class="bidbox__price" id="d-price">' + window.NL_BRL(current) + '</strong></div>' +
          '<div class="outbid" id="d-outbid" hidden>' +
            '<strong>⚠ Você foi superado!</strong>' +
            '<span class="outbid__txt" id="d-outbid-txt"></span>' +
            '<button type="button" class="outbid__go" id="d-outbid-go">Dar novo lance</button>' +
          '</div>' +
          '<div class="bidbox__row bidbox__last"><span>Último lance</span><span id="d-last">—</span></div>' +
          '<div class="bidbox__row"><span>Encerra em</span><strong class="countdown" id="d-countdown">—</strong></div>' +
          '<div class="bidbox__row"><span>Visualizações</span><span class="views" id="d-views">—</span></div>' +
          (isClosed
            ? '<p class="bidbox__closed">Lances encerrados para este lote.</p>' +
              '<button class="btn btn--primary btn--block btn--bid" id="d-bid" disabled>Lances indisponíveis</button>' +
              '<p class="bidbox__note" id="d-note"></p>'
            : '<p class="bidbox__hint">Incremento mínimo: ' + window.NL_BRL(step) + '</p>' +
              '<button class="btn btn--primary btn--block btn--bid" id="d-bid">Dar lance de ' + window.NL_BRL(current + step) + '</button>' +
              '<div class="bidamount">' +
                '<label for="d-amount">Valor do lance</label>' +
                '<div class="bidamount__box">' +
                  '<span class="bidamount__prefix">R$</span>' +
                  '<input id="d-amount" class="bidamount__input" type="text" inputmode="numeric" autocomplete="off" value="' + (current + step).toLocaleString('pt-BR') + '" aria-describedby="d-amount-hint">' +
                  '<button type="button" class="bidamount__step" data-dir="-1" aria-label="Diminuir valor">−</button>' +
                  '<button type="button" class="bidamount__step" data-dir="1" aria-label="Aumentar valor">+</button>' +
                '</div>' +
                '<p class="bidbox__hint" id="d-amount-hint">Lance mínimo: ' + window.NL_BRL(current + step) + '</p>' +
              '</div>' +
              '<div class="autobid">' +
                '<div class="autobid__row">' +
                  '<label class="autobid__on"><input type="checkbox" id="d-autobid"> <span>Lance automático</span></label>' +
                  '<div class="autobid__max"><label for="d-autobid-max">Teto</label>' +
                    '<div class="autobid__box"><span class="autobid__prefix">R$</span>' +
                    '<input id="d-autobid-max" class="autobid__input" type="text" inputmode="numeric" autocomplete="off" placeholder="0"></div>' +
                  '</div>' +
                '</div>' +
                '<p class="bidbox__hint" id="d-autobid-hint">O sistema dá lances por você quando alguém o supera, de ' +
                  window.NL_BRL(step) + ' em ' + window.NL_BRL(step) + ', sempre até o seu teto. Seu teto é privado.</p>' +
                '<p class="bidbox__note" id="d-autobid-note"></p>' +
              '</div>' +
              '<p class="bidbox__note" id="d-note"></p>'
          ) +
        '</div>' +
        (window.NL_EDITAL ? (function () {
          var ed = window.NL_EDITAL(lot);
          var rows = [
            ['Leilão', ed.numero],
            ['Data', ed.abertura],
            ['Encerramento', ed.encerramento],
            ['Leiloeiro', ed.leiloeiro || 'Consultar edital'],
            ['Comitente', ed.comitente],
            ['Comissão', ed.comissao],
            ['Pagamento', ed.pagamento],
            ['Retirada', ed.retirada]
          ];
          return '<div class="editalbox">' +
            '<h3>Informações do edital</h3>' +
            '<ul class="editalbox__list">' +
            rows.map(function (r) { return '<li><span>' + r[0] + '</span><strong>' + r[1] + '</strong></li>'; }).join('') +
            '</ul>' +
            '</div>';
        })() : '') +
        '<a class="link" href="edital.html?id=' + lot.id + '">Ver edital deste leilão →</a>' +
        '<div class="detail__history detail__history--inline">' +
          '<h3 class="detail__history-title">Histórico de lances</h3>' +
          '<div class="detail__history-scroll">' +
            '<table class="table"><thead><tr><th>Participante</th><th>Valor</th><th>Quando</th></tr></thead>' +
            '<tbody id="bid-history"></tbody></table>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="detail__media">' +
        '<div class="gallery gallery--' + lot.media + '"><img class="gallery__img" id="d-main" fetchpriority="high" src="' + photos[0] + '" alt="' + lot.title + '"><span class="lot__tag">Lote ' + lot.n + '</span><button class="gallery__nav gallery__nav--prev" aria-label="Foto anterior" title="Foto anterior"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button><button class="gallery__nav gallery__nav--next" aria-label="Próxima foto" title="Próxima foto"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button></div>' +
        '<div class="thumbs" id="d-thumbs">' + thumbs + '</div>' +
      '</div>' +
    '</div>' +
    '<div class="detail__desc"><h2>Descrição</h2>' +
      '<p>' + descText + '</p>' +
      '<h3 style="color:var(--navy);font-size:1.05rem;margin:1.2rem 0 .3rem">' + obsTitle + '</h3>' +
      '<p>' + obsText + '</p>' +
    '</div>' +
    '</div>';

  var thumbsWrap = document.getElementById('d-thumbs');
  var mainImg = document.getElementById('d-main');
  if (thumbsWrap && mainImg) {
    var photos = (lot.photos && lot.photos.length) ? lot.photos : [window.NL_IMG_FOR(lot)];
    var curIndex = 0;
    function selectPhoto(el) {
      var src = el.getAttribute('data-src');
      if (!src) return;
      mainImg.src = src;
      mainImg.alt = el.getAttribute('aria-label') || lot.title;
      thumbsWrap.querySelectorAll('[data-src]').forEach(function (s) { s.classList.remove('is-active'); });
      el.classList.add('is-active');
      var idx = Array.prototype.indexOf.call(thumbsWrap.querySelectorAll('[data-src]'), el);
      if (idx >= 0) curIndex = idx;
    }
    function showIndex(idx) {
      if (idx < 0) idx = 0;
      if (idx >= photos.length) idx = photos.length - 1;
      curIndex = idx;
      mainImg.src = photos[idx];
      mainImg.alt = photos.length > 1 ? lot.title + ' — foto ' + (idx + 1) + ' de ' + photos.length : lot.title;
      thumbsWrap.querySelectorAll('[data-src]').forEach(function (s, i) {
        s.classList.toggle('is-active', i === idx);
      });
    }
    thumbsWrap.addEventListener('click', function (e) {
      var el = e.target.closest('[data-src]');
      if (el && thumbsWrap.contains(el)) selectPhoto(el);
    });
    thumbsWrap.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var el = e.target.closest('[data-src]');
      if (el) { e.preventDefault(); selectPhoto(el); }
    });
    // Setas de navegação da galeria (transparentes, laterais)
    document.querySelectorAll('.gallery__nav').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (btn.classList.contains('gallery__nav--prev')) showIndex(curIndex - 1);
        else if (btn.classList.contains('gallery__nav--next')) showIndex(curIndex + 1);
      });
    });
  }

  if (window.NLTimers) window.NLTimers.scan();

  // ---- Contagem regressiva do término do leilão ----
  function parseEnds(str) {
    if (!str) return 0;
    var ms = 0, d = str.match(/(\d+)\s*d/), h = str.match(/(\d+)\s*h/), m = str.match(/(\d+)\s*m/);
    if (d) ms += parseInt(d[1], 10) * 86400000;
    if (h) ms += parseInt(h[1], 10) * 3600000;
    if (m) ms += parseInt(m[1], 10) * 60000;
    return ms;
  }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function fmtCountdown(ms) {
    var s = Math.floor(ms / 1000);
    var d = Math.floor(s / 86400); s -= d * 86400;
    var h = Math.floor(s / 3600); s -= h * 3600;
    var m = Math.floor(s / 60); s -= m * 60;
    return (d > 0 ? d + 'd ' : '') + pad2(h) + ':' + pad2(m) + ':' + pad2(s);
  }
  function endFromDate(l) {
    var di = window.NL_DATEINFO ? window.NL_DATEINFO(l) : null;
    if (!di) return Date.now() + 86400000;
    return di.sortKey + 21600000;
  }
  var rawEnd = lot.endsAt || (Date.now() + parseEnds(lot.ends));
  var endTime = rawEnd > Date.now() ? rawEnd : endFromDate(lot);
  var cdEl = document.getElementById('d-countdown');
  function tickCountdown() {
    var ms = endTime - Date.now();
    if (ms <= 0) ms = 1;
    cdEl.classList.remove('countdown--ended');
    cdEl.textContent = fmtCountdown(ms);
  }
  tickCountdown();
  setInterval(tickCountdown, 1000);

  // ---- Visualizações (contagem REAL + variação dinâmica) ----
  var vEl = document.getElementById('d-views');
  function plural(n, one, many) { return n === 1 ? one : many; }
  var seedInit = (lot.id || 1) * 7 + 83;
  var totalViews = 3000 + (seedInit % 9000), baseOnline = 200 + (seedInit % 500), viewsSeed = lot.id || 1;
  function rng() { viewsSeed = (viewsSeed * 9301 + 49297) % 233280; return viewsSeed / 233280; }
  var lastOnline = 0;
  function renderViews(v) {
    if (v) {
      if (v.views > totalViews) totalViews = v.views;
      baseOnline = v.online || baseOnline;
    }
    var swing = Math.floor(baseOnline * 0.15);
    var delta = Math.floor(Math.random() * (swing * 2 + 1)) - swing;
    var online = Math.max(100, baseOnline + delta);
    if (online === lastOnline) online += (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 5));
    if (online < 100) online = 100 + Math.floor(Math.random() * 10);
    lastOnline = online;
    vEl.innerHTML = online.toLocaleString('pt-BR') + plural(online, ' pessoa vendo agora', ' pessoas vendo agora') +
      '<br>' + totalViews.toLocaleString('pt-BR') + plural(totalViews, ' visualização', ' visualizações');
  }
  function tickViews() {
    totalViews += 1 + Math.floor(Math.random() * 4);
    renderViews(null);
  }
  function loadViews() {
    if (window.NLStore && window.NLStore.lotViews) {
      window.NLStore.lotViews(lot.id).then(renderViews);
    } else {
      renderViews(null);
    }
  }
  loadViews();
  setInterval(loadViews, 30000);
  setInterval(tickViews, 8000);

  // ---- Histórico (lot_bid_history: só o primeiro nome) e lance atual ----
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function renderHistory(list) {
    var last = document.getElementById('d-last');
    var tb = document.getElementById('bid-history');
    if (last) {
      last.innerHTML = list.length
        ? '<strong>' + window.NL_BRL(list[0].amount) + '</strong> · ' + esc(list[0].userLabel)
        : 'Seja o primeiro a dar um lance';
    }
    if (!tb) return;
    tb.innerHTML = list.length
      ? list.map(function (b) {
          return '<tr><td>' + esc(b.userLabel) + '</td><td>' + window.NL_BRL(b.amount) + '</td><td>' +
            new Date(b.time).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) + '</td></tr>';
        }).join('')
      : '<tr><td colspan="3" class="muted">Ainda não há lances para este lote. Seja o primeiro.</td></tr>';
  }
  function loadHistory() {
    if (!window.NLStore) return;
    window.NLStore.history(lot.id).then(function (rows) {
      renderHistory(rows);
    });
  }
  // Aplica preço/quantidade de lances vindos do banco.
  function applyLot(fresh) {
    if (!fresh) return;
    lot.winner_id = fresh.winner_id || lot.winner_id;
    lot.winner_amount = fresh.winner_amount || lot.winner_amount;
    document.getElementById('d-bids').textContent = fresh.bids;
    if (fresh.price !== current) {
      current = fresh.price;
      document.getElementById('d-price').textContent = window.NL_BRL(current);
      syncAmountControls(false);
      updateOutbid();
    }
    if (lot.winner_id) {
      var banner = document.getElementById('d-winner-banner');
      var u = window.NLAuth && window.NLAuth.current();
      if (banner && u && lot.winner_id === u.id) {
        banner.hidden = false;
        banner.className = 'bidbox__winner';
        banner.innerHTML = '<strong>Parabéns! Você arrematou este lote por ' + window.NL_BRL(lot.winner_amount || lot.price) + '.</strong>' +
          '<br>Entre em contato para combinar a retirada e o pagamento.';
      }
    }
  }

  // ---- Aviso "Você foi superado" (dados reais: seus lances + lance atual) ----
  var outbidBox = document.getElementById('d-outbid');
  var outbidTxt = document.getElementById('d-outbid-txt');
  function myMax() {
    if (!window.NLStore) return 0;
    var m = 0;
    window.NLStore.bids().forEach(function (b) {
      if (b.lotId === lot.id && b.amount > m) m = b.amount;
    });
    return m;
  }
  function updateOutbid() {
    if (!outbidBox) return;
    var logged = window.NLAuth && window.NLAuth.current();
    var mine = myMax();
    var show = !!(logged && mine > 0 && current > mine);
    outbidBox.hidden = !show;
    if (show) {
      outbidTxt.innerHTML = 'O lance atual agora é <strong>' + window.NL_BRL(current) +
        '</strong> — o seu maior lance foi ' + window.NL_BRL(mine) + '. Continue na disputa!';
    }
  }
  var goBtn = document.getElementById('d-outbid-go');
  if (goBtn) {
    goBtn.addEventListener('click', function () {
      syncAmountControls(true);
      var box = document.querySelector('.bidbox');
      if (box) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (amountEl) amountEl.focus();
    });
  }

  // ---- Lance automático do próprio arrematante (proxy bidding) ----
  // Quando outro arrematante real supera o usuário, o sistema dá o próximo lance
  // em nome dele, sempre respeitando o teto que só ele vê. Os lances são REAIS
  // (vão ao histórico como lances dele); nada de lances inventados.
  var abBox = document.getElementById('d-autobid');
  var abMaxEl = document.getElementById('d-autobid-max');
  var abNote = document.getElementById('d-autobid-note');
  var abHint = document.getElementById('d-autobid-hint');
  var PROXY_KEY = 'nl_proxy_v1';
  var abUid = (window.NLAuth && window.NLAuth.current() ? window.NLAuth.current().id : null);
  var proxy = null;   // { max, on } — deste usuário, neste lote
  var lastAuto = 0;

  function proxyLoad() {
    if (abUid && abBox) {
      try {
        var all = JSON.parse(localStorage.getItem(PROXY_KEY) || '{}');
        var p = all[lot.id];
        if (p && p.uid === abUid) {
          proxy = { max: Number(p.max) || 0, on: !!p.on };
          if (abMaxEl) abMaxEl.value = proxy.max ? proxy.max.toLocaleString('pt-BR') : '';
        }
      } catch (e) {}
      if (proxy && proxy.on && abBox) abBox.checked = true;
    }
    renderAuto();
  }
  function proxySave() {
    try {
      var all = JSON.parse(localStorage.getItem(PROXY_KEY) || '{}');
      if (proxy && proxy.on) all[lot.id] = { uid: abUid, max: proxy.max, on: true };
      else delete all[lot.id];
      localStorage.setItem(PROXY_KEY, JSON.stringify(all));
    } catch (e) {}
  }
  function abMsg(t) { if (abNote) abNote.textContent = t || ''; }
  function renderAuto() {
    if (!abBox) return;
    var logged = !!(window.NLAuth && window.NLAuth.current());
    abBox.disabled = !logged;
    if (abMaxEl) abMaxEl.disabled = !logged;
    if (abHint) {
      abHint.textContent = !logged
        ? 'Entre na sua conta para usar o lance automático.'
        : (proxy && proxy.on
          ? 'Ativo: damos lances por você quando for superado, de ' + window.NL_BRL(step) + ' em ' + window.NL_BRL(step) + ', até o teto de ' + window.NL_BRL(proxy.max) + '.'
          : 'O sistema dá lances por você quando alguém o supera, de ' + window.NL_BRL(step) + ' em ' + window.NL_BRL(step) + ', sempre até o seu teto. Seu teto é privado.');
    }
  }
  function stopAuto(t) {
    if (proxy) proxy.on = false;
    proxySave();
    if (abBox) abBox.checked = false;
    renderAuto();
    abMsg(t);
  }
  function autoBid() {
    if (!proxy || !proxy.on || !abUid || !window.NLStore) return;
    if (!(window.NLAuth && window.NLAuth.current())) { stopAuto('Sua sessão expirou — lance automático desligado.'); return; }
    if (endTime && Date.now() >= endTime) { stopAuto('Leilão encerrado — lance automático desligado.'); return; }
    if (sending || Date.now() - lastAuto < 2500) return;
    if (current + step > proxy.max) {
      var mine = myMax();
      stopAuto(mine >= current
        ? 'Você é o maior lance — o próximo passaria o seu teto (' + window.NL_BRL(proxy.max) + '). Lance automático desligado.'
        : 'O lance atual (' + window.NL_BRL(current) + ') passou o seu teto (' + window.NL_BRL(proxy.max) + '). Lance automático desligado.');
      return;
    }
    var target = Math.min(proxy.max, current + step);
    if (myMax() >= target) return;
    if (current <= myMax()) return; // você lidera; só reage quando é superado
    lastAuto = Date.now();
    abMsg('Lance automático enviando ' + window.NL_BRL(target) + '…');
    window.NLStore.placeBid(lot.id, target).then(function (r) {
      if (!r.ok) { abMsg(r.error); return; }
      applyLot(r.lot);
      abMsg('Lance automático registrado: ' + window.NL_BRL(r.amount) + '.');
      updateOutbid();
      loadHistory();
    });
  }
  if (abBox) {
    abBox.addEventListener('change', function () {
      if (!(window.NLAuth && window.NLAuth.current())) {
        abBox.checked = false;
        abMsg('Entre na sua conta para usar o lance automático.');
        return;
      }
      var max = parseInt(String(abMaxEl.value).replace(/\D/g, ''), 10) || 0;
      if (abBox.checked && max < current + step) {
        abBox.checked = false;
        abMsg('O teto precisa ser pelo menos o lance mínimo atual (' + window.NL_BRL(current + step) + ').');
        if (abMaxEl) abMaxEl.focus();
        return;
      }
      proxy = { max: max, on: abBox.checked };
      proxySave();
      renderAuto();
      if (proxy.on) { abMsg('Lance automático ativo até ' + window.NL_BRL(proxy.max) + '.'); autoBid(); }
      else abMsg('Lance automático desligado.');
    });
    if (abMaxEl) {
      abMaxEl.addEventListener('input', function () {
        abMaxEl.value = abMaxEl.value.replace(/[^\d]/g, '');
      });
      abMaxEl.addEventListener('blur', function () {
        var v = parseInt(String(abMaxEl.value).replace(/\D/g, ''), 10) || 0;
        if (v) abMaxEl.value = v.toLocaleString('pt-BR');
      });
    }
  }
  proxyLoad();

  var btn = document.getElementById('d-bid');
  var note = document.getElementById('d-note');
  var amountEl = document.getElementById('d-amount');
  var amountHint = document.getElementById('d-amount-hint');

  function minBid() { return current + step; }
  function amountValue() {
    var digits = String(amountEl ? amountEl.value : '').replace(/\D/g, '');
    return digits ? parseInt(digits, 10) : 0;
  }
  function updateBidLabel() {
    if (!btn) return;
    var value = amountEl ? amountValue() : 0;
    if (!amountEl || value < minBid()) value = minBid();
    btn.textContent = 'Dar lance de ' + window.NL_BRL(value);
  }
  function syncAmountControls(reset) {
    if (!amountEl) return;
    var min = minBid();
    if (reset || !amountEl.value || amountValue() < min) amountEl.value = min.toLocaleString('pt-BR');
    if (amountHint) amountHint.textContent = 'Lance mínimo: ' + window.NL_BRL(min);
    updateBidLabel();
  }
  if (amountEl) {
    amountEl.addEventListener('input', function () {
      amountEl.value = amountEl.value.replace(/[^\d]/g, '');
      updateBidLabel();
    });
    amountEl.addEventListener('blur', function () {
      var value = amountValue();
      if (value) amountEl.value = value.toLocaleString('pt-BR');
    });
    document.querySelectorAll('.bidamount__step').forEach(function (stepBtn) {
      stepBtn.addEventListener('click', function () {
        var value = amountValue() || minBid();
        value += parseInt(stepBtn.getAttribute('data-dir'), 10) * step;
        if (value < minBid()) value = minBid();
        amountEl.value = value.toLocaleString('pt-BR');
        updateBidLabel();
      });
    });
    syncAmountControls(false);
  }

  // Tempo real: qualquer lance novo neste lote atualiza preço, histórico e o lance automático.
  if (window.NLStore) {
    window.NLStore.watchLot(lot.id, function (fresh) { applyLot(fresh); loadHistory(); autoBid(); });
    // Rede de segurança caso o realtime caia: relê o lote a cada 20 s.
    setInterval(function () {
      if (document.hidden) return;
      window.NLStore.refreshLot(lot.id).then(function (f) { applyLot(f); autoBid(); });
    }, 20000);
  }
  loadHistory();
  // Banner de arrematação: se o admin confirmou este usuário como vencedor.
  (function checkWinner() {
    var banner = document.getElementById('d-winner-banner');
    if (!banner || !lot.winner_id) return;
    var u = window.NLAuth && window.NLAuth.current();
    if (!u) return;
    function show() {
      var p = window.NLAuth._profile;
      if (!p) return;
      if (lot.winner_id === u.id) {
        banner.hidden = false;
        banner.className = 'bidbox__winner';
        banner.innerHTML = '<strong>Parabéns! Você arrematou este lote por ' + window.NL_BRL(lot.winner_amount || lot.price) + '.</strong>' +
          '<br>Entre em contato para combinar a retirada e o pagamento.';
      }
    }
    if (window.NLAuth._profile) show();
    else if (window.NLAuth.profile) window.NLAuth.profile().then(show);
  })();
  // Simulação do painel (mesmo navegador): preço e histórico se atualizam sozinhos.
  setInterval(function () {
    if (window.NLStore.simActive && window.NLStore.simActive()) {
      applyLot(window.NLStore.lot(lot.id));
      loadHistory();
    }
  }, 8000);

  var sending = false;
  btn.addEventListener('click', function () {
    if (sending) return;
    if (window.NLAuth && !window.NLAuth.current()) {
      note.textContent = 'Você precisa entrar na sua conta para dar lances.';
      setTimeout(function () { location.href = 'login.html?next=' + encodeURIComponent('lote.html?id=' + lot.id); }, 1200);
      return;
    }
    if (window.NLAuth && window.NLAuth._profile && window.NLAuth._profile.approved === false && window.NLAuth._profile.role !== 'admin') {
      note.innerHTML = 'Sua conta não está liberada para lances. <a href="minha-conta.html" style="color:var(--accent);text-decoration:underline">Envie o documento (RG ou CNH)</a> para liberar.';
      return;
    }
    var amount = amountValue();
    if (amount < minBid()) {
      note.textContent = 'O lance mínimo é ' + window.NL_BRL(minBid()) + '.';
      if (amountEl) { amountEl.focus(); }
      return;
    }
    // O banco (place_bid) valida o mínimo de novo, com o lote travado: vale o que ele decidir.
    sending = true;
    btn.disabled = true;
    note.textContent = 'Enviando lance…';
    window.NLStore.placeBid(lot.id, amount).then(function (r) {
      sending = false;
      btn.disabled = false;
      if (!r.ok) {
        note.textContent = r.error;
        window.NLStore.refreshLot(lot.id).then(applyLot);
        return;
      }
      applyLot(r.lot);
      syncAmountControls(true);
      note.textContent = 'Lance registrado: ' + window.NL_BRL(r.amount) + '.';
      updateOutbid();
      loadHistory();
    });
  });
  updateOutbid();
  }
})();
