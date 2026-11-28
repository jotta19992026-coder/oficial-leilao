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

  function waitImages() {
    var imgs = document.querySelectorAll('img');
    var pending = 0;
    var done = function () { if (--pending <= 0) hide(); };
    Array.prototype.forEach.call(imgs, function (img) {
      if (img.complete && img.naturalWidth > 0) return;
      pending++;
      img.addEventListener('load', done);
      img.addEventListener('error', done);
    });
    if (pending === 0) hide();
  }

  var dynamicTargets = [
    { id: 'lot-detail', path: /lote\.html/ },
    { id: 'lots-grid', path: /lotes\.html/ },
    { id: 'agenda-events', path: /leiloes\.html/ },
    { id: 'featured-grid', path: /index\.html|\/$|^\/$/  }
  ];

  function waitContent() {
    var p = location.pathname + location.search;
    for (var i = 0; i < dynamicTargets.length; i++) {
      var t = dynamicTargets[i];
      if (t.path.test(p)) {
        var el = document.getElementById(t.id);
        if (!el || !el.children.length) {
          setTimeout(waitContent, 150);
          return;
        }
        break;
      }
    }
    waitImages();
  }

  if (document.readyState === 'complete') {
    waitContent();
  } else {
    window.addEventListener('load', waitContent);
  }

  setTimeout(hide, 8000);
})();
