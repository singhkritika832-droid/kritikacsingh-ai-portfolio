/*
 * Proofroom screen runtime
 * A small, dependency-free renderer for the Proofroom case-study screens.
 * Each screen page holds its markup in <template id="screen"> and a
 * `class Component extends DCLogic` with renderVals(). This file renders
 * the template ({{holes}}, <sc-for>, <sc-if>, onclick/onchange handlers)
 * and re-renders in place on setState, keeping inputs and sliders alive.
 */
(function () {
  'use strict';

  function DCLogic(props) {
    this.props = props || {};
    this.state = {};
  }
  DCLogic.prototype.setState = function (patch) {
    var next = typeof patch === 'function' ? patch(this.state, this.props) : patch;
    this.state = Object.assign({}, this.state, next);
    if (this.__schedule) this.__schedule();
  };
  DCLogic.prototype.forceUpdate = function () { if (this.__schedule) this.__schedule(); };
  window.DCLogic = DCLogic;

  var HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  var WHOLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;

  function lookup(expr, scope) {
    expr = expr.trim();
    if (expr === 'true') return true;
    if (expr === 'false') return false;
    if (expr === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(expr)) return Number(expr);
    if (/^'.*'$|^".*"$/.test(expr)) return expr.slice(1, -1);
    var parts = expr.split('.');
    var v = scope;
    for (var i = 0; i < parts.length; i++) {
      if (v == null) return undefined;
      v = v[parts[i]];
    }
    return v;
  }

  function interp(str, scope) {
    return str.replace(HOLE, function (_, e) {
      var v = lookup(e, scope);
      return v == null ? '' : String(v);
    });
  }

  function renderChildren(node, scope, out) {
    for (var c = node.firstChild; c; c = c.nextSibling) {
      var r = render(c, scope);
      for (var i = 0; i < r.length; i++) out.push(r[i]);
    }
    return out;
  }

  function render(node, scope) {
    if (node.nodeType === 3) {
      var t = node.data;
      return [document.createTextNode(t.indexOf('{{') < 0 ? t : interp(t, scope))];
    }
    if (node.nodeType !== 1) return [];
    var tag = node.localName;

    if (tag === 'sc-for') {
      var m = WHOLE.exec(node.getAttribute('list') || '');
      var list = m ? lookup(m[1], scope) : null;
      var as = node.getAttribute('as') || 'item';
      var out = [];
      if (list && list.length) {
        for (var i = 0; i < list.length; i++) {
          var s = Object.create(scope);
          s[as] = list[i];
          s.$index = i;
          renderChildren(node, s, out);
        }
      }
      return out;
    }
    if (tag === 'sc-if') {
      var mc = WHOLE.exec(node.getAttribute('value') || '');
      var cond = mc ? lookup(mc[1], scope) : false;
      return cond ? renderChildren(node, scope, []) : [];
    }

    var el = document.createElementNS(node.namespaceURI, node.localName);
    var attrs = node.attributes;
    for (var a = 0; a < attrs.length; a++) {
      var name = attrs[a].name, val = attrs[a].value;
      if (name.indexOf('hint-') === 0) continue;
      if (val.indexOf('{{') < 0) { el.setAttribute(name, val); continue; }
      var whole = WHOLE.exec(val);
      if (/^on[a-z]+$/.test(name)) {
        var fn = whole ? lookup(whole[1], scope) : null;
        if (typeof fn === 'function') {
          el.__dc = el.__dc || {};
          el.__dc[name.slice(2)] = fn;
        }
        continue;
      }
      if (name === 'data-dc-options' && whole) {
        el.__options = lookup(whole[1], scope) || [];
        continue;
      }
      if (whole) {
        var v = lookup(whole[1], scope);
        if (name === 'value') { el.__value = v == null ? '' : String(v); el.setAttribute('value', el.__value); continue; }
        if (name.indexOf('aria-') === 0) { el.setAttribute(name, v == null ? '' : String(v)); continue; }
        if (v === false || v == null) continue;
        el.setAttribute(name, v === true ? '' : String(v));
      } else {
        el.setAttribute(name, interp(val, scope));
      }
    }
    var kids = renderChildren(node.content || node, scope, []);
    for (var k = 0; k < kids.length; k++) el.appendChild(kids[k]);
    if (el.__options) {
      el.__options.forEach(function (o) {
        var op = document.createElement('option');
        op.value = String(o.v); op.textContent = o.label;
        el.appendChild(op);
      });
    }
    if (el.__value != null && 'value' in el) el.value = el.__value;
    return [el];
  }

  // Update `old` in place to match `next`, so focused inputs and dragged sliders survive.
  function morphChildren(oldP, newP) {
    var i = 0;
    while (newP.firstChild) {
      var n = newP.firstChild;
      var o = oldP.childNodes[i];
      if (!o) { oldP.appendChild(n); i++; continue; }
      if (o.nodeType !== n.nodeType || (o.nodeType === 1 && o.nodeName !== n.nodeName)) {
        oldP.replaceChild(n, o); i++; continue;
      }
      if (o.nodeType === 3) {
        if (o.data !== n.data) o.data = n.data;
        newP.removeChild(n); i++; continue;
      }
      morphEl(o, n);
      newP.removeChild(n); i++;
    }
    while (oldP.childNodes.length > i) oldP.removeChild(oldP.lastChild);
  }
  function morphEl(o, n) {
    var oa = o.attributes, na = n.attributes, j;
    for (j = oa.length - 1; j >= 0; j--) if (!n.hasAttribute(oa[j].name)) o.removeAttribute(oa[j].name);
    for (j = 0; j < na.length; j++) if (o.getAttribute(na[j].name) !== na[j].value) o.setAttribute(na[j].name, na[j].value);
    o.__dc = n.__dc;
    morphChildren(o, n);
    if (n.__value != null && 'value' in o && o.value !== n.__value && document.activeElement !== o) o.value = n.__value;
  }

  function mount(root, tpl, Component, props) {
    var comp = new Component(props || {});
    var queued = false;
    function draw() {
      queued = false;
      var vals = comp.renderVals();
      var frag = document.createElement('div');
      var kids = renderChildren(tpl.content, vals, []);
      for (var i = 0; i < kids.length; i++) frag.appendChild(kids[i]);
      if (!root.firstChild) { while (frag.firstChild) root.appendChild(frag.firstChild); }
      else morphChildren(root, frag);
      if (comp.componentDidUpdate) comp.componentDidUpdate();
    }
    comp.__schedule = function () { if (!queued) { queued = true; Promise.resolve().then(draw); } };

    function find(target, type) {
      for (var el = target; el && el !== root.parentNode; el = el.parentNode) {
        if (el.__dc && el.__dc[type]) return { el: el, fn: el.__dc[type] };
      }
      return null;
    }
    root.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href="#"]');
      if (a) e.preventDefault();
      var h = find(e.target, 'click');
      if (h) h.fn.call(h.el, e);
    });
    root.addEventListener('keydown', function (e) {
      var h = find(e.target, 'keydown');
      if (h) h.fn.call(h.el, e);
    });
    root.addEventListener('input', function (e) {
      var t = e.target;
      if (t.tagName === 'SELECT') return;
      var fn = t.__dc && (t.__dc.change || t.__dc.input);
      if (fn) fn.call(t, e);
    });
    root.addEventListener('change', function (e) {
      var t = e.target;
      if (t.tagName !== 'SELECT' && t.type !== 'checkbox' && t.type !== 'radio') return;
      var fn = t.__dc && t.__dc.change;
      if (fn) fn.call(t, e);
    });

    draw();
    if (comp.componentDidMount) comp.componentDidMount();
    return comp;
  }

  window.ProofroomScreen = {
    start: function (Component) {
      var tpl = document.getElementById('screen');
      var root = document.getElementById('app');
      if (!tpl || !root || typeof Component !== 'function') return;
      mount(root, tpl, Component, {});
      // Tell an embedding page how tall this screen is.
      function report() {
        if (window.parent !== window) {
          window.parent.postMessage({ proofroom: true, height: document.documentElement.scrollHeight }, '*');
        }
      }
      report();
      if (window.ResizeObserver) new ResizeObserver(report).observe(document.body);
    }
  };
})();
