(function () {
  'use strict';
  var NAMES = ['João', 'Pedro', 'Lucas', 'Gabriel', 'Rafael', 'Bruno', 'Matheus', 'Thiago', 'Vinícius', 'Diego', 'Carlos', 'Marcos', 'André', 'Felipe', 'Rodrigo', 'Gustavo', 'Ricardo', 'Eduardo', 'Maria', 'Ana'];
  var ON = { enabled: true };

  function hash(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 16777619) >>> 0; }
    return h >>> 0;
  }
  function rng(seed) {
    var x = seed || 1;
    return function () { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; };
  }
  function isAdminPage() {
    return /admin|redefinir-senha/i.test(location.pathname || '');
  }
  function loadConfig() {
    var supa = window.NLSupa;
    if (!supa) { ON.enabled = true; return Promise.resolve(ON); }
    return supa.rpc('get_site_setting', { p_key: 'demo_mode' }).then(function (r) {
      var v = r && r.data;
      if (v && typeof v === 'object' && 'enabled' in v) ON.enabled = !!v.enabled;
      else if (v && typeof v === 'string') { try { v = JSON.parse(v); ON.enabled = !!v.enabled; } catch (e) { ON.enabled = true; } }
      else ON.enabled = true; // padrão: demonstração ativa para todos os visitantes
      return ON;
    }, function () { ON.enabled = true; return ON; });
  }
  function enabled() {
    if (/[?&]demo=0(&|$)/.test(location.search || '')) return false;
    if (isAdminPage()) return false;
    return !!ON.enabled;
  }
  function forLot(l) {
    if (!l) return null;
    var r = rng(hash('nl-demo-' + l.id));
    var count = 2 + Math.floor(r() * 7);
    var base = Number(l.realPrice != null ? l.realPrice : (l.price || 0));
    var step = Number(l.increment || 100);
    var cap = base + base * 0.7;
    cap = base + Math.floor((cap - base) / step) * step;
    if (cap <= base) cap = base + step;
    var vals = [];
    var cur = base;
    for (var i = 0; i < count; i++) {
      cur += step * (1 + Math.floor(r() * 3));
      if (cur > cap) cur = cap;
      vals.push(cur);
    }
    // remove duplicatas extremas: garantir ao menos base+step
    if (vals[0] < base + step) vals[0] = base + step;
    vals.sort(function (a, b) { return a - b; });
    // nomes determinísticos
    var nameIdx = [];
    for (var i = 0; i < count; i++) nameIdx.push(Math.floor(r() * NAMES.length));
    var now = Date.now();
    var BRT_OFFSET = -3 * 3600000;
    var nowBRT = now + BRT_OFFSET;
    var todayBRT = nowBRT - (nowBRT % 86400000);
    var hourBRT = ((nowBRT % 86400000) / 3600000) | 0;
    var endMs = todayBRT + Math.min(hourBRT, 20) * 3600000 - BRT_OFFSET;
    if (endMs > now) endMs = now;
    var startMs = todayBRT + 8 * 3600000 - BRT_OFFSET;
    if (startMs > endMs) startMs = (todayBRT - 86400000) + 8 * 3600000 - BRT_OFFSET;
    var span = endMs - startMs;
    if (span < 3600000) span = 3600000;
    var rows = [];
    var chronology = [];
    for (var i = 0; i < count; i++) {
      var frac = count > 1 ? i / (count - 1) : 0.5;
      var jitter = (r() - 0.5) * (span / (count + 1));
      var t = startMs + frac * span + jitter;
      if (t < startMs) t = startMs + r() * 60000;
      if (t > endMs) t = endMs - r() * 60000;
      chronology.push({ amount: vals[i], time: Math.round(t) });
    }
    chronology.sort(function (a, b) { return b.time - a.time; });
    for (var i = 0; i < chronology.length; i++) {
      var ni = nameIdx[i % nameIdx.length];
      rows.push({ userLabel: NAMES[ni], amount: chronology[i].amount, time: chronology[i].time });
    }
    return { top: vals[vals.length - 1], count: count, rows: rows };
  }
  function views(lotId, lot) {
    var r = rng(hash('nl-demo-views-' + Number(lotId)));
    // Base mínima: 1.000 visualizações; lotes com mais lances têm mais views
    var bids = (lot && Number(lot.bids)) || 0;
    var price = (lot && Number(lot.price)) || 0;
    // Fator de popularidade: bids * 180 + aleatoriedade determinística
    var popularity = bids * (160 + Math.floor(r() * 120));
    // Lotes de maior valor têm bônus extra
    var valueFactor = price > 50000 ? Math.floor(r() * 2000) + 500
                    : price > 20000 ? Math.floor(r() * 1000) + 200
                    : 0;
    var base = 1000 + Math.floor(r() * 800); // 1.000 – 1.800 base
    var total = base + popularity + valueFactor;
    // Pessoas online: sempre acima de 100, intercalando por lote (lotes com mais lances = mais pessoas)
    var onlineBase = 100 + Math.floor(r() * 80);           // 100–179 base
    var onlineBonus = Math.floor(bids * (3 + r() * 5));    // lances contribuem com 3–8 pessoas cada
    var online = onlineBase + onlineBonus;
    return { views: total, online: online };
  }
  window.NLDemo = {
    _enabled: false,
    loadConfig: loadConfig,
    enabled: function () { return !isAdminPage() && !!ON.enabled; },
    forLot: forLot,
    views: views
  };
  // carrega ao iniciar
  loadConfig().then(function (v) { window.NLDemo._enabled = v.enabled; }).catch(function () {});
})();
window.NLDemo._enabled = window.NLDemo ? window.NLDemo._enabled : false;