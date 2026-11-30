(function () {
  'use strict';
  var loader = document.getElementById('page-loader');
  if (!loader) return;
  var hidden = false;

  function hide() {
    if (hidden) return;
    hidden = true;
    loader.classList.add('is-hidden');
    setTimeout(function () { loader.remove(); }, 500);
  }

  var targets = [
    { id: 'lot-detail', path: /lote\.html/ },
    { id: 'lots-grid', path: /lotes\.html/ },
    { id: 'agenda-events', path: /leiloes\.html/ },
    { id: 'featured-grid', path: /index\.html|\/$|^\/$/ }
  ];

  function waitContent() {
    var p = location.pathname + location.search;
    for (var i = 0; i < targets.length; i++) {
      if (targets[i].path.test(p)) {
        var el = document.getElementById(targets[i].id);
        if (!el || !el.children.length) {
          setTimeout(waitContent, 100);
          return;
        }
        break;
      }
    }
    hide();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', waitContent);
  } else {
    waitContent();
  }

  setTimeout(hide, 2500);
})();
