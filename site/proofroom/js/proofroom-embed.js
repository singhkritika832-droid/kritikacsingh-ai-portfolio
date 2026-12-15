/*
 * Proofroom embeds
 * Turns <div data-proofroom="proofroom/review.html" data-width="1440" data-height="1180">
 * into a live, interactive screen scaled to fit its container.
 *
 * Put a still <img> inside the div as the fallback: it shows until the live
 * screen has loaded, and stays when the container is narrower than
 * data-min-width (the live desktop screens are unreadable on a phone).
 *
 * Options (data attributes):
 *   data-proofroom   path to the screen page (required)
 *   data-width       the screen's design width in px (default 1440)
 *   data-height      the screen's design height in px (default 1000)
 *   data-min-width   below this container width, keep the still image (default 0)
 *   data-max-scale   largest scale allowed (default 1)
 *   data-title       accessible name for the frame
 *
 * Elements marked [data-live-hint] in the same <figure> or .feature are shown
 * only while the live screen is on.
 */
(function () {
  'use strict';

  function setup(box) {
    if (box.__proofroom) return;
    box.__proofroom = true;
    var w = parseFloat(box.getAttribute('data-width')) || 1440;
    var h = parseFloat(box.getAttribute('data-height')) || 1000;
    var minW = parseFloat(box.getAttribute('data-min-width')) || 0;
    var maxScale = parseFloat(box.getAttribute('data-max-scale')) || 1;
    var still = box.querySelector('img');
    var scope = box.closest('figure, .feature') || box;
    var hints = scope.querySelectorAll('[data-live-hint]');
    var frame = null, loaded = false;

    box.style.position = 'relative';
    box.style.overflow = 'hidden';

    function setHints(on) {
      for (var i = 0; i < hints.length; i++) hints[i].hidden = !on;
    }

    function makeFrame() {
      frame = document.createElement('iframe');
      frame.src = box.getAttribute('data-proofroom');
      frame.title = box.getAttribute('data-title') || 'Interactive Proofroom screen';
      frame.loading = 'lazy';
      frame.setAttribute('scrolling', 'no');
      frame.style.cssText = 'position:absolute;top:0;left:0;border:0;display:block;transform-origin:0 0;background:transparent;opacity:0;transition:opacity .3s';
      frame.addEventListener('load', function () {
        loaded = true;
        frame.style.opacity = '1';
        if (still) still.style.visibility = 'hidden';
      });
      box.appendChild(frame);
    }

    function fit() {
      var avail = box.clientWidth;
      if (!avail) return;
      var live = avail >= minW;
      setHints(live);
      if (!live) {
        if (frame) frame.style.display = 'none';
        if (still) { still.style.visibility = ''; still.style.position = ''; }
        box.style.height = '';
        return;
      }
      if (!frame) makeFrame();
      frame.style.display = 'block';
      if (still) { still.style.visibility = loaded ? 'hidden' : ''; still.style.position = 'absolute'; still.style.top = '0'; still.style.left = '0'; still.style.width = '100%'; still.style.height = 'auto'; }
      var s = Math.min(maxScale, avail / w);
      frame.style.width = w + 'px';
      frame.style.height = h + 'px';
      frame.style.left = Math.max(0, (avail - w * s) / 2) + 'px';
      frame.style.transform = 'scale(' + s + ')';
      box.style.height = Math.ceil(h * s) + 'px';
    }
    fit();
    if (window.ResizeObserver) new ResizeObserver(fit).observe(box);
    else window.addEventListener('resize', fit);

    window.addEventListener('message', function (e) {
      if (!frame || e.source !== frame.contentWindow || !e.data || !e.data.proofroom) return;
      var nh = Math.ceil(e.data.height);
      if (nh && Math.abs(nh - h) > 2) { h = nh; fit(); }
    });
  }

  function init() {
    var boxes = document.querySelectorAll('[data-proofroom]');
    for (var i = 0; i < boxes.length; i++) setup(boxes[i]);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
