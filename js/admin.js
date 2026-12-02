// Leilão Oficial — painel administrativo (Supabase). O acesso é decidido no banco:
// só contas com profiles.role = 'admin' passam por is_admin() e pelas políticas RLS.
(function () {
  'use strict';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function errText(e) { return (e && e.message) || 'Erro inesperado.'; }

  // Toast: aviso flutuante no canto inferior direito (confirmações do painel).
  // Fica visível independente da rolagem — complementa as mensagens inline da seção.
  var toastBox = null;
  function nlToast(text, type) {
    if (!toastBox) {
      toastBox = document.createElement('div');
      toastBox.className = 'nl-toasts';
      document.body.appendChild(toastBox);
    }
    var t = document.createElement('div');
    t.className = 'nl-toast nl-toast--' + (type === 'err' ? 'err' : 'ok');
    t.setAttribute('role', 'status');
    t.textContent = text;
    toastBox.appendChild(t);
    requestAnimationFrame(function () { t.classList.add('nl-toast--on'); });
    setTimeout(function () {
      t.classList.remove('nl-toast--on');
      setTimeout(function () { t.remove(); }, 300);
    }, 5000);
  }

  // ----- Tela de login do admin -----
  var loginForm = document.getElementById('form-admin-login');
  if (loginForm) {
    var hint = document.getElementById('admin-hint');
    if (hint) hint.textContent = 'Acesso restrito a administradores. Entre com a conta promovida a admin no Supabase.';
    loginForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = document.getElementById('admin-login-msg');
      var submit = loginForm.querySelector('[type="submit"]');
      if (submit) submit.disabled = true;
      window.NLAdmin.login(document.getElementById('admin-email').value, document.getElementById('admin-pass').value).then(function (r) {
        if (r.ok) { location.href = 'admin.html'; return; }
        if (submit) submit.disabled = false;
        msg.textContent = r.error; msg.className = 'form__msg form__msg--err';
      });
    });
    document.querySelectorAll('.pass-toggle').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var wrap = btn.closest('.field--pass');
        var input = wrap && wrap.querySelector('input');
        if (!input) return;
        var show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        btn.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha');
        var svg = btn.querySelector('svg');
        if (svg) svg.style.opacity = show ? '1' : '';
      });
    });
    return;
  }

  // ----- Painel -----
  var panel = document.getElementById('admin-panel');
  if (!panel) return;
  panel.style.visibility = 'hidden';
  var A = window.NLStore.admin;
  // Simulador de lances (arrematantes fictícios, só neste navegador).
  var SIM = window.NLSimulate ? window.NLSimulate : null;
  if (SIM) A = SIM.attach(A);
  else {
    var simPanel = document.getElementById('sim-panel');
    if (simPanel) simPanel.hidden = true;
  }
  // Controle de congelamento: desativa demo público + para simulador local.
  (function () {
    var freezeLabel = document.getElementById('freeze-label');
    var freezeDesc = document.getElementById('freeze-desc');
    var freezeBtn = document.getElementById('freeze-btn');
    var freezePanel = document.getElementById('freeze-panel');
    if (!freezeBtn) return;

    function updateUI(frozen) {
      if (frozen) {
        freezeLabel.textContent = 'Lances fictícios: CONGELADOS';
        freezeLabel.style.color = '#fbbf24';
        freezeDesc.textContent = 'Todos os lances fictícios estão congelados. Apenas lances reais funcionam.';
        freezeBtn.textContent = 'Descongelar';
        freezeBtn.className = 'btn btn--ghost';
        freezePanel.style.borderColor = '#f59e0b';
      } else {
        freezeLabel.textContent = 'Lances fictícios: ATIVOS';
        freezeLabel.style.color = '#4ade80';
        freezeDesc.textContent = 'Lances fictícios estão sendo gerados. Congele para manter apenas lances reais.';
        freezeBtn.textContent = 'Congelar';
        freezeBtn.className = 'btn btn--primary';
        freezePanel.style.borderColor = '#3b82f6';
      }
    }

    function checkState() {
      var demoOn = false;
      var simOn = false;
      return window.NLDemo.loadConfig().then(function (v) {
        demoOn = !!(v && v.enabled);
        try { var s = JSON.parse(localStorage.getItem('nl_sim_v1')); simOn = !!(s && s.on); } catch (e) {}
        var active = demoOn || simOn;
        updateUI(!active);
        return active;
      });
    }
    checkState();

    freezeBtn.addEventListener('click', function () {
      freezeBtn.disabled = true;
      freezeBtn.textContent = 'Aguarde…';
      checkState().then(function (active) {
        if (active) {
          var tasks = [];
          var supa = window.NLSupa;
          if (supa) {
            tasks.push(supa.rpc('admin_set_demo_mode', { p_enabled: false }).then(function () {}, function () {}));
          }
          if (SIM && SIM.stop) SIM.stop();
          try {
            var s = JSON.parse(localStorage.getItem('nl_sim_v1'));
            if (s) { s.on = false; localStorage.setItem('nl_sim_v1', JSON.stringify(s)); }
          } catch (e) {}
          Promise.all(tasks).then(function () {
            updateUI(true);
            freezeBtn.disabled = false;
          });
        } else {
          var supa = window.NLSupa;
          if (supa) {
            supa.rpc('admin_set_demo_mode', { p_enabled: true }).then(function () {
              updateUI(false);
              freezeBtn.disabled = false;
            }, function () { freezeBtn.disabled = false; });
          } else {
            freezeBtn.disabled = false;
          }
        }
      });
    });

    window._freezeCheck = checkState;
  })();
  var lotsById = {};
  var allLots = [];
  var leaders = {};   // lotId -> maior lance ativo (com profiles)
  var wins = [];      // lotes com maior lance = quem deve arrematar
  var dateGroups = []; // leilões agrupados para a edição de datas
  var datesDrawn = false;

  window.NLAdmin.require().then(function (ok) {
    if (!ok) return;
    if (SIM) SIM.markReady(renderAll);
    panel.style.visibility = '';
    renderAll();
    restartTimers();
  });

  function renderStats() {
    return A.counts().then(function (c) {
      document.getElementById('kpi-users').textContent = c.users == null ? '—' : c.users;
      document.getElementById('kpi-lots').textContent = c.lots == null ? '—' : c.lots;
      document.getElementById('kpi-bids').textContent = c.bids == null ? '—' : c.bids;
    });
  }

  // ---- Utilitários de data/valor ----
  function fmtDate(v) { return v ? new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }) : '—'; }
  // Chave AAAA-MM-DD no fuso do navegador (compara com <input type="date">).
  function dayKey(v) {
    if (v == null || v === '') return '';
    var d = new Date(v);
    if (isNaN(d)) return '';
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function inRange(key, from, to) { return (!from || (key && key >= from)) && (!to || (key && key <= to)); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  // Valor para <input type="datetime-local"> no fuso do navegador.
  function dtInput(ms) {
    if (!ms) return '';
    var d = new Date(ms);
    if (isNaN(d)) return '';
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function lotStartInput(l) {
    var iso = l.auctionDateISO || '';
    if (!iso) {
      var m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(l.auctionDate || '');
      if (m) iso = m[3] + '-' + m[2] + '-' + m[1];
    }
    if (!iso) return l.endsAt ? dtInput(l.endsAt) : '';
    var time = /^\d{1,2}:\d{2}/.test(l.auctionTime || '') ? l.auctionTime.slice(0, 5) : '10:00';
    return iso + 'T' + time;
  }
  // Data AAAA-MM-DD no fuso do navegador (coluna date do banco).
  function isoDay(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  // Rótulo do leilão no padrão "Leilão 5 — 26/10".
  function groupLabel(g, d) {
    var dd = pad2(d.getDate()), mm = pad2(d.getMonth() + 1);
    if (g.num != null) return 'Leilão ' + g.num + ' — ' + dd + '/' + mm;
    return /—\s*\d{2}\/\d{2}/.test(g.label)
      ? g.label.replace(/—\s*\d{2}\/\d{2}(?:\/\d{4})?/, '— ' + dd + '/' + mm)
      : (g.label ? g.label + ' — ' + dd + '/' + mm : 'Leilão — ' + dd + '/' + mm);
  }
  function datesPatch(g, sd, ed) {
    return {
      auction_date: isoDay(sd),
      auction_time: pad2(sd.getHours()) + ':' + pad2(sd.getMinutes()),
      auction_label: groupLabel(g, sd),
      ends_at: ed.toISOString()
    };
  }
  // Encerramento coerente: se o encerramento ficar antes da nova data do leilão,
  // adota no novo dia a MESMA HORA do encerramento antigo (ou +4h quando não há antigo).
  function autoEnd(sd, oldEndMs) {
    var ed = new Date(sd.getTime());
    var old = oldEndMs ? new Date(Number(oldEndMs)) : null;
    if (old && !isNaN(old.getTime())) ed.setHours(old.getHours(), old.getMinutes(), 0, 0);
    else ed.setHours(ed.getHours() + 4);
    if (ed <= sd) ed = new Date(sd.getTime() + 4 * 3600000);
    return ed;
  }
  // Grava a data em todos os lotes do leilão e mantém a tabela auctions coerente.
  function saveGroupDates(g, sd, ed) {
    return A.setAuctionDates(g.ids, datesPatch(g, sd, ed)).then(function () {
      if (g.num == null) return null;
      return A.setAuctionSchedule('LO-2026/' + pad2(g.num), sd.toISOString(), ed.toISOString())
        .catch(function () { return null; });
    });
  }
  // CPF/telefone no padrão oficial (o banco guarda o CPF só com dígitos).
  function fmt(type, v) { return v ? (window.NLMasks ? window.NLMasks.format(type, v) : v) : ''; }
  function money(v) { return v == null ? '—' : window.NL_BRL(Math.round(Number(v))); }
  function lotLabel(n, title) { return 'Lote ' + String(n || '').padStart(2, '0') + ' — ' + title; }
  function val(id) { return (document.getElementById(id).value || '').trim(); }
  function textMatches(haystack, q) {
    if (!q) return true;
    if (haystack.join(' ').toLowerCase().indexOf(q) > -1) return true;
    var digits = q.replace(/\D/g, '');
    return digits.length >= 3 && haystack.join(' ').replace(/\D/g, '').indexOf(digits) > -1;
  }
  function downloadCSV(name, head, rows) {
    var csv = [head].concat(rows).map(function (r) {
      return r.map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(';');
    }).join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = name + '-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
  }
  function csvMoney(v) { return v == null ? '' : Number(v).toFixed(2).replace('.', ','); }

  // ---- Arremates: lote + maior lance (quem deve arrematar) ----
  function buildWins() {
    var now = Date.now();
    wins = allLots.filter(function (l) { return leaders[l.id] && !leaders[l.id].sim; }).map(function (l) {
      var b = leaders[l.id];
      var when = l.endsAt || (l.auctionDate ? Date.parse(l.auctionDate.split('/').reverse().join('-') + 'T12:00:00') : null);
      return { lot: l, bid: b, user: b.profiles || {}, userId: b.user_id, when: when, key: dayKey(when), ended: !!(l.endsAt && l.endsAt <= now) };
    }).sort(function (a, b) { return (a.when || Infinity) - (b.when || Infinity); });
    document.getElementById('kpi-wins').textContent = wins.length;
  }
  function filteredWins() {
    var from = val('wins-from'), to = val('wins-to'), st = val('wins-status');
    var q = val('wins-search').toLowerCase();
    return wins.filter(function (w) {
      if (!inRange(w.key, from, to)) return false;
      if (st === 'ended' && !w.ended) return false;
      if (st === 'open' && w.ended) return false;
      if (st === 'confirmed' && !w.lot.winner_id) return false;
      if (st === 'pending' && w.lot.winner_id) return false;
      return textMatches([w.lot.title, 'lote ' + w.lot.n, w.lot.auction, w.user.name, w.user.email, w.user.cpf, w.user.phone], q);
    });
  }
  function winnerCell(w) {
    var l = w.lot;
    if (l.winner_id) {
      var isLeader = l.winner_id === w.userId;
      var label = isLeader ? esc(w.user.name || '—') : 'outro arrematante';
      return '<span class="tag tag--winner" style="font-size:13px;padding:6px 14px">CONFIRMADO</span><br><small style="font-size:12px">' + label + ' · ' + money(l.winner_amount) + '</small>' +
        '<br><button class="btn btn--ghost" type="button" data-change-winner="' + l.id + '" style="margin-top:6px;font-size:13px;padding:6px 16px;border:2px solid #f59e0b;color:#f59e0b;font-weight:700">Trocar vencedor</button>';
    }
    if (w.ended) {
      return '<button class="btn btn--accent" type="button" data-confirm-winner="' + l.id + '" data-confirm-user="' + w.userId + '" style="font-size:14px;padding:10px 22px;font-weight:700;background:#22c55e;color:#fff;border:none;border-radius:8px;cursor:pointer">CONFIRMAR VENCEDOR</button>' +
        '<br><button class="btn btn--ghost" type="button" data-change-winner="' + l.id + '" style="margin-top:8px;font-size:13px;padding:6px 16px;border:2px solid #3b82f6;color:#3b82f6;font-weight:600;border-radius:6px;cursor:pointer">Escolher outro</button>';
    }
    return '<button class="btn btn--accent" type="button" data-confirm-winner="' + l.id + '" data-confirm-user="' + w.userId + '" style="font-size:14px;padding:10px 22px;font-weight:700;background:#22c55e;color:#fff;border:none;border-radius:8px;cursor:pointer">APROVAR VENCEDOR</button>' +
      '<br><button class="btn btn--ghost" type="button" data-change-winner="' + l.id + '" style="margin-top:8px;font-size:13px;padding:6px 16px;border:2px solid #3b82f6;color:#3b82f6;font-weight:600;border-radius:6px;cursor:pointer">Escolher outro</button>';
  }
  function drawWins() {
    var list = filteredWins();
    document.getElementById('wins-count').textContent = wins.length
      ? list.length + ' de ' + wins.length + ' lote(s) com lance · total ' + money(list.reduce(function (s, w) { return s + Number(w.bid.amount); }, 0))
      : '';
    document.getElementById('wins-body').innerHTML = list.length
      ? list.map(function (w) {
          return '<tr><td class="nowrap">' + fmtDate(w.when) + '</td><td class="nowrap">Lote ' + esc(w.lot.n) + '</td>' +
            '<td><a href="lote.html?id=' + w.lot.id + '" target="_blank" rel="noopener">' + esc(w.lot.title) + '</a>' +
            (w.lot.auction ? '<br><small class="muted">' + esc(w.lot.auction) + '</small>' : '') + '</td>' +
            '<td>' + esc(w.user.name || '—') + (w.user.sim ? ' <span class="chip chip--sim">sim</span>' : '') + '<br><small class="muted">' + esc(w.user.email || '') + '</small></td>' +
            '<td class="nowrap">' + esc(fmt('cpf', w.user.cpf) || '—') + '</td><td class="nowrap">' + esc(fmt('phone', w.user.phone) || '—') + '</td>' +
            '<td class="nowrap"><strong>' + money(w.bid.amount) + '</strong></td><td>' + (w.lot.bids || 0) + '</td>' +
            '<td>' + (w.ended ? '<span class="tag tag--done">Encerrado</span>' : '<span class="tag tag--open">Em andamento</span>') + '</td>' +
            '<td class="nowrap">' + winnerCell(w) + '</td>' +
            '<td>' + (w.userId ? '<button class="btn btn--ghost btn--sm" type="button" data-win-user="' + w.userId + '" data-win-lot="' + w.lot.id + '">Termo</button>' : '') + '</td></tr>';
        }).join('')
      : '<tr><td colspan="11" class="muted">' + (wins.length ? 'Nenhum arremate encontrado para os filtros.' : 'Nenhum lote recebeu lances ainda.') + '</td></tr>';
  }
  ['wins-from', 'wins-to', 'wins-status', 'wins-search'].forEach(function (id) {
    document.getElementById(id).addEventListener('input', drawWins);
  });
  document.getElementById('wins-today').addEventListener('click', function () {
    document.getElementById('wins-from').value = document.getElementById('wins-to').value = dayKey(Date.now());
    drawWins();
  });
  document.getElementById('wins-clear').addEventListener('click', function () {
    ['wins-from', 'wins-to', 'wins-status', 'wins-search'].forEach(function (id) { document.getElementById(id).value = ''; });
    drawWins();
  });
  document.getElementById('wins-body').addEventListener('click', function (e) {
    var b = e.target.closest('[data-win-user]');
    if (b) { openContract(b.getAttribute('data-win-user'), b.getAttribute('data-win-lot')); return; }

    var confirm = e.target.closest('[data-confirm-winner]');
    if (confirm) {
      var lotId = Number(confirm.getAttribute('data-confirm-winner'));
      var userId = confirm.getAttribute('data-confirm-user');
      var w = wins.filter(function (x) { return x.lot.id === lotId; })[0];
      var nome = w ? (w.user.name || w.user.email) : userId;
      if (!window.confirm('Confirmar ' + nome + ' como vencedor do Lote ' + (w ? w.lot.n : lotId) + '?')) return;
      confirm.disabled = true;
      confirm.textContent = 'Confirmando…';
      A.setWinner(lotId, userId).then(function (data) {
        console.log('setWinner OK', lotId, userId, data);
        var l = lotsById[lotId];
        if (l) { l.winner_id = userId; l.winner_amount = w ? Number(w.bid.amount) : 0; }
        buildWins(); drawWins();
        alert('Vencedor confirmado com sucesso!');
      }, function (err) { console.error('setWinner ERRO', err); alert('Erro ao confirmar vencedor: ' + errText(err)); confirm.disabled = false; confirm.textContent = 'APROVAR VENCEDOR'; });
      return;
    }

    var change = e.target.closest('[data-change-winner]');
    if (change) { openWinnerDialog(Number(change.getAttribute('data-change-winner'))); }
  });
  // ---- Dialog para escolher outro vencedor (desistência) ----
  var winDialog = document.getElementById('winner-dialog');
  var winDialogBody = document.getElementById('winner-dialog-body');
  document.getElementById('winner-dialog-close').addEventListener('click', function () { winDialog.close(); });
  winDialog.addEventListener('click', function (e) {
    if (e.target === winDialog) winDialog.close();
    var pick = e.target.closest('[data-pick-winner]');
    if (!pick) return;
    var lotId = Number(pick.getAttribute('data-pick-lot'));
    var userId = pick.getAttribute('data-pick-winner');
    var nome = pick.getAttribute('data-pick-name') || userId;
    if (!window.confirm('Declarar ' + nome + ' como novo vencedor deste lote?')) return;
    pick.disabled = true;
    pick.textContent = 'Salvando…';
    A.setWinner(lotId, userId).then(function (r) {
      var l = lotsById[lotId];
      if (l) { l.winner_id = userId; l.winner_amount = Number(r.amount); }
      buildWins(); drawWins();
      winDialog.close();
    }, function (err) { alert('Erro: ' + errText(err)); pick.disabled = false; pick.textContent = 'Declarar vencedor'; });
  });
  function openWinnerDialog(lotId) {
    var l = lotsById[lotId];
    var w = wins.filter(function (x) { return x.lot.id === lotId; })[0];
    document.getElementById('winner-dialog-title').textContent = 'Lances do Lote ' + (l ? l.n : lotId);
    document.getElementById('winner-dialog-sub').textContent = l ? l.title : '';
    winDialogBody.innerHTML = '<tr><td colspan="7" class="muted">Carregando lances…</td></tr>';
    winDialog.showModal();
    A.lotBids(lotId).then(function (bids) {
      if (!bids || !bids.length) {
        winDialogBody.innerHTML = '<tr><td colspan="7" class="muted">Nenhum lance ativo neste lote.</td></tr>';
        return;
      }
      winDialogBody.innerHTML = bids.map(function (b, i) {
        var isWinner = l && l.winner_id === b.user_id;
        return '<tr' + (isWinner ? ' style="background:rgba(34,197,94,.12)"' : '') + '>' +
          '<td>' + (i + 1) + '</td>' +
          '<td>' + esc(b.user_name || '—') + (isWinner ? ' <span class="tag tag--winner">Atual</span>' : '') + '</td>' +
          '<td>' + esc(b.user_email || '') + '</td>' +
          '<td class="nowrap">' + esc(fmt('cpf', b.user_cpf) || '—') + '</td>' +
          '<td class="nowrap"><strong>' + money(b.amount) + '</strong></td>' +
          '<td class="nowrap">' + fmtDate(b.created_at) + '</td>' +
          '<td>' + (isWinner
            ? '<span class="muted">Vencedor atual</span>'
            : '<button class="btn btn--accent btn--sm" type="button" data-pick-winner="' + b.user_id + '" data-pick-lot="' + lotId + '" data-pick-name="' + esc(b.user_name || '') + '">Declarar vencedor</button>'
          ) + '</td></tr>';
      }).join('');
    }, function (err) {
      winDialogBody.innerHTML = '<tr><td colspan="7" class="muted">Erro: ' + esc(errText(err)) + '</td></tr>';
    });
  }

  document.getElementById('wins-csv').addEventListener('click', function () {
    // Arrematantes organizados: um lote por linha, ordenado por leilão e número do lote.
    var list = filteredWins().slice().sort(function (a, b) {
      return (Number(a.lot.auctionNum) || 0) - (Number(b.lot.auctionNum) || 0) ||
        (parseInt(a.lot.n, 10) || 0) - (parseInt(b.lot.n, 10) || 0);
    });
    downloadCSV('arremates',
      ['Leilão', 'Data do leilão', 'Hora', 'Lote', 'Item', 'Categoria', 'Arrematante', 'E-mail', 'CPF',
        'Telefone', 'Endereço', 'Encerramento dos lances', 'Lance atual (R$)', 'Total de lances', 'Situação'],
      list.map(function (w) {
        var di = window.NL_DATEINFO(w.lot);
        return [w.lot.auctionNum != null ? 'Leilão ' + w.lot.auctionNum : (w.lot.auction || ''),
          di.date, di.time, w.lot.n, w.lot.title, w.lot.catLabel,
          w.user.name || '', w.user.email || '', fmt('cpf', w.user.cpf), fmt('phone', w.user.phone), w.user.address || '',
          fmtDate(w.when), csvMoney(w.bid.amount), w.lot.bids || 0,
          w.ended ? 'Encerrado' : 'Em andamento'];
      }));
  });

  // ---- Clientes (admin_clients) ----
  var clients = [];
  var MIGRATION_HINT = 'Execute supabase/002_clientes_admin.sql no SQL Editor do Supabase para liberar esta lista.';
  function winsOf(userId) { return wins.filter(function (w) { return w.userId === userId; }); }
  function filteredClients() {
    var from = val('clients-from'), to = val('clients-to'), sort = val('clients-sort');
    var q = val('clients-search').toLowerCase();
    var list = clients.filter(function (c) {
      if (!inRange(dayKey(c.created_at), from, to)) return false;
      var vehicles = winsOf(c.id).map(function (w) { return w.lot.title; });
      return textMatches([c.name, c.email, c.cpf, c.phone, c.address].concat(vehicles), q);
    });
    var by = {
      recent: function (a, b) { return Date.parse(b.created_at) - Date.parse(a.created_at); },
      name: function (a, b) { return String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR'); },
      bids: function (a, b) { return Number(b.bid_count) - Number(a.bid_count); },
      max: function (a, b) { return Number(b.max_bid || 0) - Number(a.max_bid || 0); },
      leading: function (a, b) { return winsOf(b.id).length - winsOf(a.id).length; }
    };
    return list.sort(by[sort] || by.recent);
  }
  function drawClients() {
    var list = filteredClients();
    var simCount = clients.filter(function (c) { return c.sim; }).length;
    document.getElementById('clients-count').textContent = clients.length
      ? list.length + ' de ' + clients.length + ' cliente(s)' + (simCount ? ' · ' + simCount + ' fictício(s) na simulação (chip sim)' : '')
      : '';
    document.getElementById('clients-body').innerHTML = list.length
      ? list.map(function (c) {
          var mine = winsOf(c.id);
          var vehicles = mine.length
            ? '<ul class="vehicles">' + mine.map(function (w) {
                return '<li>' + esc(lotLabel(w.lot.n, w.lot.title)) + ' · <strong>' + money(w.bid.amount) + '</strong> · ' +
                  (w.ended ? 'encerrado ' : 'encerra ') + fmtDate(w.when) + '</li>';
              }).join('') + '</ul>'
            : '<span class="muted">—</span>';
          return '<tr><td>' + esc(c.name) + (c.sim ? ' <span class="chip chip--sim">sim</span>' : '') + (c.role === 'admin' ? ' <span class="chip">admin</span>' : '') + '</td>' +
            '<td>' + esc(c.email) + '</td><td class="nowrap">' + esc(fmt('cpf', c.cpf) || '—') + '</td><td class="nowrap">' + esc(fmt('phone', c.phone) || '—') + '</td>' +
            '<td>' + esc(c.address || '—') + '</td><td class="nowrap">' + fmtDate(c.created_at) + '</td>' +
            '<td class="nowrap">' + (c.sim ? '<span class="tag">fictício</span>'
              : c.role === 'admin' ? '<span class="tag tag--done">Admin</span>'
              : c.approved ? '<span class="tag tag--done">Aprovado</span> <button class="btn btn--ghost btn--sm" data-approve="' + esc(c.id) + '" data-val="false" type="button">Reprovar</button>'
              : '<span class="tag tag--warn">Pendente</span>' + (!c.doc_url ? ' <small class="muted">(sem doc)</small>' : '') + ' <button class="btn btn--primary btn--sm" data-approve="' + esc(c.id) + '" data-val="true" type="button">Aprovar</button>') + '</td>' +
            '<td class="nowrap">' + fmtDate(c.last_sign_in_at) + '</td>' +
            '<td>' + c.bid_count + '</td><td class="nowrap">' + money(c.max_bid) + '</td><td>' + vehicles + '</td>' +
            '<td class="nowrap">' + (c.doc_url
              ? '<span class="tag tag--done">Enviado</span> <button class="btn btn--ghost btn--sm" data-doc="' + esc(c.doc_url) + '" type="button">Ver</button>'
              : '<span class="tag tag--warn">Não enviado</span>') + '</td>' +
            '<td class="nowrap"><button class="btn btn--ghost btn--sm" data-contract="' + c.id + '" type="button">Termo</button>' +
            (c.role !== 'admin' && !/^(sim|demo)-/.test(String(c.id))
              ? ' <button class="btn btn--ghost btn--sm" data-deluser="' + esc(c.id) + '" type="button">Excluir</button>'
              : '') + '</td></tr>';
        }).join('')
      : '<tr><td colspan="13" class="muted">' + (clients.length ? 'Nenhum cliente encontrado para a busca.' : 'Nenhum cliente cadastrado ainda.') + '</td></tr>';
  }
  function loadClients() {
    return A.clients().then(function (list) {
      clients = list;
      fillClientSelect();
      return true;
    }, function (err) {
      var missing = /admin_clients|schema cache|PGRST202/i.test(errText(err) + ' ' + (err && err.code));
      document.getElementById('clients-body').innerHTML = '<tr><td colspan="13" class="muted">' +
        esc(missing ? MIGRATION_HINT : 'Não foi possível carregar os clientes: ' + errText(err)) + '</td></tr>';
      kClient.innerHTML = '<option value="">' + esc(missing ? 'Rode a migração 002 primeiro' : 'Erro ao carregar') + '</option>';
      return false;
    });
  }
  ['clients-from', 'clients-to', 'clients-sort', 'clients-search'].forEach(function (id) {
    document.getElementById(id).addEventListener('input', drawClients);
  });
  document.getElementById('clients-clear').addEventListener('click', function () {
    ['clients-from', 'clients-to', 'clients-search'].forEach(function (id) { document.getElementById(id).value = ''; });
    document.getElementById('clients-sort').value = 'recent';
    drawClients();
  });
  document.getElementById('clients-body').addEventListener('click', function (e) {
    var b = e.target.closest('[data-contract]');
    if (b) openContract(b.getAttribute('data-contract'));
    var x = e.target.closest('[data-deluser]');
    if (x) {
      var id = x.getAttribute('data-deluser');
      var c = clients.filter(function (k) { return k.id === id; })[0];
      if (!c) return;
      var who = (c.name || 'sem nome') + ' <' + (c.email || '') + '>';
      if (!confirm('Excluir definitivamente o usuário ' + who + '?\n\nA conta, o cadastro (CPF, telefone, endereço) e o documento enviado serão apagados e ele não conseguirá mais entrar. ' +
        (Number(c.bid_count) ? 'Os ' + c.bid_count + ' lance(s) dele continuam no histórico dos lotes, sem dono. ' : '') + 'Esta ação não pode ser desfeita.')) return;
      x.disabled = true;
      A.deleteUser(id, c.doc_url).then(function () {
        nlToast('✅ Usuário ' + (c.email || c.name || '') + ' excluído.');
        return renderAll();
      }, function (err) {
        var missing = /admin_delete_user|schema cache|PGRST202/i.test(errText(err) + ' ' + (err && err.code));
        alert(missing
          ? 'Execute supabase/007_excluir_usuario.sql no SQL Editor do Supabase para liberar a exclusão de usuários.'
          : 'Não foi possível excluir o usuário: ' + errText(err));
        x.disabled = false;
      });
    }
    var d = e.target.closest('[data-doc]');
    if (d) {
      d.disabled = true;
      A.docLink(d.getAttribute('data-doc')).then(function (url) { window.open(url, '_blank'); },
        function (err) { alert('Não foi possível abrir o documento: ' + errText(err)); })
        .then(function () { d.disabled = false; });
    }
    var ap = e.target.closest('[data-approve]');
    if (ap) {
      var uid = ap.getAttribute('data-approve');
      var approved = ap.getAttribute('data-val') === 'true';
      ap.disabled = true;
      A.approveUser(uid, approved).then(function () {
        nlToast(approved ? 'Cadastro aprovado.' : 'Cadastro reprovado.');
        return renderAll();
      }, function (err) {
        alert('Erro ao alterar aprovação: ' + errText(err));
        ap.disabled = false;
      });
    }
  });

  // Exportação CSV (abre no Excel com acentos: BOM + ponto e vírgula).
  // Padrão: só clientes REAIS cadastrados — fictícios da simulação/demo ficam de fora.
  document.getElementById('clients-csv').addEventListener('click', function () {
    var includeSim = document.getElementById('clients-include-sim').checked;
    var rows = filteredClients().filter(function (c) {
      return includeSim || !/^(sim|demo)-/.test(String(c.id));
    });
    downloadCSV('clientes', ['Nome', 'E-mail', 'CPF', 'Telefone', 'Endereço', 'Documento', 'Cadastro', 'Último acesso',
      'Lances dados', 'Arremates a fazer', 'Itens a arrematar', 'Maior lance (R$)'],
      rows.map(function (c) {
        var mine = winsOf(c.id);
        return [c.name || '', c.email || '', fmt('cpf', c.cpf), fmt('phone', c.phone), c.address || '',
          c.doc_url ? 'Sim' : 'Não',
          fmtDate(c.created_at), fmtDate(c.last_sign_in_at), c.bid_count || 0, mine.length,
          mine.map(function (w) { return lotLabel(w.lot.n, w.lot.title) + ' (R$ ' + csvMoney(w.bid.amount) + ')'; }).join(' | '),
          csvMoney(c.max_bid)];
      }));
  });

  // ---- Contrato pelo painel ----
  var MANUAL = '__manual';
  var MANUAL_OPTION = '<option value="' + MANUAL + '">✎ Digitar o veículo manualmente</option>';
  var kClient = document.getElementById('k-client');
  var kLot = document.getElementById('k-lot');
  var kValue = document.getElementById('k-value');
  var kInfo = document.getElementById('k-info');
  var kVehicle = document.getElementById('k-vehicle');
  var kDate = document.getElementById('k-date');
  var clientLots = [];
  function fillClientSelect() {
    var keep = kClient.value;
    kClient.innerHTML = '<option value="">Selecione…</option>' + clients.filter(function (c) { return c.role !== 'admin'; }).map(function (c) {
      return '<option value="' + c.id + '">' + esc(c.name + ' — ' + c.email) + '</option>';
    }).join('');
    if (keep) kClient.value = keep;
  }
  function loadClientLots(userId, lotId) {
    clientLots = [];
    kInfo.textContent = '';
    kValue.value = '';
    if (!userId) { kLot.innerHTML = '<option value="">Selecione um cliente</option>' + MANUAL_OPTION; kLot.dispatchEvent(new Event('change')); return; }
    kLot.innerHTML = '<option value="">Carregando…</option>';
    A.clientLots(userId).then(function (list) {
      clientLots = list;
      kLot.innerHTML = list.map(function (l) {
        return '<option value="' + l.lot_id + '">' + esc(lotLabel(l.n || l.lot_id, l.title) + (l.is_leading ? ' (vencendo)' : '')) + '</option>';
      }).join('') + MANUAL_OPTION;
      // Sem lances: já abre o campo para digitar o veículo.
      kLot.value = lotId && list.some(function (l) { return String(l.lot_id) === String(lotId); }) ? String(lotId) : (list.length ? String(list[0].lot_id) : MANUAL);
      kLot.dispatchEvent(new Event('change'));
    }, function (err) {
      kLot.innerHTML = '<option value="">Erro: ' + esc(errText(err)) + '</option>' + MANUAL_OPTION;
    });
  }
  function openContract(userId, lotId) {
    kClient.value = userId;
    loadClientLots(kClient.value, lotId);
    document.getElementById('form-contract').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  kClient.addEventListener('change', function () { loadClientLots(kClient.value); });
  kLot.addEventListener('change', function () {
    var manual = kLot.value === MANUAL;
    document.getElementById('k-manual').hidden = !manual;
    document.getElementById('k-date-field').hidden = !manual;
    if (manual) {
      kInfo.textContent = 'Digite o veículo/lote e o valor de arremate; eles vão direto para o contrato.';
      if (!kDate.value) kDate.value = dayKey(Date.now());
      kVehicle.focus();
      return;
    }
    var l = clientLots.filter(function (x) { return String(x.lot_id) === kLot.value; })[0];
    if (!l) { kInfo.textContent = ''; return; }
    kValue.value = Math.round(Number(l.my_max));
    var ended = l.ends_at && Date.parse(l.ends_at) <= Date.now();
    kInfo.textContent = 'Maior lance do cliente: ' + money(l.my_max) + ' · lance atual do lote: ' + money(l.current_price) + ' · ' +
      (l.is_leading ? 'cliente está vencendo' : 'cliente NÃO é o maior lance') + ' · ' + (ended ? 'leilão encerrado' : 'leilão ainda aberto');
  });
  // Dados comuns ao contrato e ao termo de arrematação: valida o formulário e
  // devolve o objeto pronto (ou null + mensagem de erro).
  function collectContractData(fail) {
    var c = clients.filter(function (x) { return x.id === kClient.value; })[0];
    if (!c) { fail('Selecione o cliente.'); return null; }
    var lote, data;
    if (kLot.value === MANUAL) {
      lote = kVehicle.value.trim();
      if (!lote) { kVehicle.focus(); fail('Digite o veículo / lote do contrato.'); return null; }
      if (!(Number(kValue.value) > 0)) { kValue.focus(); fail('Informe o valor de arremate.'); return null; }
      data = kDate.value ? kDate.value.split('-').reverse().join('/') : new Date().toLocaleDateString('pt-BR');
    } else {
      var l = clientLots.filter(function (x) { return String(x.lot_id) === kLot.value; })[0];
      if (!l) { fail('Selecione o lote ou escolha "Digitar o veículo manualmente".'); return null; }
      if (!l.is_leading && !confirm('Este cliente não tem o maior lance do lote. Gerar o documento mesmo assim?')) return null;
      lote = lotLabel(l.n || l.lot_id, l.title) + (l.auction_label ? ' (' + l.auction_label + ')' : '');
      data = l.ends_at ? fmtDate(l.ends_at) : '—';
    }
    return {
      numero: document.getElementById('k-number').value.trim(),
      comitente: document.getElementById('k-comitente').value.trim(),
      nome: c.name, cpf: fmt('cpf', c.cpf), email: c.email, tel: fmt('phone', c.phone), endereco: c.address,
      lote: lote,
      valor: Number(kValue.value) || 0,
      data: data
    };
  }
  document.getElementById('form-contract').addEventListener('submit', function (e) {
    e.preventDefault();
    var msg = document.getElementById('k-msg');
    function fail(t) { msg.textContent = t; msg.className = 'form__msg form__msg--err'; }
    var d = collectContractData(fail);
    if (!d) return;
    window.NLTermoPrint(d);
    msg.textContent = 'Termo aberto em nova janela para imprimir ou salvar em PDF.';
    msg.className = 'form__msg form__msg--ok';
  });
  // Termo de arrematação (.doc): baixa para editar no Word.
  document.getElementById('k-termo-doc').addEventListener('click', function () {
    var btn = this, msg = document.getElementById('k-msg');
    function fail(t) { msg.textContent = t; msg.className = 'form__msg form__msg--err'; }
    var d = collectContractData(fail);
    if (!d) return;
    btn.disabled = true;
    msg.textContent = 'Gerando o termo de arrematação…';
    msg.className = 'form__msg';
    window.NLTermoDownload(d).then(function (nome) {
      btn.disabled = false;
      msg.textContent = 'Termo baixado: ' + nome;
      msg.className = 'form__msg form__msg--ok';
    }, function (err) {
      btn.disabled = false;
      msg.textContent = 'Falha ao gerar o termo: ' + (err && err.message ? err.message : 'tente novamente.');
      msg.className = 'form__msg form__msg--err';
    });
  });

  // ---- Visualizações do site (admin_views, migração 003) ----
  var VIEWS_HINT = 'Execute supabase/003_visualizacoes.sql no SQL Editor do Supabase para começar a contar as visualizações.';
  var viewsTip = document.getElementById('views-tip');
  var viewsDaily = [];
  function shortDay(iso) { var p = iso.split('-'); return p[2] + '/' + p[1]; }
  function weekday(iso) { return new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''); }
  function drawChart(daily) {
    viewsDaily = daily;
    var max = Math.max.apply(null, daily.map(function (d) { return d.views; }).concat([1]));
    var peak = daily.reduce(function (best, d, i) { return d.views > daily[best].views ? i : best; }, 0);
    var step = daily.length > 14 ? 5 : daily.length > 7 ? 2 : 1;
    var plot = document.getElementById('views-chart');
    plot.setAttribute('aria-label', 'Visualizações por dia: ' + daily.map(function (d) { return shortDay(d.day) + ' ' + d.views; }).join(', '));
    plot.innerHTML = daily.map(function (d, i) {
      // Rótulo de valor só no pico e no dia de hoje (o resto fica no tooltip).
      var label = (i === peak || i === daily.length - 1) && d.views ? '<span class="vchart__val">' + d.views + '</span>' : '';
      return '<div class="vchart__col" tabindex="0" data-i="' + i + '">' + label +
        '<div class="vchart__bar" style="height:' + (d.views / max * 88).toFixed(1) + '%"></div></div>';
    }).join('');
    var axis = plot.nextElementSibling && plot.nextElementSibling.classList.contains('vchart__axis') ? plot.nextElementSibling : null;
    if (!axis) { axis = document.createElement('div'); axis.className = 'vchart__axis'; plot.parentNode.insertBefore(axis, plot.nextSibling); }
    axis.innerHTML = daily.map(function (d, i) {
      return '<span>' + ((daily.length - 1 - i) % step === 0 ? shortDay(d.day) : '') + '</span>';
    }).join('');
  }
  function showTip(col) {
    var d = viewsDaily[Number(col.getAttribute('data-i'))];
    if (!d) return;
    var fig = col.closest('.vchart').getBoundingClientRect();
    var r = col.getBoundingClientRect();
    viewsTip.innerHTML = '<strong>' + weekday(d.day) + ', ' + shortDay(d.day) + '</strong><br>' + d.views + ' visualizações · ' + d.visitors + ' visitantes';
    viewsTip.hidden = false;
    var x = r.left - fig.left + r.width / 2;
    viewsTip.style.left = Math.min(Math.max(x, 80), fig.width - 80) + 'px';
    viewsTip.style.top = (col.querySelector('.vchart__bar').getBoundingClientRect().top - fig.top - 6) + 'px';
  }
  var chartEl = document.getElementById('views-chart');
  chartEl.addEventListener('mouseover', function (e) { var c = e.target.closest('.vchart__col'); if (c) showTip(c); });
  chartEl.addEventListener('focusin', function (e) { var c = e.target.closest('.vchart__col'); if (c) showTip(c); });
  chartEl.addEventListener('mouseleave', function () { viewsTip.hidden = true; });
  chartEl.addEventListener('focusout', function () { viewsTip.hidden = true; });
  document.getElementById('views-days').addEventListener('change', renderViews);

  function renderViews() {
    var hint = document.getElementById('views-hint');
    var box = document.getElementById('views-box');
    return A.views(parseInt(val('views-days'), 10) || 14).then(function (v) {
      hint.hidden = true; box.hidden = false;
      document.getElementById('kpi-views').textContent = v.today;
      document.getElementById('kpi-visitors').textContent = v.today_visitors;
      document.getElementById('kpi-online').textContent = v.online;
      document.getElementById('views-7').textContent = v.last7;
      document.getElementById('views-30').textContent = v.last30;
      document.getElementById('views-total').textContent = v.total;
      drawChart(v.daily || []);
      document.getElementById('views-lots').innerHTML = (v.top_lots || []).length
        ? v.top_lots.map(function (t) {
            return '<tr><td class="nowrap">Lote ' + esc(String(t.n || t.lot_id).padStart(2, '0')) + '</td><td><a href="lote.html?id=' + t.lot_id +
              '" target="_blank" rel="noopener">' + esc(t.title) + '</a></td><td>' + t.views + '</td><td class="nowrap">' + fmtDate(t.last_view) + '</td></tr>';
          }).join('')
        : '<tr><td colspan="4" class="muted">Nenhum lote visualizado no período.</td></tr>';
      document.getElementById('views-pages').innerHTML = (v.top_pages || []).length
        ? v.top_pages.map(function (t) { return '<tr><td>' + esc(t.path) + '</td><td>' + t.views + '</td></tr>'; }).join('')
        : '<tr><td colspan="2" class="muted">Nenhuma visualização no período.</td></tr>';
    }, function (err) {
      var missing = /admin_views|schema cache|PGRST202/i.test(errText(err) + ' ' + (err && err.code));
      hint.textContent = missing ? VIEWS_HINT : 'Não foi possível carregar as visualizações: ' + errText(err);
      hint.hidden = false; box.hidden = true;
    });
  }

  function renderBids() {
    return A.bids().then(function (bids) {
      document.getElementById('bids-body').innerHTML = bids.length
        ? bids.map(function (b) {
            var lotN = b.lots ? 'Lote ' + String(b.lots.n || '').padStart(2, '0') : '#' + b.lot_id;
            var lotTitle = b.lots ? esc(b.lots.title) : '—';
            var auction = '';
            var localLot = lotsById[b.lot_id];
            if (localLot) auction = esc(localLot.auction || '');
            var who = b.profiles
              ? esc(b.profiles.name || '') + '<br><small class="muted">' + esc(b.profiles.email || '') + '</small>' +
                (b.profiles.sim ? ' <span class="chip chip--sim">sim</span>' : '')
              : '—';
            return '<tr><td class="nowrap"><strong>' + esc(lotN) + '</strong></td>' +
              '<td><a href="lote.html?id=' + b.lot_id + '" target="_blank" rel="noopener">' + lotTitle + '</a></td>' +
              '<td>' + who + '</td>' +
              '<td class="nowrap"><strong>' + window.NL_BRL(Number(b.amount)) + '</strong></td>' +
              '<td class="nowrap">' + auction + '</td>' +
              '<td class="nowrap">' + new Date(b.created_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) + '</td></tr>';
          }).join('')
        : '<tr><td colspan="6" class="muted">Nenhum lance registrado ainda.</td></tr>';
    });
  }

  // Baixar as pessoas que estão dando lance: uma linha por arrematante com lances reais
  // (dados de admin_clients, que cobre TODO o histórico, não só os 200 da tabela).
  // Fictícios da simulação/demo ficam de fora.
  document.getElementById('bids-csv').addEventListener('click', function () {
    var excl = DEMO ? /^sim-/ : /^(sim|demo)-/;
    var bidders = clients.filter(function (c) {
      return (Number(c.bid_count) || 0) > 0 && !excl.test(String(c.id));
    }).sort(function (a, b) {
      return (Date.parse(b.last_bid_at) || 0) - (Date.parse(a.last_bid_at) || 0) ||
        (Number(b.bid_count) || 0) - (Number(a.bid_count) || 0);
    });
    downloadCSV('lances',
      ['Arrematante', 'E-mail', 'CPF', 'Telefone', 'Endereço', 'Documento', 'Total de lances',
        'Maior lance (R$)', 'Último lance', 'Está à frente de', 'Lotes em que está à frente'],
      bidders.map(function (c) {
        var mine = winsOf(c.id);
        return [c.name || '', c.email || '', fmt('cpf', c.cpf), fmt('phone', c.phone), c.address || '',
          c.doc_url ? 'Sim' : 'Não', Number(c.bid_count) || 0, csvMoney(c.max_bid),
          fmtDate(c.last_bid_at), mine.length,
          mine.map(function (w) { return lotLabel(w.lot.n, w.lot.title) + ' (R$ ' + csvMoney(w.bid.amount) + ')'; }).join(' | ')];
      }));
  });

  function loadLots() {
    return Promise.all([A.lots(), A.leaders()]).then(function (r) {
      allLots = r[0];
      leaders = r[1];
      lotsById = {};
      allLots.forEach(function (l) { lotsById[l.id] = l; });
    });
  }
  function drawLots() {
    document.getElementById('lots-body').innerHTML = allLots.map(function (l) {
      var thumb = l.photo
        ? '<img src="' + esc(l.photo) + '" alt="" loading="lazy" style="width:46px;height:34px;object-fit:cover;border-radius:5px;vertical-align:middle">'
        : '<span class="muted">—</span>';
      return '<tr><td>' + l.n + '</td><td>' + thumb + '</td><td>' + esc(l.title) +
        (l.status !== 'published' ? ' <span class="chip">' + esc(l.status) + '</span>' : '') + '</td><td>' + esc(l.catLabel) +
        '</td><td>' + window.NL_BRL(l.basePrice) + '</td><td>' +
        '<button class="btn btn--ghost btn--sm" data-photo="' + l.id + '">' + (l.photo ? 'Trocar capa' : 'Adicionar foto') + '</button>' +
        (l.photo ? ' <button class="btn btn--ghost btn--sm" data-rmphoto="' + l.id + '">Remover capa</button>' : '') +
        ' <button class="btn btn--ghost btn--sm" data-del="' + l.id + '">Excluir lote</button></td></tr>';
    }).join('');
  }

  // ---- Datas dos leilões (agenda + encerramento) ----
  function drawAuctionDates() {
    var groups = {};
    allLots.forEach(function (l) {
      var key = l.auctionNum != null ? 'n' + l.auctionNum : 'l' + (l.auction || l.id);
      var g = groups[key];
      if (!g) g = groups[key] = { num: l.auctionNum, label: l.auction || '', ids: [], first: l, lots: 0, endsAt: 0 };
      g.ids.push(l.id);
      g.lots += 1;
      if (l.endsAt && (!g.endsAt || l.endsAt < g.endsAt)) g.endsAt = l.endsAt;
    });
    dateGroups = Object.keys(groups).map(function (k) {
      var g = groups[k];
      g.sortKey = window.NL_DATEINFO(g.first).sortKey;
      return g;
    }).sort(function (a, b) {
      return a.sortKey - b.sortKey || (Number(a.num) || 0) - (Number(b.num) || 0);
    });

    var body = document.getElementById('dates-body');
    body.innerHTML = dateGroups.length ? dateGroups.map(function (g, i) {
      var title = g.num != null ? 'Leilão ' + g.num : (g.label || 'Sem leilão');
      var end = g.endsAt || (g.first.endsAt || 0);
      var now = Date.now();
      var state = end && end <= now
        ? '<span class="tag tag--done">Encerrado</span>'
        : '<span class="tag tag--open">Programado</span>';
      return '<tr><td><strong>' + esc(title) + '</strong><br><small class="muted">' + esc(g.label || '—') + '</small></td>' +
        '<td>' + g.lots + '</td>' +
        '<td><input class="date-input" type="datetime-local" data-start-date="' + i + '" value="' + lotStartInput(g.first) + '" aria-label="Data e hora do ' + esc(title) + '"></td>' +
        '<td><input class="date-input" type="datetime-local" data-end-date="' + i + '" value="' + dtInput(end) + '" aria-label="Encerramento dos lances do ' + esc(title) + '"></td>' +
        '<td><button class="btn btn--primary btn--sm" type="button" data-save-dates="' + i + '">Salvar</button><br>' + state + '</td></tr>';
    }).join('') : '<tr><td colspan="5" class="muted">Nenhum lote cadastrado.</td></tr>';

    var totalLots = dateGroups.reduce(function (n, g) { return n + g.lots; }, 0);
    var countEl = document.getElementById('bulk-count');
    if (countEl) {
      countEl.textContent = dateGroups.length + (dateGroups.length === 1 ? ' leilão' : ' leilões') +
        ' (' + totalLots + (totalLots === 1 ? ' lote' : ' lotes') + ')';
    }
    var bStart = document.getElementById('bulk-date-start');
    var bEnd = document.getElementById('bulk-date-end');
    if (bStart && bEnd && !bStart.value && !bEnd.value && dateGroups.length) {
      var upcoming = dateGroups.filter(function (g) { return g.endsAt && g.endsAt > Date.now(); });
      var first = upcoming[0] || dateGroups[0];
      bStart.value = lotStartInput(first.first);
      bEnd.value = dtInput(first.endsAt || first.first.endsAt);
    }
    datesDrawn = true;
  }

  document.getElementById('dates-body').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-save-dates]');
    if (!btn) return;
    var i = Number(btn.getAttribute('data-save-dates'));
    var g = dateGroups[i];
    if (!g) return;
    var msg = document.getElementById('dates-msg');
    var startEl = document.querySelector('[data-start-date="' + i + '"]');
    var endEl = document.querySelector('[data-end-date="' + i + '"]');
    var start = startEl && startEl.value;
    var end = endEl && endEl.value;
    if (!start || !end) {
      msg.textContent = 'Informe a data/hora do leilão e o encerramento dos lances.';
      msg.className = 'form__msg form__msg--err';
      return;
    }
    var sd = new Date(start), ed = new Date(end);
    if (isNaN(sd) || isNaN(ed)) {
      msg.textContent = 'Data inválida. Confira os campos.';
      msg.className = 'form__msg form__msg--err';
      return;
    }
    if (ed <= sd) {
      ed = autoEnd(sd, g.endsAt || g.first.endsAt || 0);
      if (endEl) endEl.value = dtInput(ed);
      msg.textContent = 'Encerramento ajustado automaticamente para ' + fmtDate(ed) + '.';
      msg.className = 'form__msg';
    }
    btn.disabled = true;
    msg.textContent = 'Salvando datas…';
    msg.className = 'form__msg';
    saveGroupDates(g, sd, ed).then(function () {
      datesDrawn = false; lotDatesDrawn = false;
      return loadLots();
    }).then(function () {
      buildWins(); drawLots(); drawWins(); drawAuctionDates(); drawLotDates();
      msg.textContent = 'Datas salvas. O site já mostra a nova data em todas as páginas.';
      msg.className = 'form__msg form__msg--ok';
      nlToast('✅ Data alterada — o site já mostra a nova data em todas as páginas.');
    }).catch(function (err) {
      msg.textContent = 'Não foi possível salvar as datas: ' + errText(err);
      msg.className = 'form__msg form__msg--err';
      nlToast('⚠️ Não foi possível salvar as datas: ' + errText(err), 'err');
    }).then(function () { btn.disabled = false; });
  });

  // Ao mudar a data/hora do leilão, o encerramento acompanha quando ficaria antes dele
  // (mesma hora do encerramento anterior, no novo dia).
  function liveAdjust(startEl, endEl, oldEndMs, msg) {
    if (!startEl || !endEl || !startEl.value) return;
    var sd = new Date(startEl.value);
    if (isNaN(sd)) return;
    var ed = endEl.value ? new Date(endEl.value) : NaN;
    if (!isNaN(ed) && ed > sd) return;
    var ed2 = autoEnd(sd, oldEndMs);
    endEl.value = dtInput(ed2);
    if (msg) {
      msg.textContent = 'Encerramento ajustado automaticamente para ' + fmtDate(ed2) + ' (o anterior era antes da nova data do leilão).';
      msg.className = 'form__msg';
    }
  }
  document.getElementById('dates-body').addEventListener('change', function (e) {
    var s = e.target.closest('[data-start-date]');
    if (!s) return;
    var i = Number(s.getAttribute('data-start-date'));
    var g = dateGroups[i];
    if (!g) return;
    liveAdjust(s, document.querySelector('[data-end-date="' + i + '"]'), g.endsAt || g.first.endsAt || 0, document.getElementById('dates-msg'));
  });
  var bulkStart = document.getElementById('bulk-date-start');
  var bulkEnd = document.getElementById('bulk-date-end');
  if (bulkStart && bulkEnd) {
    bulkStart.addEventListener('change', function () {
      liveAdjust(bulkStart, bulkEnd, bulkEnd.value ? Date.parse(bulkEnd.value) : 0, document.getElementById('bulk-dates-msg'));
    });
  }

  // ---- Atualização em massa: mesma data para todos os leilões ----
  var bulkApply = document.getElementById('bulk-dates-apply');
  if (bulkApply) {
    bulkApply.addEventListener('click', function () {
      var msg = document.getElementById('bulk-dates-msg');
      var start = val('bulk-date-start');
      var end = val('bulk-date-end');
      if (!dateGroups.length) {
        msg.textContent = 'Nenhum leilão carregado. Use "Atualizar" e tente de novo.';
        msg.className = 'form__msg form__msg--err';
        return;
      }
      if (!start || !end) {
        msg.textContent = 'Informe a nova data/hora do leilão e o novo encerramento.';
        msg.className = 'form__msg form__msg--err';
        return;
      }
      var sd = new Date(start), ed = new Date(end);
      if (isNaN(sd) || isNaN(ed)) {
        msg.textContent = 'Data inválida. Confira os campos.';
        msg.className = 'form__msg form__msg--err';
        return;
      }
      // Encerramento no passado ou antes do leilão: ajusta por leilão em vez de bloquear.
      var autoClose = ed <= sd;
      var totalLots = dateGroups.reduce(function (n, g) { return n + g.lots; }, 0);
      var startTxt = sd.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });
      var endTxt = autoClose ? 'ajustado por leilão, mantendo a hora atual' : ed.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });
      if (!confirm('Aplicar a data ' + startTxt + ' (encerramento ' + endTxt + ') a todos os ' +
        dateGroups.length + ' leilões (' + totalLots + ' lotes)?\n\nAs datas atuais serão substituídas.')) return;

      var groups = dateGroups.slice();
      bulkApply.disabled = true;
      msg.textContent = 'Atualizando ' + groups.length + ' leilões…';
      msg.className = 'form__msg';
      var chain = Promise.resolve();
      groups.forEach(function (g, i) {
        chain = chain.then(function () {
          msg.textContent = 'Atualizando leilão ' + (i + 1) + ' de ' + groups.length + '…';
          var edg = autoClose ? autoEnd(sd, g.endsAt || g.first.endsAt || 0) : ed;
          return saveGroupDates(g, sd, edg);
        });
      });
      chain.then(function () {
        datesDrawn = false; lotDatesDrawn = false;
        return loadLots();
      }).then(function () {
        buildWins(); drawLots(); drawWins(); drawAuctionDates(); drawLotDates();
        msg.textContent = 'Pronto: ' + groups.length + ' leilões e ' + totalLots +
          ' lotes atualizados. O site já mostra a nova data.' + (autoClose ? ' Encerramento de cada leilão mantido na mesma hora do dia.' : '');
        msg.className = 'form__msg form__msg--ok';
        nlToast('✅ Data alterada: ' + groups.length + ' leilões (' + totalLots + ' lotes) atualizados no site.');
      }).catch(function (err) {
        datesDrawn = false; lotDatesDrawn = false;
        loadLots().then(function () {
          buildWins(); drawLots(); drawWins(); drawAuctionDates(); drawLotDates();
        }, function () {});
        msg.textContent = 'Falha na atualização em massa: ' + errText(err) +
          ' Alguns leilões podem ter sido alterados.';
        msg.className = 'form__msg form__msg--err';
        nlToast('⚠️ Falha na atualização em massa: ' + errText(err), 'err');
      }).then(function () { bulkApply.disabled = false; });
    });
  }

  document.getElementById('dates-refresh').addEventListener('click', function () {
    datesDrawn = false; lotDatesDrawn = false;
    renderAll();
  });

  // ---- Datas por lote (individual): data/hora de leilão + encerramento de um lote específico ----
  var lotDatesDrawn = false;
  var lotDatesFiltered = [];
  var selectedLots = {};   // lotId -> true (marcados para atualização em massa por lote)
  function lotDateLabel(l, sd) {
    var dd = pad2(sd.getDate()), mm = pad2(sd.getMonth() + 1);
    if (l.auctionNum != null) return 'Leilão ' + l.auctionNum + ' — ' + dd + '/' + mm;
    if (/—\s*\d{2}\/\d{2}/.test(l.auction || '')) return l.auction.replace(/—\s*\d{2}\/\d{2}(?:\/\d{4})?/, '— ' + dd + '/' + mm);
    return l.auction || '';
  }
  function lotGroupKey(l) { return l.auctionNum != null ? 'n' + l.auctionNum : 'l' + (l.auction || l.id); }
  function drawLotDates() {
    var sel = document.getElementById('lotdates-auction');
    var search = document.getElementById('lotdates-search');
    var msg = document.getElementById('lotdates-msg');
    if (msg) { msg.textContent = ''; msg.className = 'form__msg'; }

    // Leilões na lista (mesmos grupos da tabela acima, na mesma ordem).
    var groups = {};
    allLots.forEach(function (l) {
      var k = lotGroupKey(l);
      if (!groups[k]) groups[k] = { key: k, num: l.auctionNum, label: l.auction || '', first: l, lots: 0 };
      groups[k].lots += 1;
    });
    Object.keys(groups).forEach(function (k) { groups[k].sortKey = window.NL_DATEINFO(groups[k].first).sortKey; });
    var keys = Object.keys(groups).sort(function (a, b) { return groups[a].sortKey - groups[b].sortKey; });
    var current = sel.value || 'all';
    sel.innerHTML = '<option value="all">Todos os lotes</option>' + keys.map(function (k) {
      var g = groups[k];
      var t = g.num != null ? 'Leilão ' + g.num : (g.label || 'Sem leilão');
      return '<option value="' + esc(k) + '">' + esc(t) + ' · ' + g.lots + ' lote(s)</option>';
    }).join('');
    if (Array.prototype.some.call(sel.options, function (o) { return o.value === current; })) sel.value = current;

    var q = search.value.toLowerCase();
    lotDatesFiltered = allLots.filter(function (l) {
      if (sel.value !== 'all' && lotGroupKey(l) !== sel.value) return false;
      if (!q) return true;
      return textMatches([l.title, 'lote ' + l.n, l.auction, String(l.n)], q);
    }).sort(function (a, b) {
      return (groups[lotGroupKey(a)].sortKey - groups[lotGroupKey(b)].sortKey) ||
        (parseInt(a.n, 10) || 0) - (parseInt(b.n, 10) || 0);
    });

    var now = Date.now();
    var selCount = Object.keys(selectedLots).length;
    document.getElementById('lotdates-count').textContent = allLots.length
      ? lotDatesFiltered.length + ' de ' + allLots.length + ' lote(s)' + (selCount ? ' · ' + selCount + ' selecionado(s)' : '')
      : '';
    document.getElementById('lotdates-body').innerHTML = lotDatesFiltered.length
      ? lotDatesFiltered.map(function (l, i) {
          var ended = l.endsAt && l.endsAt <= now;
          return '<tr><td><input type="checkbox" data-lot-select="' + l.id + '"' + (selectedLots[l.id] ? ' checked' : '') +
            ' aria-label="Selecionar lote ' + esc(l.n) + '"></td>' +
            '<td class="nowrap"><strong>Lote ' + esc(l.n) + '</strong></td>' +
            '<td>' + esc(l.title) + (l.auction ? '<br><small class="muted">' + esc(l.auction) + '</small>' : '') + '</td>' +
            '<td><input class="date-input" type="datetime-local" data-lot-start="' + i + '" value="' + lotStartInput(l) + '" aria-label="Data e hora do leilão do lote ' + esc(l.n) + '"></td>' +
            '<td><input class="date-input" type="datetime-local" data-lot-end="' + i + '" value="' + dtInput(l.endsAt) + '" aria-label="Encerramento dos lances do lote ' + esc(l.n) + '"></td>' +
            '<td><button class="btn btn--primary btn--sm" type="button" data-save-lot="' + i + '">Salvar</button><br>' +
            (ended ? '<span class="tag tag--done">Encerrado</span>' : '<span class="tag tag--open">Programado</span>') + '</td></tr>';
        }).join('')
      : '<tr><td colspan="6" class="muted">' + (allLots.length ? 'Nenhum lote encontrado para os filtros.' : 'Nenhum lote cadastrado.') + '</td></tr>';
    updateLotSelection();
    lotDatesDrawn = true;
  }
  // Atualiza o contador de selecionados, o botão de aplicar e o "selecionar todos" visível.
  function updateLotSelection() {
    var n = Object.keys(selectedLots).length;
    var span = document.getElementById('bulk-lots-count');
    var apply = document.getElementById('bulk-dates-lots');
    var quick = document.getElementById('quick-dates-apply');
    var clear = document.getElementById('lotdates-clearsel');
    if (span) span.textContent = n;
    if (apply) apply.disabled = !n;
    if (quick) quick.disabled = !n;
    if (clear) clear.disabled = !n;
    var countEl = document.getElementById('lotdates-count');
    if (countEl && allLots.length) {
      countEl.textContent = lotDatesFiltered.length + ' de ' + allLots.length + ' lote(s)' + (n ? ' · ' + n + ' selecionado(s)' : '');
    }
    var all = document.getElementById('lotdates-all');
    if (all) {
      var selVis = lotDatesFiltered.filter(function (l) { return selectedLots[l.id]; }).length;
      all.checked = lotDatesFiltered.length > 0 && selVis === lotDatesFiltered.length;
      all.indeterminate = selVis > 0 && selVis < lotDatesFiltered.length;
    }
  }
  document.getElementById('lotdates-all').addEventListener('change', function () {
    var on = this.checked;
    lotDatesFiltered.forEach(function (l) { if (on) selectedLots[l.id] = true; else delete selectedLots[l.id]; });
    drawLotDates();
  });
  // Marcar lotes pelos NÚMEROS (ex.: "1, 3, 12" ou "1 3 12").
  // Respeita o filtro atual: com um leilão selecionado, marca só os números dele
  // (o nº de lote se repete entre os leilões); em "Todos os lotes", marca todos os iguais.
  document.getElementById('lotdates-mark').addEventListener('click', function () {
    var msg = document.getElementById('lotdates-msg');
    var raw = document.getElementById('lotdates-nums').value || '';
    var nums = raw.split(/[^\d]+/).filter(Boolean).map(function (s) { return parseInt(s, 10); })
      .filter(function (n) { return n > 0; });
    if (!nums.length) {
      msg.textContent = 'Digite os números dos lotes (ex.: 1, 3, 12).';
      msg.className = 'form__msg form__msg--err';
      return;
    }
    var achou = [], faltou = [], count = 0, multiplos = false;
    nums.forEach(function (n) {
      var hits = lotDatesFiltered.filter(function (l) { return parseInt(String(l.n), 10) === n; });
      if (hits.length) {
        hits.forEach(function (lot) { selectedLots[lot.id] = true; count += 1; });
        achou.push(String(n).padStart(2, '0'));
        if (hits.length > 1) multiplos = true;
      } else faltou.push(String(n).padStart(2, '0'));
    });
    document.getElementById('lotdates-nums').value = '';
    drawLotDates();
    msg.textContent = 'Marcados: ' + count + ' lote(s) — nº ' + achou.join(', ') + '.' +
      (multiplos ? ' Alguns nº existem em vários leilões: selecione um leilão no filtro para marcar só dele.' : '') +
      (faltou.length ? ' Não encontrados na lista exibida: ' + faltou.join(', ') + '.' : '') +
      ' Escolha a data em Atualização em massa e clique em "Aplicar aos lotes selecionados".';
    msg.className = 'form__msg form__msg--ok';
  });
  document.getElementById('lotdates-nums').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); document.getElementById('lotdates-mark').click(); }
  });
  document.getElementById('lotdates-clearsel').addEventListener('click', function () {
    selectedLots = {};
    drawLotDates();
  });
  // Aplica a mesma data/hora de leilão + encerramento a todos os lotes marcados
  // (selecionados). Usada pelo botão rápido (ao lado de "Marcar") e pelo de massa.
  function applyDatesToSelected(sd, ed, msg, btn) {
    var ids = Object.keys(selectedLots);
    if (!ids.length) return Promise.resolve(false);
    // Encerramento no passado ou antes do leilão: ajusta por lote em vez de bloquear.
    var autoClose = ed <= sd;
    var startTxt = sd.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });
    var endTxt = autoClose ? 'ajustado por lote, mantendo a hora atual' : ed.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });
    if (!confirm('Aplicar a data ' + startTxt + ' (encerramento ' + endTxt + ') aos ' +
      ids.length + ' lote(s) selecionado(s)?\n\nAs datas atuais desses lotes serão substituídas.')) return Promise.resolve(false);
    if (btn) btn.disabled = true;
    msg.textContent = 'Atualizando ' + ids.length + ' lote(s)…';
    msg.className = 'form__msg';
    var chain = Promise.resolve();
    ids.forEach(function (id, i) {
      chain = chain.then(function () {
        msg.textContent = 'Atualizando lote ' + (i + 1) + ' de ' + ids.length + '…';
        var l = lotsById[id];
        if (!l) return null; // lote excluído no meio do caminho: pula
        var edl = autoClose ? autoEnd(sd, l.endsAt || 0) : ed;
        return A.setLotDates(l.id, {
          auction_date: isoDay(sd),
          auction_time: pad2(sd.getHours()) + ':' + pad2(sd.getMinutes()),
          auction_label: lotDateLabel(l, sd),
          ends_at: edl.toISOString()
        });
      });
    });
    return chain.then(function () {
      selectedLots = {};
      datesDrawn = false; lotDatesDrawn = false;
      return loadLots();
    }).then(function () {
      buildWins(); drawLots(); drawWins(); drawAuctionDates(); drawLotDates();
      msg.textContent = 'Pronto: ' + ids.length + ' lote(s) atualizado(s). O site já mostra a nova data nesses lotes.';
      msg.className = 'form__msg form__msg--ok';
      nlToast('✅ Data alterada: ' + ids.length + ' lote(s) atualizado(s) — o site já mostra a nova data.');
    }).catch(function (err) {
      datesDrawn = false; lotDatesDrawn = false;
      loadLots().then(function () {
        buildWins(); drawLots(); drawWins(); drawAuctionDates(); drawLotDates();
      }, function () {});
      msg.textContent = 'Falha na atualização por seleção: ' + errText(err) +
        ' Alguns lotes podem ter sido alterados.';
      msg.className = 'form__msg form__msg--err';
      nlToast('⚠️ Falha na atualização por seleção: ' + errText(err), 'err');
    }).then(function () { updateLotSelection(); });
  }
  // Valida os campos de data e chama o aplicador compartilhado.
  function quickApply(fieldStart, fieldEnd, msg, btn) {
    var start = val(fieldStart), end = val(fieldEnd);
    if (!Object.keys(selectedLots).length) {
      msg.textContent = 'Marque os lotes primeiro — por número, busca ou caixinha na lista.';
      msg.className = 'form__msg form__msg--err';
      return;
    }
    if (!start || !end) {
      msg.textContent = 'Informe a data/hora do leilão e o encerramento dos lances.';
      msg.className = 'form__msg form__msg--err';
      return;
    }
    var sd = new Date(start), ed = new Date(end);
    if (isNaN(sd) || isNaN(ed)) {
      msg.textContent = 'Data inválida. Confira os campos.';
      msg.className = 'form__msg form__msg--err';
      return;
    }
    applyDatesToSelected(sd, ed, msg, btn);
  }
  document.getElementById('bulk-dates-lots').addEventListener('click', function () {
    quickApply('bulk-date-start', 'bulk-date-end', document.getElementById('bulk-dates-msg'), this);
  });
  // Botão rápido "Aplicar data aos selecionados", ao lado do botão Marcar (por nº).
  document.getElementById('quick-dates-apply').addEventListener('click', function () {
    quickApply('quick-date-start', 'quick-date-end', document.getElementById('lotdates-msg'), this);
  });
  // Ao mudar a data rápida, o encerramento acompanha (mesma regra do bloco de massa).
  var quickStart = document.getElementById('quick-date-start');
  var quickEnd = document.getElementById('quick-date-end');
  if (quickStart && quickEnd) {
    quickStart.addEventListener('change', function () {
      liveAdjust(quickStart, quickEnd, quickEnd.value ? Date.parse(quickEnd.value) : 0, document.getElementById('lotdates-msg'));
    });
  }
  document.getElementById('lotdates-auction').addEventListener('change', drawLotDates);
  document.getElementById('lotdates-search').addEventListener('input', drawLotDates);
  document.getElementById('lotdates-body').addEventListener('change', function (e) {
    var cb = e.target.closest('[data-lot-select]');
    if (cb) {
      var lotId = Number(cb.getAttribute('data-lot-select'));
      if (cb.checked) selectedLots[lotId] = true; else delete selectedLots[lotId];
      updateLotSelection();
      return;
    }
    var s = e.target.closest('[data-lot-start]');
    if (!s) return;
    var i = Number(s.getAttribute('data-lot-start'));
    var l = lotDatesFiltered[i];
    if (!l) return;
    liveAdjust(s, document.querySelector('[data-lot-end="' + i + '"]'), l.endsAt || 0, document.getElementById('lotdates-msg'));
  });
  document.getElementById('lotdates-body').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-save-lot]');
    if (!btn) return;
    var i = Number(btn.getAttribute('data-save-lot'));
    var l = lotDatesFiltered[i];
    if (!l) return;
    var msg = document.getElementById('lotdates-msg');
    var startEl = document.querySelector('[data-lot-start="' + i + '"]');
    var endEl = document.querySelector('[data-lot-end="' + i + '"]');
    var start = startEl && startEl.value;
    var end = endEl && endEl.value;
    if (!start || !end) {
      msg.textContent = 'Informe a data/hora do leilão e o encerramento deste lote.';
      msg.className = 'form__msg form__msg--err';
      return;
    }
    var sd = new Date(start), ed = new Date(end);
    if (isNaN(sd) || isNaN(ed)) {
      msg.textContent = 'Data inválida. Confira os campos.';
      msg.className = 'form__msg form__msg--err';
      return;
    }
    if (ed <= sd) {
      ed = autoEnd(sd, l.endsAt || 0);
      if (endEl) endEl.value = dtInput(ed);
      msg.textContent = 'Encerramento ajustado automaticamente para ' + fmtDate(ed) + '.';
      msg.className = 'form__msg';
    }
    btn.disabled = true;
    msg.textContent = 'Salvando datas do lote ' + l.n + '…';
    msg.className = 'form__msg';
    A.setLotDates(l.id, {
      auction_date: isoDay(sd),
      auction_time: pad2(sd.getHours()) + ':' + pad2(sd.getMinutes()),
      auction_label: lotDateLabel(l, sd),
      ends_at: ed.toISOString()
    }).then(function () {
      datesDrawn = false; lotDatesDrawn = false;
      return loadLots();
    }).then(function () {
      buildWins(); drawLots(); drawWins(); drawAuctionDates(); drawLotDates();
      msg.textContent = 'Datas salvas no lote ' + l.n + '. O site já mostra a nova data neste lote.';
      msg.className = 'form__msg form__msg--ok';
      nlToast('✅ Data alterada no lote ' + l.n + ' — o site já mostra a nova data.');
    }).catch(function (err) {
      msg.textContent = 'Não foi possível salvar as datas do lote: ' + errText(err);
      msg.className = 'form__msg form__msg--err';
      nlToast('⚠️ Não foi possível salvar as datas do lote: ' + errText(err), 'err');
    }).then(function () { btn.disabled = false; });
  });

  document.getElementById('lots-body').addEventListener('click', function (e) {
    var btn = e.target.closest('button');
    if (!btn) return;
    var del = btn.getAttribute('data-del'), rm = btn.getAttribute('data-rmphoto'), ph = btn.getAttribute('data-photo');
    if (del) {
      var lot = lotsById[del];
      if (!confirm('Excluir definitivamente o lote ' + (lot ? lot.n + ' — ' + lot.title : del) + '? Os lances dele também serão apagados.')) return;
      A.removeLot(Number(del)).then(function () { datesDrawn = false; return renderAll(); }, function (err) { alert('Não foi possível excluir: ' + errText(err)); });
    } else if (rm) {
      A.removeCover(lotsById[rm]).then(renderAll, function (err) { alert('Não foi possível remover: ' + errText(err)); });
    } else if (ph) {
      pickPhotoFor(lotsById[ph]);
    }
  });

  // ---- Fotos: redimensiona no navegador e envia ao bucket lot-photos ----
  function readImageScaled(file, maxW, cb) {
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, maxW / img.width);
        var canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(function (blob) { cb(blob); }, 'image/jpeg', 0.85);
      };
      img.onerror = function () { cb(null); };
      img.src = reader.result;
    };
    reader.onerror = function () { cb(null); };
    reader.readAsDataURL(file);
  }

  var hiddenFile = document.createElement('input');
  hiddenFile.type = 'file';
  hiddenFile.accept = 'image/*';
  hiddenFile.style.display = 'none';
  document.body.appendChild(hiddenFile);
  function pickPhotoFor(lot) {
    if (!lot) return;
    hiddenFile.value = '';
    hiddenFile.onchange = function () {
      var f = hiddenFile.files[0];
      if (!f) return;
      readImageScaled(f, 1600, function (blob) {
        if (!blob) { alert('Não foi possível ler a imagem.'); return; }
        A.uploadCover(lot, blob).then(renderAll, function (err) { alert('Falha no envio da foto: ' + errText(err)); });
      });
    };
    hiddenFile.click();
  }

  function renderAll() {
    var lots = loadLots().then(function () {
      buildWins(); drawLots(); drawWins(); fillSimLots();
      if (!datesDrawn) drawAuctionDates();
      if (!lotDatesDrawn) drawLotDates();
      return renderBids();
    });
    var cl = loadClients();
    var done = Promise.all([lots, cl]).then(function (r) { if (r[1]) drawClients(); });
    return Promise.all([renderStats(), renderViews(), done]).catch(function (err) {
      console.error(err);
    });
  }

  // ---- Lance fictício manual (supera lance real) ----
  function fillSimLots() {
    var sel = document.getElementById('sim-lot');
    if (!sel || !allLots.length) return;
    var keep = sel.value;
    sel.innerHTML = '<option value="">Selecione o lote…</option>' + allLots.map(function (l) {
      var info = leaders[l.id] ? ' · Lance real: ' + money(leaders[l.id].amount) : '';
      return '<option value="' + l.id + '">Lote ' + esc(l.n) + ' — ' + esc(l.title) + info + '</option>';
    }).join('');
    if (keep) sel.value = keep;
  }
  var simManualBtn = document.getElementById('sim-manual-bid');
  if (simManualBtn) {
    simManualBtn.addEventListener('click', function () {
      var msg = document.getElementById('sim-manual-msg');
      var lotId = parseInt(document.getElementById('sim-lot').value, 10);
      var amount = parseFloat(document.getElementById('sim-amount').value) || 0;
      if (!lotId || amount <= 0) {
        msg.textContent = 'Selecione o lote e informe o valor.';
        msg.className = 'form__msg form__msg--err';
        return;
      }
      var lot = lotsById[lotId];
      if (!lot) { msg.textContent = 'Lote não encontrado.'; msg.className = 'form__msg form__msg--err'; return; }
      if (!SIM) { msg.textContent = 'Simulador não disponível.'; msg.className = 'form__msg form__msg--err'; return; }
      var ok = SIM.manualBid({
        id: lot.id, n: lot.n, title: lot.title, auction: lot.auction || '',
        basePrice: lot.basePrice, increment: lot.increment || 100, endsAt: lot.endsAt || 0
      }, amount);
      if (ok) {
        msg.textContent = 'Lance fictício de ' + money(amount) + ' registrado no lote ' + lot.n + ' (supera lance real).';
        msg.className = 'form__msg form__msg--ok';
        nlToast('Lance manual fictício de ' + money(amount) + ' no lote ' + lot.n + '.');
        renderAll();
      } else {
        msg.textContent = 'Não foi possível registrar o lance. Inicie a simulação primeiro.';
        msg.className = 'form__msg form__msg--err';
      }
    });
  }

  // Adicionar lote (publicado imediatamente; encerra em 48 h)
  var addForm = document.getElementById('form-add-lot');
  addForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var msg = document.getElementById('add-msg');
    var cat = document.getElementById('a-cat').value;
    var title = document.getElementById('a-title').value.trim();
    var price = parseInt(document.getElementById('a-price').value, 10) || 0;
    if (!title || price <= 0) {
      msg.textContent = 'Informe o título e um lance inicial maior que zero.'; msg.className = 'form__msg form__msg--err'; return;
    }
    var mediaByCat = { carro: 'c2', moto: 'm1', pesado: 'p1', nautico: 'c1' };
    var ends = new Date(Date.now() + 48 * 3600000);
    var dd = String(ends.getDate()).padStart(2, '0') + '/' + String(ends.getMonth() + 1).padStart(2, '0');
    var row = {
      title: title,
      category: cat,
      year: document.getElementById('a-year').value.trim() || null,
      km: document.getElementById('a-km').value.trim() || null,
      city: document.getElementById('a-city').value.trim() || null,
      price: price,
      media: mediaByCat[cat] || 'c1',
      auction_label: 'Leilão cadastrado no painel — ' + dd,
      auction_date: ends.toISOString().slice(0, 10),
      ends_at: ends.toISOString(),
      ends_label: '+48h',
      status: 'published'
    };
    var photoFile = document.getElementById('a-photo').files[0];
    var submit = addForm.querySelector('[type="submit"]');
    submit.disabled = true;
    A.addLot(row).then(function (created) {
      if (!photoFile) return created;
      return new Promise(function (resolve) { readImageScaled(photoFile, 1600, resolve); }).then(function (blob) {
        return blob ? A.uploadCover({ id: created.id, photos: [] }, blob).then(function () { return created; }) : created;
      });
    }).then(function () {
      addForm.reset();
      msg.textContent = 'Lote adicionado e publicado! Ele já aparece na listagem pública.';
      msg.className = 'form__msg form__msg--ok';
      datesDrawn = false; lotDatesDrawn = false;
      renderAll();
    }, function (err) {
      msg.textContent = 'Não foi possível adicionar: ' + errText(err);
      msg.className = 'form__msg form__msg--err';
    }).then(function () { submit.disabled = false; });
  });

  // ---- Atualização automática da tela ----
  var viewTimer = null;
  var cbView = document.getElementById('auto-view');
  var selInt = document.getElementById('auto-interval');
  var status = document.getElementById('auto-status');
  function restartTimers() {
    if (viewTimer) { clearInterval(viewTimer); viewTimer = null; }
    var ms = Math.max(5000, parseInt(selInt.value, 10) || 10000);
    if (cbView.checked) viewTimer = setInterval(function () { if (!document.hidden) renderAll(); }, ms);
    status.textContent = cbView.checked ? 'Ativo: tela atualizando a cada ' + (ms / 1000) + 's (KPIs, visualizações, arremates, clientes e lances).' : 'Atualização automática parada.';
  }
  cbView.addEventListener('change', restartTimers);
  selInt.addEventListener('change', restartTimers);

  document.getElementById('admin-logout').addEventListener('click', function (e) {
    e.preventDefault();
    if (viewTimer) clearInterval(viewTimer);
    window.NLAdmin.logout().then(function () { location.href = 'admin-login.html'; });
  });

  // ---- Navegação do painel: botões no topo rolam até cada seção e marcam a atual ----
  (function () {
    var bar = document.querySelector('.adminnav');
    if (!bar) return;
    var links = [].slice.call(bar.querySelectorAll('.adminnav__btn[data-goto]'));
    var secs = links.map(function (a) { return document.getElementById(a.getAttribute('data-goto')); }).filter(Boolean);
    bar.addEventListener('click', function (e) {
      var a = e.target.closest('.adminnav__btn[data-goto]');
      if (!a) return;
      e.preventDefault();
      var sec = document.getElementById(a.getAttribute('data-goto'));
      if (!sec) return;
      sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (history.replaceState) history.replaceState(null, '', '#' + a.getAttribute('data-goto'));
    });
    function setActive(id) {
      links.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('data-goto') === id); });
    }
    if ('IntersectionObserver' in window) {
      var spy = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) setActive(en.target.id); });
      }, { rootMargin: '-25% 0px -65% 0px' });
      secs.forEach(function (s) { spy.observe(s); });
    }
  })();


})();

