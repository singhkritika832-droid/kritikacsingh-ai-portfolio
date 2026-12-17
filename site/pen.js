/* Watercolour cursor: the cursor paints a soft, translucent wash in the site's colours.
   The colour drifts as you move, slow strokes pool wider, and the paint dries and fades.
   Fine pointers only, and off for people who prefer reduced motion. */
(function () {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Baby blue, peach, mint, lilac: the same family as the project cards
  var PALETTE = [[110, 172, 224], [255, 170, 128], [112, 198, 168], [168, 150, 224]];
  var OPACITY = 0.4;    // how strong the wash looks on the page
  var DRY = 0.024;      // how fast it fades each frame (bigger = faster)
  var IDLE_MS = 3000;   // stop drawing once everything has dried

  // The wash is painted solid on a hidden layer, then shown translucent,
  // so overlapping parts of one stroke stay even, like a single wet wash.
  var view = document.createElement('canvas');
  view.setAttribute('aria-hidden', 'true');
  view.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999;mix-blend-mode:multiply';
  document.body.appendChild(view);
  var vctx = view.getContext('2d');
  var wet = document.createElement('canvas');
  var wctx = wet.getContext('2d');
  var dpr = 1, running = false, last = null, lastMove = 0, hue = 0, width = 14;

  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    [view, wet].forEach(function (c) { c.width = innerWidth * dpr; c.height = innerHeight * dpr; });
    vctx.setTransform(1, 0, 0, 1, 0, 0);
    wctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    wctx.lineCap = 'round'; wctx.lineJoin = 'round';
  }
  size();
  addEventListener('resize', size);

  function colour() {
    var i = Math.floor(hue), j = (i + 1) % PALETTE.length, m = hue - i;
    var a = PALETTE[i], b = PALETTE[j];
    return 'rgb(' + [0, 1, 2].map(function (k) { return Math.round(a[k] + (b[k] - a[k]) * m); }).join(',') + ')';
  }

  addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    var p = { x: e.clientX, y: e.clientY };
    lastMove = performance.now();
    if (last) {
      var dist = Math.hypot(p.x - last.x, p.y - last.y);
      // Slow strokes pool into wider marks, fast ones thin out; ease between them
      var target = Math.max(6, 26 - Math.min(dist, 70) * 0.28);
      width += (target - width) * 0.15;
      hue = (hue + dist * 0.0009) % PALETTE.length;
      wctx.strokeStyle = colour();
      wctx.lineWidth = width;
      wctx.beginPath();
      wctx.moveTo(last.x, last.y);
      wctx.lineTo(p.x, p.y);
      wctx.stroke();
      // A wider, fainter halo where the water spreads beyond the pigment
      wctx.globalAlpha = 0.35;
      wctx.lineWidth = width * 1.8;
      wctx.stroke();
      wctx.globalAlpha = 1;
    }
    last = p;
    if (!running) { running = true; requestAnimationFrame(frame); }
  }, { passive: true });

  function clear() {
    last = null;
    wctx.clearRect(0, 0, innerWidth, innerHeight);
    vctx.clearRect(0, 0, view.width, view.height);
  }
  // Scrolling moves the page under the paint, so start on a clean sheet
  addEventListener('scroll', clear, { passive: true });
  document.addEventListener('mouseleave', function () { last = null; });

  function frame(now) {
    // Dry: fade the wet layer a little
    wctx.globalCompositeOperation = 'destination-out';
    wctx.fillStyle = 'rgba(0,0,0,' + DRY + ')';
    wctx.fillRect(0, 0, innerWidth, innerHeight);
    wctx.globalCompositeOperation = 'source-over';
    // Show it as a soft, translucent wash
    vctx.clearRect(0, 0, view.width, view.height);
    vctx.globalAlpha = OPACITY;
    vctx.filter = 'blur(' + (1.2 * dpr) + 'px)';
    vctx.drawImage(wet, 0, 0);
    vctx.filter = 'none';
    vctx.globalAlpha = 1;
    if (now - lastMove < IDLE_MS) requestAnimationFrame(frame);
    else { running = false; clear(); }
  }
})();
