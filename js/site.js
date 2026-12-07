/* Page behaviour: box + WhatsApp ordering, cannolo maker controls, sugar, reveals. */
(() => {
  'use strict';
  const PHONE = '27829021872';
  const PRICE = 35;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wa = text => `https://wa.me/${PHONE}?text=${encodeURIComponent(text)}`;

  $$('[data-wa]').forEach(a => { a.href = wa(a.dataset.wa); a.target = '_blank'; a.rel = 'noopener'; });

  /* ---------- Box ---------- */
  const FLAVOURS = {
    pistachio: { name: 'Pistachio', shell: 'golden', cream: 'ricotta', topping: 'pistachio' },
    choc: { name: 'Traditional Choc', shell: 'golden', cream: 'ricotta', topping: 'choc' },
    caramel: { name: 'Caramel Peanut Butter', shell: 'dark', cream: 'caramel', topping: 'peanut' },
    strawberry: { name: 'Strawberry & Cream', shell: 'dark', cream: 'strawberry', topping: 'sprinkle' },
  };
  const KEY = 'crazy-italians-box';
  let box = [];
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(saved)) box = saved.filter(l => l && typeof l.name === 'string' && l.qty > 0);
  } catch { /* storage blocked or corrupt: start empty */ }

  const dlg = $('#box');
  const drawBox = () => {
    const n = box.reduce((s, l) => s + l.qty, 0);
    $$('[data-count]').forEach(c => { c.textContent = n; });
    $('#boxList').replaceChildren(...box.map((l, i) => {
      const li = document.createElement('li');
      li.innerHTML = '<div><b></b><small></small></div><div class="qty"><button type="button" data-d="-1">&minus;</button><span></span><button type="button" data-d="1">+</button></div>';
      $('b', li).textContent = l.name;
      $('small', li).textContent = l.detail || '';
      $('span', li).textContent = l.qty;
      $$('button', li).forEach(b => {
        b.setAttribute('aria-label', (b.dataset.d > 0 ? 'One more ' : 'One less ') + l.name);
        b.onclick = () => { l.qty += +b.dataset.d; if (l.qty < 1) box.splice(i, 1); saveBox(); $(`#boxList li:nth-child(${i + 1}) [data-d="${b.dataset.d}"]`)?.focus(); };
      });
      return li;
    }));
    $('#boxEmpty').hidden = n > 0;
    $('#boxFoot').hidden = n === 0;
    $('#boxTotal').textContent = 'R' + n * PRICE;
    $('#boxSend').href = wa('Ciao! I\'d like to order:\n' + box.map(l => `${l.qty} x ${l.name}${l.detail ? ` (${l.detail})` : ''}`).join('\n') + `\n\nThat's ${n} cannoli. Estimated total from the website: R${n * PRICE}. When and where can I get them?`);
  };
  const saveBox = () => { try { localStorage.setItem(KEY, JSON.stringify(box)); } catch { /* storage blocked */ } drawBox(); };
  const addToBox = (name, detail = '') => {
    const hit = box.find(l => l.name === name && l.detail === detail);
    if (hit) hit.qty++; else box.push({ name, detail, qty: 1 });
    saveBox();
    $$('[data-count]').forEach(c => { c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); });
    toast(`${name} is in your box`);
  };
  let toastT;
  const toast = msg => { const t = $('#toast'); t.textContent = msg; t.classList.add('in'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('in'), 2200); };

  $$('[data-add]').forEach(b => { b.onclick = () => addToBox(FLAVOURS[b.dataset.add].name); });
  $$('[data-open-box]').forEach(b => { b.onclick = () => dlg.showModal(); });
  $$('[data-close-box]').forEach(b => b.addEventListener('click', () => dlg.close()));
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  drawBox();

  /* ---------- Event enquiry ---------- */
  const form = $('#eventForm');
  const today = new Date();
  form.date.min = new Date(today - today.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  form.addEventListener('submit', e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    const lines = [`Ciao! I'm ${f.name}.`, `I'm after: ${f.type}`, f.date && `Date: ${f.date}`, f.guests && `People: ${f.guests}`, f.suburb && `Suburb: ${f.suburb}`];
    window.open(wa(lines.filter(Boolean).join('\n')), '_blank', 'noopener');
  });

  /* ---------- Cannolo maker ---------- */
  const STEPS = ['shell', 'cream', 'topping', 'sugar', 'box'];
  const OPTS = {
    shell: [['golden', 'Golden', '#c88947'], ['dark', 'Chocolate', '#4a281b']],
    cream: [['ricotta', 'Ricotta', '#fbf4e2'], ['caramel', 'Caramel peanut', '#d9aa74'], ['strawberry', 'Strawberry', '#f3a6b2']],
    topping: [['pistachio', 'Pistachio', '#a9bd3f'], ['choc', 'Chocolate drops', '#3a1d13'], ['peanut', 'Peanut crunch', '#c8893f'], ['sprinkle', 'Red sprinkles', '#d3202b']],
  };
  const HOLD = {
    cream: ['Hold to pipe', 'Press and hold here, or on the cannolo', 'Squeeze'],
    topping: ['Hold to dip', 'Keep holding until both ends are covered', 'Roll it'],
    sugar: ['Hold to dust', 'Drag over the cannolo to shake harder', 'More. More.'],
  };
  const GLOW = { ricotta: '#d39a52', caramel: '#e07a2c', strawberry: '#f5a8b1' };
  const make = $('#make'), opts = $('#opts'), hold = $('#hold'), fillEl = $('#holdFill'), label = $('#holdLabel'), hint = $('#hint'), canvas = $('#cannolo');
  const fresh = () => ({ shell: 'golden', cream: 'ricotta', topping: 'pistachio', p: { cream: 0, topping: 0, sugar: 0 } });
  let st = fresh(), step = 'shell', view = null, holding = false, shake = 0, reached = 0;

  const label4 = k => OPTS[k].find(o => o[0] === st[k])[1];
  const recipe = () => {
    const known = Object.values(FLAVOURS).find(f => f.shell === st.shell && f.cream === st.cream && f.topping === st.topping);
    if (known) return { name: known.name, detail: st.p.sugar > .05 ? 'made by me, with sugar' : 'made by me, no sugar' };
    return { name: 'The Crazy One', detail: `${label4('shell')} shell, ${label4('cream')} cream, ${label4('topping')}${st.p.sugar > .05 ? ', with sugar' : ', no sugar'}` };
  };
  const push = () => view?.update({ ...st, step, holding });

  function drawOpts() {
    const list = OPTS[step];
    if (!list) {
      opts.removeAttribute('role'); opts.removeAttribute('aria-label');
      const p = document.createElement('p');
      const r = recipe();
      p.textContent = step === 'sugar' ? 'Light dusting or full blizzard. Stop whenever it looks right.' : r.name === 'The Crazy One' ? `${r.detail}. Nobody else has this one.` : `You made our ${r.name}. Welcome to the family.`;
      const b = document.createElement('strong');
      b.textContent = r.name;
      opts.replaceChildren(...(step === 'box' ? [b, p] : [p]));
      return;
    }
    opts.setAttribute('role', 'radiogroup');
    opts.setAttribute('aria-label', 'Choose a ' + step);
    opts.replaceChildren(...list.map(([id, text, c]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', st[step] === id);
      b.tabIndex = st[step] === id ? 0 : -1;
      b.innerHTML = `<i style="--c:${c}"></i>${text}`;
      b.onclick = () => {
        st[step] = id;
        $$('button', opts).forEach(x => { const on = x === b; x.setAttribute('aria-checked', on); x.tabIndex = on ? 0 : -1; });
        make.style.setProperty('--glow', GLOW[st.cream]);
        push();
      };
      return b;
    }));
  }
  opts.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d || !OPTS[step]) return;
    e.preventDefault();
    const bs = $$('button', opts), n = bs[(bs.indexOf(document.activeElement) + d + bs.length) % bs.length];
    n.focus(); n.click();
  });

  function drawHold() {
    const h = HOLD[step], v = h ? st.p[step] : 1;
    fillEl.style.transform = `scaleX(${v})`;
    label.textContent = !h ? (step === 'shell' ? 'Use this shell' : 'Add to my box') : v >= 1 ? 'Next' : holding ? h[2] : h[0];
    hint.textContent = h ? h[1] : step === 'shell' ? 'Drag the shell to spin it' : 'R35 each';
    hint.hidden = false;
  }
  function go(next) {
    step = next; holding = false;
    reached = Math.max(reached, STEPS.indexOf(step));
    make.dataset.step = step;
    $$('#steps button').forEach((b, i) => {
      const k = b.dataset.go;
      b.toggleAttribute('aria-current', k === step);
      b.classList.toggle('done', i < STEPS.indexOf(step));
      b.disabled = i > reached;
    });
    drawOpts(); drawHold(); push();
  }
  $$('#steps button').forEach(b => { b.onclick = () => go(b.dataset.go); });

  /* A press fills while held. A quick tap or a keyboard press adds a chunk, so nobody has to hold. */
  let last = 0, raf = 0, pressAt = 0, pressStep = null;
  const advance = amount => {
    const before = st.p[step];
    st.p[step] = Math.min(1, before + amount);
    drawHold(); push();
    if (before < 1 && st.p[step] >= 1) {
      stop();
      const from = step;
      setTimeout(() => { if (step === from) go(STEPS[STEPS.indexOf(from) + 1]); }, 750);
    }
  };
  const tick = t => {
    if (!holding) return;
    const dt = Math.min(.05, (t - last) / 1000); last = t;
    shake *= .92;
    advance(dt * (step === 'sugar' ? .22 + Math.min(.9, shake) : step === 'cream' ? .42 : .5));
    if (holding) raf = requestAnimationFrame(tick);
  };
  const start = () => { if (!HOLD[step] || st.p[step] >= 1 || holding) return; holding = true; last = pressAt = performance.now(); drawHold(); push(); raf = requestAnimationFrame(tick); };
  const stop = () => { if (!holding) return; holding = false; cancelAnimationFrame(raf); drawHold(); push(); };
  hold.addEventListener('pointerdown', e => { if (e.button) return; pressStep = step; if (HOLD[step]) { hold.setPointerCapture(e.pointerId); start(); } });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => hold.addEventListener(ev, stop));
  hold.addEventListener('contextmenu', e => e.preventDefault());
  let busy = false;
  hold.addEventListener('click', e => {
    // Holding can finish a step and move on: letting go must not press the next step's button
    if (e.detail && pressStep !== step) return;
    if (HOLD[step]) {
      if (st.p[step] >= 1) { if (performance.now() - pressAt > 3000 || e.detail === 0) go(STEPS[STEPS.indexOf(step) + 1]); return; }
      if (e.detail === 0 || performance.now() - pressAt < 220) advance(.25);
      return;
    }
    if (step === 'shell') return go('cream');
    if (busy) return;
    busy = true;
    const r = recipe();
    addToBox(r.name, r.detail);
    view?.celebrate();
    setTimeout(() => { busy = false; st = { ...fresh(), shell: st.shell }; reached = 0; make.style.setProperty('--glow', GLOW.ricotta); go('shell'); }, 1700);
  });
  canvas.addEventListener('pointerdown', e => { if (!e.button && HOLD[step]) start(); });
  addEventListener('pointerup', stop); addEventListener('pointercancel', stop); addEventListener('blur', stop);
  canvas.addEventListener('pointermove', e => { if (holding && step === 'sugar') shake = Math.min(1.2, shake + Math.hypot(e.movementX, e.movementY) / 260); });

  $$('[data-preset]').forEach(b => {
    b.onclick = () => {
      const f = FLAVOURS[b.dataset.preset];
      st = { ...fresh(), shell: f.shell, cream: f.cream, topping: f.topping };
      reached = 0;
      make.style.setProperty('--glow', GLOW[st.cream]);
      go('shell');
      make.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
    };
  });
  go('shell');

  /* The 3D bundle only loads when the visitor gets close to it */
  const fail = () => { canvas.hidden = true; $('.make-fallback').hidden = false; };
  new IntersectionObserver((en, io) => {
    if (!en[0].isIntersecting) return;
    io.disconnect();
    const s = document.createElement('script');
    s.src = 'js/cannolo.bundle.js';
    s.onload = () => { try { view = window.CannoloView.create(canvas, { calm }); push(); } catch (err) { console.warn('3D view unavailable:', err); fail(); } };
    s.onerror = fail;
    document.head.append(s);
  }, { rootMargin: '900px' }).observe(make);

  /* ---------- Header, page colour, reveals ---------- */
  const top = $('.top');
  const onScroll = () => top.classList.toggle('stuck', scrollY > innerHeight * .75);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  const WASH = { 'flav-pist': '#eef1cf', 'flav-choc': '#e6dad2', 'flav-cara': '#f8e8d0', 'flav-straw': '#fde3e5' };
  const wash = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) $('.flavours').style.setProperty('--wash', WASH[e.target.classList[1]]); }), { rootMargin: '-45% 0px -50% 0px' });
  $$('.flav').forEach(f => wash.observe(f));

  if (!calm) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    $$('.sec-head, .inside-photo, .inside li, .find-text > *, .tile, .wall img, .faq > div, .final > *').forEach(el => {
      el.classList.add('rise');
      el.style.setProperty('--d', Math.min(4, [...el.parentNode.children].indexOf(el)) * 70 + 'ms');
      io.observe(el);
    });
    sugarFall();
  }

  /* Icing sugar drifting through the hero */
  function sugarFall() {
    const c = $('#sugar'), x = c.getContext('2d'), hero = $('.hero');
    let w, h, on = true, parts = [], id;
    const size = () => { const d = Math.min(devicePixelRatio, 1.5); w = c.clientWidth; h = c.clientHeight; c.width = w * d; c.height = h * d; x.setTransform(d, 0, 0, d, 0, 0); parts = Array.from({ length: Math.min(110, w / 11) }, () => ({ x: Math.random() * w, y: Math.random() * h, r: .5 + Math.random() ** 3 * 2.4, s: Math.random() * 6 })); };
    const frame = t => {
      x.clearRect(0, 0, w, h); x.fillStyle = '#fff';
      for (const p of parts) {
        p.y += .18 + p.r * .28; p.x += Math.sin(t / 1400 + p.s) * .22;
        if (p.y > h + 4) { p.y = -4; p.x = Math.random() * w; }
        x.globalAlpha = .25 + p.r * .2; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill();
      }
      if (on) id = requestAnimationFrame(frame);
    };
    size(); addEventListener('resize', size);
    new IntersectionObserver(e => { on = e[0].isIntersecting; cancelAnimationFrame(id); if (on) id = requestAnimationFrame(frame); }).observe(hero);
  }
})();
