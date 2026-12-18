/* Kingpost page runtime: a tiny renderer for the site's component (no outside libraries). */
(function () {
  var SVGNS = 'http://www.w3.org/2000/svg';
  var BOOL = { muted: 1, autoplay: 1, loop: 1, playsinline: 1, controls: 1, required: 1, disabled: 1, checked: 1, selected: 1, hidden: 1, open: 1, multiple: 1, readonly: 1, novalidate: 1, defer: 1, async: 1 };

  // Inline colors are written as rgb(r, g, b), the way the design editor stores them, so the dark-mode rules can find them.
  function rgbify(s) {
    return s.indexOf('#') < 0 ? s : s.replace(/#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g, function (m, h) {
      if (h.length < 5) h = h.split('').map(function (c) { return c + c; }).join('');
      var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
      if (h.length === 8) return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + (+(parseInt(h.slice(6, 8), 16) / 255).toFixed(3)) + ')';
      return 'rgb(' + r + ', ' + g + ', ' + b + ')';
    });
  }

  function flat(list, out) {
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (Array.isArray(c)) flat(c, out);
      else if (c == null || c === false || c === true) out.push({ t: '' });
      else if (typeof c === 'object') out.push(c);
      else out.push({ t: String(c) });
    }
    return out;
  }

  function h(tag, props, kids) { return { tag: tag, props: props || {}, kids: flat(kids || [], []) }; }

  function evName(name, tag, props) {
    var n = name.slice(2).toLowerCase();
    if (n === 'change' && (tag === 'textarea' || (tag === 'input' && !/^(radio|checkbox)$/.test(props.type || 'text')))) n = 'input';
    return n;
  }

  function setProp(el, name, val, old, vn, svg) {
    if (name === 'ref') return;
    if (name.slice(0, 2) === 'on' && name.length > 2) {
      var ev = evName(name, vn.tag, vn.props);
      el._l = el._l || {};
      if (!el._l[ev]) el.addEventListener(ev, function (e) { var f = el._l[e.type]; if (typeof f === 'function') f(e); });
      el._l[ev] = val;
      return;
    }
    if (name === 'className') name = 'class';
    if (name === 'htmlFor') name = 'for';
    if (name === 'style') { el.setAttribute('style', val == null ? '' : rgbify(String(val))); return; }
    if (!svg && (name === 'value' || name === 'checked' || name === 'muted' || name === 'selected')) {
      try { el[name] = name === 'value' ? (val == null ? '' : val) : !!(val === '' || val); } catch (e) {}
    }
    if (val == null || val === false) { el.removeAttribute(name); return; }
    if (val === true || (val === '' && BOOL[name.toLowerCase()])) { el.setAttribute(name, ''); return; }
    if (typeof val === 'function' || typeof val === 'object') return;
    el.setAttribute(name, String(val));
  }

  function create(vn, svg) {
    if (vn.t != null) { vn.el = document.createTextNode(vn.t); return vn.el; }
    svg = svg || vn.tag === 'svg';
    var el = svg ? document.createElementNS(SVGNS, vn.tag) : document.createElement(vn.tag);
    vn.el = el;
    for (var k in vn.props) setProp(el, k, vn.props[k], undefined, vn, svg);
    var inner = svg && vn.tag !== 'foreignObject';
    for (var i = 0; i < vn.kids.length; i++) el.appendChild(create(vn.kids[i], inner));
    if (vn.tag === 'video' && vn.props.muted != null) { try { el.muted = true; el.defaultMuted = true; } catch (e) {} }
    return el;
  }

  var mounts = [];
  function collectRefs(vn) {
    if (vn.t != null) return;
    if (typeof vn.props.ref === 'function') mounts.push([vn.props.ref, vn.el]);
    for (var i = 0; i < vn.kids.length; i++) collectRefs(vn.kids[i]);
  }
  function unmount(vn) {
    if (vn.t != null) return;
    if (typeof vn.props.ref === 'function') try { vn.props.ref(null); } catch (e) {}
    for (var i = 0; i < vn.kids.length; i++) unmount(vn.kids[i]);
  }

  function patch(parent, a, b, svg) {
    if (a.t != null && b.t != null) { b.el = a.el; if (a.t !== b.t) a.el.nodeValue = b.t; return; }
    if (a.t != null || b.t != null || a.tag !== b.tag) {
      var el = create(b, svg); parent.replaceChild(el, a.el); unmount(a); collectRefs(b); return;
    }
    var e = b.el = a.el;
    svg = svg || b.tag === 'svg';
    var k;
    for (k in a.props) if (!(k in b.props)) setProp(e, k, null, a.props[k], b, svg);
    for (k in b.props) if (a.props[k] !== b.props[k]) setProp(e, k, b.props[k], a.props[k], b, svg);
    if (a.props.ref !== b.props.ref) {
      if (typeof a.props.ref === 'function') try { a.props.ref(null); } catch (x) {}
      if (typeof b.props.ref === 'function') mounts.push([b.props.ref, e]);
    }
    var inner = svg && b.tag !== 'foreignObject';
    var n = Math.min(a.kids.length, b.kids.length), i;
    for (i = 0; i < n; i++) patch(e, a.kids[i], b.kids[i], inner);
    for (i = n; i < b.kids.length; i++) { e.appendChild(create(b.kids[i], inner)); collectRefs(b.kids[i]); }
    for (i = a.kids.length - 1; i >= n; i--) { e.removeChild(a.kids[i].el); unmount(a.kids[i]); }
  }

  function flushRefs() {
    var m = mounts; mounts = [];
    for (var i = 0; i < m.length; i++) try { m[i][0](m[i][1]); } catch (e) { console.error(e); }
  }

  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (p) {
    var part = typeof p === 'function' ? p(this.state, this.props) : p;
    this.state = Object.assign({}, this.state, part);
    this._queue();
  };
  DCLogic.prototype.forceUpdate = function () { this._queue(); };
  DCLogic.prototype._queue = function () {
    var self = this;
    if (self._q || !self._root) return;
    self._q = true;
    Promise.resolve().then(function () { self._q = false; self._render(); });
  };
  DCLogic.prototype._render = function () {
    var tree = h('div', { 'class': 'kp-root' }, this._tpl(this.renderVals()));
    if (!this._tree) {
      this._root.innerHTML = '';
      this._root.appendChild(create(tree, false));
      collectRefs(tree);
    } else {
      patch(this._root, this._tree, tree, false);
    }
    this._tree = tree;
    flushRefs();
  };

  function get(c, path) {
    var parts = path.split('.'), v = c[parts[0]];
    for (var i = 1; i < parts.length; i++) { if (v == null) return undefined; v = v[parts[i]]; }
    return v;
  }
  function str(v) { return v == null || v === false ? '' : String(v); }
  function scope(c, as, item, i) { var s = Object.create(c); s[as] = item; s.$index = i; return s; }

  window.KP = {
    h: h, get: get, str: str, scope: scope, DCLogic: DCLogic,
    mount: function (Comp, tpl, root) {
      var c = new Comp({});
      c._tpl = tpl; c._root = root;
      c._render();
      if (c.componentDidMount) c.componentDidMount();
      return c;
    }
  };
  window.DCLogic = DCLogic;
})();
