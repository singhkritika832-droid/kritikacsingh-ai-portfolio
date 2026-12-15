/*
 * Interaction videos
 * <video data-motion> plays when it scrolls into view and when you hover
 * (or keyboard-focus) its card. Videos inside a [data-motion-group] play one
 * after another, like one flow across several screens.
 *
 * Each pass plays twice per visit, then rests on its first frame, so nothing
 * moves forever; hovering or scrolling back plays it again.
 * With "reduce motion" switched on, videos only play on hover or focus.
 */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var PASSES = 2;

  function Player(videos, host) {
    this.v = videos; this.host = host; this.i = 0; this.pass = 0; this.on = false;
    var self = this;
    videos.forEach(function (v, idx) {
      v.muted = true; v.playsInline = true; v.loop = false;
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      v.addEventListener('ended', function () { self.next(idx); });
    });
  }
  Player.prototype.start = function () {
    if (this.on) return;
    this.on = true; this.pass = 0; this.i = 0;
    this.play(0);
  };
  Player.prototype.play = function (idx) {
    var v = this.v[idx];
    if (v.preload === 'none') v.preload = 'auto';
    try { v.currentTime = 0; } catch (e) {}
    var pr = v.play();
    if (pr && pr.catch) pr.catch(function () {});
  };
  Player.prototype.next = function (idx) {
    if (!this.on) return;
    if (idx + 1 < this.v.length) { this.i = idx + 1; this.play(this.i); return; }
    this.pass++;
    if (this.pass < PASSES) { this.i = 0; this.play(0); return; }
    this.rest();
  };
  Player.prototype.rest = function () {
    this.on = false;
    this.v.forEach(function (v) {
      v.pause();
      if (v.poster) { if (!v.paused || v.currentTime > 0) v.load(); } // back to the still poster
      else { try { v.currentTime = 0; } catch (e) {} }
    });
  };

  function init() {
    var seen = [];
    var players = [];
    document.querySelectorAll('[data-motion-group]').forEach(function (g) {
      var vids = Array.prototype.slice.call(g.querySelectorAll('video[data-motion]'));
      vids.forEach(function (v) { seen.push(v); });
      if (vids.length) players.push(new Player(vids, g));
    });
    document.querySelectorAll('video[data-motion]').forEach(function (v) {
      if (seen.indexOf(v) < 0) players.push(new Player([v], v));
    });

    players.forEach(function (p) {
      var card = p.host.closest('a, figure, .feature') || p.host;
      card.addEventListener('mouseenter', function () { p.start(); });
      card.addEventListener('focusin', function () { p.start(); });
      if (reduce) card.addEventListener('mouseleave', function () { p.rest(); });
    });

    if (reduce || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var p = e.target.__player;
        if (e.isIntersecting) p.start();
        else p.rest();
      });
    }, { threshold: 0.45 });
    players.forEach(function (p) { p.host.__player = p; io.observe(p.host); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
