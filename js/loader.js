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
    var imgs = document.querySelectorAll('.lot__img, .banner img, .lot-detail__img');
    if (!imgs.length) { hide(); return; }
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

  function start() {
    setTimeout(waitImages, 100);
  }

  if (document.readyState === 'complete') {
    start();
  } else {
    window.addEventListener('load', start);
  }

  setTimeout(hide, 4000);
})();
