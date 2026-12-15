/* Horizontal project row: arrows, counter, and click-drag with a mouse. */
(function () {
  var row = document.getElementById('work');
  if (!row) return;
  var cards = Array.prototype.slice.call(row.querySelectorAll('.slab'));
  var prev = document.getElementById('row-prev'), next = document.getElementById('row-next');
  var cur = document.getElementById('row-cur');
  // scroll-padding can't use the parent's width in CSS, so match it to the row's side padding here
  function pad() {
    var pl = getComputedStyle(row).paddingLeft;
    row.style.scrollPaddingInline = pl;
  }
  pad();
  row.scrollLeft = 0;
  addEventListener('resize', pad);
  var smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

  function index() {
    var left = row.scrollLeft, best = 0, d = Infinity;
    cards.forEach(function (c, i) {
      var x = Math.abs(c.offsetLeft - cards[0].offsetLeft - left);
      if (x < d) { d = x; best = i; }
    });
    return best;
  }
  function go(i) {
    i = Math.max(0, Math.min(cards.length - 1, i));
    row.scrollTo({ left: cards[i].offsetLeft - cards[0].offsetLeft, behavior: smooth });
  }
  function update() {
    var i = index();
    cur.textContent = i + 1;
    prev.disabled = row.scrollLeft < 4;
    next.disabled = row.scrollLeft > row.scrollWidth - row.clientWidth - 4;
  }
  prev.addEventListener('click', function () { go(index() - 1); });
  next.addEventListener('click', function () { go(index() + 1); });
  row.addEventListener('scroll', function () { requestAnimationFrame(update); }, { passive: true });
  row.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(index() + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(index() - 1); }
  });

  // Mouse drag (touch and trackpads already scroll natively)
  var down = false, startX = 0, startLeft = 0, moved = false;
  row.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    down = true; moved = false; startX = e.clientX; startLeft = row.scrollLeft;
  });
  window.addEventListener('pointermove', function (e) {
    if (!down) return;
    var dx = e.clientX - startX;
    if (!moved && Math.abs(dx) > 6) { moved = true; row.classList.add('dragging'); }
    if (moved) row.scrollLeft = startLeft - dx;
  });
  window.addEventListener('pointerup', function (e) {
    if (!down) return;
    down = false;
    if (!moved) return;
    row.classList.remove('dragging');
    // A short flick is enough to move one card in the drag direction
    var dx = e.clientX - startX, from = Math.round(startLeft / (cards[1].offsetLeft - cards[0].offsetLeft));
    go(Math.abs(dx) > 80 ? from + (dx < 0 ? 1 : -1) : index());
  });
  // A drag should not open the project
  row.addEventListener('click', function (e) { if (moved) { e.preventDefault(); moved = false; } }, true);

  update();
})();
