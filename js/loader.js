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

  function waitAboveFold() {
    var fold = window.innerHeight || 900;
    var imgs = document.querySelectorAll('img');
    var pending = 0;
    var done = function () { if (--pending <= 0) hide(); };
    Array.prototype.forEach.call(imgs, function (img) {
      if (img.complete && img.naturalWidth > 0) return;
      var rect = img.getBoundingClientRect();
      if (rect.top > fold + 100) return;
      pending++;
      img.addEventListener('load', done);
      img.addEventListener('error', done);
    });
    if (pending === 0) hide();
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
          setTimeout(waitContent, 120);
          return;
        }
        break;
      }
    }
    waitAboveFold();
  }

  if (document.readyState === 'complete') waitContent();
  else window.addEventListener('load', waitContent);

  setTimeout(hide, 6000);
})();
