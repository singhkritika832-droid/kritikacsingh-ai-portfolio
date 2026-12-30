/* Sections settle into view once, then the classes are removed so hover states work normally. */
(function () {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var els = document.querySelectorAll('.slab, .story > div, .facts, .fig, .chapter > h2, .chapter > .prose, .behaviour, .ds, .phones');
  var io = new IntersectionObserver(function (entries) {
    var n = 0;
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      var el = e.target;
      io.unobserve(el);
      el.style.transitionDelay = (n++ * 80) + 'ms';
      el.classList.add('in');
      el.addEventListener('transitionend', function done(ev) {
        if (ev.target !== el || ev.propertyName !== 'transform') return;
        el.removeEventListener('transitionend', done);
        el.classList.remove('reveal', 'in');
        el.style.transitionDelay = '';
      });
    });
  }, { rootMargin: '0px 0px -40px 0px' });
  Array.prototype.forEach.call(els, function (el) {
    if (el.parentElement.closest('.fig')) return;
    el.classList.add('reveal');
    io.observe(el);
  });
})();
