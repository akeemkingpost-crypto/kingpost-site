/* Kingpost site behavior that lives outside the design file:
   header that pins and shrinks, path picker, "How it works" build, missed-call demo reel,
   hero parallax where the browser can't do it in CSS, and the request form's thank-you. */
(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('kp-offers-js');
  function $(q, el) { return (el || document).querySelector(q); }
  function $$(q, el) { return Array.prototype.slice.call((el || document).querySelectorAll(q)); }
  function replay(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

  /* ---------- path picker ---------- */
  var NAMES = { web: 'Website Development', close: 'Intelligent Closing', growth: 'Complete Growth' };
  function showPath(p) {
    Object.keys(NAMES).forEach(function (k) { root.classList.remove('kp-path-' + k); });
    root.classList.add('kp-path-' + p);
    var paths = $('.kp-paths'); if (paths) paths.classList.add('kp-has-pick');
    $$('.kp-path').forEach(function (c) { c.classList.toggle('kp-chosen', c.getAttribute('data-path') === p); });
    var chip = $('.kp-pathchip');
    if (chip) { chip.style.display = 'inline-flex'; var n = $('.kp-pathname', chip); if (n) n.textContent = NAMES[p]; }
  }
  function pick(p) {
    if (!NAMES[p]) return;
    showPath(p);
    $$('.kp-path').forEach(function (c) { if (c.getAttribute('data-path') === p) replay(c, 'kp-pop'); });
    $$('.kp-offer').forEach(function (o) { o.classList.remove('kp-open'); });
    replay(document.getElementById('offer-' + p), 'kp-open');
    replay($('.kp-herosec'), 'kp-swap');
    try { sessionStorage.setItem('kp-path', p); } catch (e) {}
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-path]');
    if (a) pick(a.getAttribute('data-path'));
  }, true);

  /* ---------- header pins to the top and shrinks after a little scrolling ---------- */
  function setupHeader() {
    var hdr = $('.kp-hdr'); if (!hdr) return;
    var app = document.getElementById('app');
    function pad() { if (!hdr.classList.contains('kp-small')) app.style.paddingTop = hdr.offsetHeight + 'px'; }
    root.classList.add('kp-fixhdr'); pad();
    var ticking = false;
    function onScroll() {
      if (ticking) return; ticking = true;
      requestAnimationFrame(function () { ticking = false; hdr.classList.toggle('kp-small', window.scrollY > 60); });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', pad);
    if (window.ResizeObserver) new ResizeObserver(pad).observe(hdr);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(pad);
    onScroll();
  }

  /* ---------- hero parallax for browsers without CSS scroll timelines (Safari, Firefox) ---------- */
  function setupParallax() {
    var sec = $('.kp-herosec'), plx = $('.kp-plx', sec || undefined);
    if (!sec || !plx || reduce) return;
    if (window.CSS && CSS.supports && CSS.supports('animation-timeline: view()')) return;
    sec.classList.add('kp-js');
    var ticking = false;
    function move() {
      ticking = false;
      var r = sec.getBoundingClientRect(), vh = window.innerHeight;
      var t = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
      plx.style.transform = 'translateY(' + (-18 + 36 * t).toFixed(2) + '%)';
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(move); } }, { passive: true });
    move();
  }

  /* ---------- "How it works": the roof builds piece by piece as the steps light up ---------- */
  function setupHow() {
    var how = $('.kp-how'); if (!how || reduce || !('IntersectionObserver' in window)) return;
    var steps = $$('.kp-howsteps li', how);
    var io = new IntersectionObserver(function (ents) {
      if (!ents[0].isIntersecting) return;
      io.disconnect();
      how.classList.add('kp-anim'); how.setAttribute('data-n', '0');
      var n = 0;
      (function next() {
        n += 1;
        how.setAttribute('data-n', String(n));
        steps.forEach(function (li, i) { li.classList.toggle('kp-done', i < n - 1); li.classList.toggle('kp-cur', i === n - 1); });
        if (n < 5) setTimeout(next, 1500);
        else setTimeout(function () { steps.forEach(function (li) { li.classList.remove('kp-cur'); li.classList.add('kp-done'); }); }, 1500);
      })();
    }, { threshold: 0.35 });
    io.observe(how);
  }

  /* ---------- missed-call demo: phone screens and steps advance together ---------- */
  function setupDemo() {
    var sec = $('.kp-demosec'); if (!sec || reduce) return;
    var imgs = $$('.kp-demo img', sec), steps = $$('.kp-step', sec), reel = $('.kp-reel', sec);
    if (!imgs.length || !steps.length) return;
    sec.classList.add('kp-auto');
    imgs.forEach(function (im) { im.loading = 'eager'; });
    var i = 0, timer = null, visible = false;
    function go(k) {
      i = (k + steps.length) % steps.length;
      imgs.forEach(function (im, j) { im.classList.toggle('kp-on', j === Math.min(i, imgs.length - 1)); });
      steps.forEach(function (st, j) { st.classList.toggle('kp-on', j === i); });
      if (reel) reel.style.transform = 'translateY(' + (22 - steps[i].offsetTop) + 'px)';
    }
    function run() { clearInterval(timer); if (visible) timer = setInterval(function () { go(i + 1); }, 3200); }
    steps.forEach(function (st, j) {
      st.addEventListener('click', function () { go(j); run(); });
      st.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(j); run(); } });
    });
    go(0);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (ents) { visible = ents[0].isIntersecting; run(); }, { threshold: 0.2 }).observe(sec);
    } else { visible = true; run(); }
  }

  /* ---------- request form: send in the background and show a thank-you ---------- */
  function setupForm() {
    var form = $('.kp-reqform'); if (!form || !window.fetch || !window.FormData) return;
    var msg = $('.kp-reqmsg', form), btn = $('.kp-reqbtn', form);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }
      if (msg) msg.textContent = '';
      var url = form.getAttribute('action').replace('formsubmit.co/', 'formsubmit.co/ajax/');
      fetch(url, { method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(form) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          if (!res.ok || String(res.j.success) === 'false') throw new Error('not sent');
          var nameEl = form.querySelector('[name="Name"]');
          var first = nameEl && nameEl.value.trim().split(/\s+/)[0];
          var done = document.createElement('div');
          done.className = 'kp-reqdone';
          done.setAttribute('role', 'status');
          done.innerHTML = '<div style="font-family:\'Barlow Condensed\',sans-serif;font-weight:800;font-size:32px;line-height:1.05;text-transform:uppercase;color:#1E3A52">Got it' + (first ? ', <span class="kp-rn"></span>' : '') + '.</div>' +
            '<p style="margin:0;font-size:17px;line-height:1.55;color:#3A434B">Your request is in. Akeem will reach out soon to set up a quick call.</p>';
          if (first) done.querySelector('.kp-rn').textContent = first;
          form.style.display = 'none';
          form.parentNode.insertBefore(done, form.nextSibling);
        })
        .catch(function () {
          if (btn) { btn.disabled = false; btn.textContent = 'Request a call'; }
          if (msg) msg.textContent = 'That didn’t go through. Please try again, or email akeem@kingpost.llc.';
        });
    });
  }

  function start() {
    var p = null;
    try { p = sessionStorage.getItem('kp-path'); } catch (e) {}
    if (p && NAMES[p]) showPath(p);
    setupHeader(); setupParallax(); setupHow(); setupDemo(); setupForm();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 0); });
  else setTimeout(start, 0);
})();
