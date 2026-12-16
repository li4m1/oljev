/* =====================================================================
   oljev — app.js   (no dependencies)
   Content comes from content.js, films-meta.js and photos.js.
   Routes:  #/  #/film/<id>  #/photos  #/photo/<id>  #/info
   ===================================================================== */
(() => {
  'use strict';

  const SITE = window.OLJEV || {};
  const META = window.OLJEV_META || {};
  const PHOTOS = window.OLJEV_PHOTOS || [];
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const EASE = 'cubic-bezier(.7,0,.2,1)';
  const OUT = 'cubic-bezier(.16,1,.3,1)';
  const pad = (n) => String(n).padStart(2, '0');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const join = (parts, sep) => parts.filter(Boolean).join(sep);

  /* same rule as tools/build.mjs (asserted there) */
  const youtubeId = (url) => (String(url).match(/(?:youtu\.be\/|[?&]v=|\/(?:shorts|embed|live|v)\/)([\w-]{11})/) || [])[1];

  const instagramId = (url) => (String(url).match(/instagram\.com\/(?:[\w.]+\/)?(?:reel|p)\/([\w-]+)/) || [])[1];
  const MAX_PER_CATEGORY = 8;

  const perCat = {};
  const films = (SITE.films || [])
    .map((f) => ({ ...f, type: f.type || '', id: youtubeId(f.url) || instagramId(f.url), ig: !youtubeId(f.url) }))
    .filter((f) => f.id)
    .filter((f) => (perCat[f.type] = (perCat[f.type] || 0) + 1) <= MAX_PER_CATEGORY) // newest first wins
    .map((f, i, all) => {
      const m = META[f.id] || {};
      return {
        ...f,
        n: pad(all.slice(0, i + 1).filter((x) => x.type === f.type).length), // numbered within its category
        title: f.title || m.title || 'Untitled',
        client: f.client || m.channel || '',
        vertical: /\/shorts\//.test(f.url),
        still: f.still || `images/films/${f.id}.jpg`
      };
    });
  const cats = [...new Set(films.map((f) => f.type))];
  const catSize = (c) => films.filter((f) => f.type === c).length;
  const name = SITE.name || 'oljev';

  /* ------------------------------------------------------------------ */
  /* static text                                                         */
  /* ------------------------------------------------------------------ */

  $$('[data-count="films"]').forEach((el) => { el.textContent = pad(films.length); });
  $$('[data-count="photos"]').forEach((el) => { el.textContent = pad(PHOTOS.length); });
  $('[data-role]').textContent = SITE.role || '';
  $('[data-year]').textContent = new Date().getFullYear();
  $('[data-name]').textContent = name;
  $('[data-fit]').innerHTML = [...name].map((ch) => `<span class="l" aria-hidden="true">${esc(ch)}</span>`).join('');
  $('.slate-mark').setAttribute('aria-label', name);
  $('.bar-mark').textContent = name;
  if (SITE.placeholder) $('.badge').hidden = false;

  $('[data-statement]').textContent = SITE.statement || '';
  const contact = [
    SITE.email && `<a href="mailto:${esc(SITE.email)}">${esc(SITE.email)}</a>`,
    SITE.instagram && `<a href="https://www.instagram.com/${esc(SITE.instagram)}/" rel="noopener">Instagram @${esc(SITE.instagram)}</a>`
  ].filter(Boolean);
  // clients: each name once; a name that has films links to its newest one (films are newest first)
  const clientNames = SITE.clients && SITE.clients.length ? SITE.clients : [...new Set(films.map((f) => f.client).filter(Boolean))];
  const clients = clientNames.map((c) => {
    const f = films.find((x) => x.client === c);
    return f ? `<a href="#/film/${f.id}">${esc(c)}</a>` : esc(c);
  });
  const lists = { contact, services: (SITE.services || []).map(esc), clients };
  for (const [key, items] of Object.entries(lists)) {
    if (items.length) $(`[data-${key}]`).innerHTML = items.join('<br>');
    else $(`[data-if="${key}"]`).hidden = true;
  }

  /* clock — the REC dot beside it is pure CSS */
  const clock = $('[data-clock]');
  let fmt;
  try {
    fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: SITE.timezone || undefined, timeZoneName: 'short' });
  } catch { fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZoneName: 'short' }); }
  const tick = () => { clock.textContent = fmt.format(new Date()); };
  tick();
  setInterval(tick, 1000);

  /* ------------------------------------------------------------------ */
  /* films: grid + index                                                 */
  /* ------------------------------------------------------------------ */

  const grid = $('[data-films]');
  const index = $('[data-index]');
  grid.innerHTML = films.map((f, i) => `
    <li class="tile" style="--d:${(i % 2) * 110}ms">
      <a href="#/film/${f.id}" data-film="${i}" data-cursor="▶ Play" aria-label="Play ${esc(join([f.client, f.title], ' — '))}${f.year ? `, ${esc(f.year)}` : ''}">
        <span class="tile-frame"><img src="${esc(f.still)}" alt="" decoding="async"${i > 3 ? ' loading="lazy"' : ''}>${f.loop ? `<video src="${esc(f.loop)}" muted loop playsinline preload="none"></video>` : ''}</span>
        <span class="tile-cap mono"><span><span class="n dim">${f.n}</span>${esc(join([f.client, f.title], ' — '))}</span><span class="dim">${esc(join([f.type, f.year], ' · '))}</span></span>
      </a>
    </li>`).join('');
  index.innerHTML = films.map((f, i) => `
    <li><a href="#/film/${f.id}" data-film="${i}" data-client="${esc(f.client)}">
      <span class="n dim">${f.n}</span><span>${esc(f.client)}</span><span>${esc(f.title)}</span><span class="dim i-type">${esc(f.type)}</span><span class="dim i-year">${esc(f.year)}</span>
    </a></li>`).join('');

  /* index: hovering a row keeps the other films for the same artist half-lit */
  index.addEventListener('pointerover', (e) => {
    const row = e.target.closest('a');
    if (!row) return;
    $$('a', index).forEach((a) => a.classList.toggle('same', a !== row && !!row.dataset.client && a.dataset.client === row.dataset.client));
  });

  let layout = 'grid';
  $$('[data-layout]').forEach((b) => b.addEventListener('click', () => {
    layout = b.dataset.layout;
    $$('[data-layout]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    grid.hidden = layout !== 'grid';
    index.hidden = layout !== 'index';
    if (layout === 'grid') reveal();
  }));

  /* categories (film `type`): one tab each, only shown when there is more than one */
  let cat = cats[0];
  const catBar = $('[data-cats]');
  if (cats.length > 1) {
    catBar.innerHTML = cats.map((c) => `<button type="button" data-cat="${esc(c)}">${esc(c || 'Other')} <span class="dim">(${pad(catSize(c))})</span></button>`).join(' ');
    $$('[data-cat]').forEach((b) => b.addEventListener('click', () => { showCat(b.dataset.cat); reveal(); }));
  }
  function showCat(c) {
    cat = c;
    $$('[data-cat]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === c)));
    $$('[data-film]', grid).concat($$('[data-film]', index)).forEach((a) => { a.parentElement.hidden = films[a.dataset.film].type !== c; });
  }
  showCat(cat);

  /* hover loops (optional `loop` field) */
  $$('.tile a').forEach((a) => {
    const v = $('video', a);
    if (!v || !FINE) return;
    a.addEventListener('pointerenter', () => { v.play().then(() => a.classList.add('is-playing')).catch(() => {}); });
    a.addEventListener('pointerleave', () => { a.classList.remove('is-playing'); v.pause(); v.currentTime = 0; });
  });

  /* tiles wipe in once, after the loader */
  let ready = false;
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  function reveal() { if (ready) $$('.tile:not(.in)').forEach((t) => io.observe(t)); }

  /* ------------------------------------------------------------------ */
  /* photos: balanced columns, source order kept left → right            */
  /* ------------------------------------------------------------------ */

  const masonry = $('[data-photos]');
  let cols = 0;
  function layoutPhotos() {
    const n = innerWidth >= 1100 ? 3 : innerWidth >= 560 ? 2 : 1;
    if (n === cols) return;
    cols = n;
    const c = Array.from({ length: n }, () => ({ h: 0, html: '' }));
    PHOTOS.forEach((p, i) => {
      const col = c.reduce((a, b) => (b.h < a.h - 0.01 ? b : a));
      col.h += p.h / p.w;
      col.html += `<a class="ph" href="#/photo/${esc(p.id)}" data-photo="${i}" data-cursor="View" style="aspect-ratio:${p.w}/${p.h};background:${esc(p.tone)}">
        <img src="images/photos/${esc(p.id)}-m.jpg" srcset="images/photos/${esc(p.id)}-m.jpg 900w, images/photos/${esc(p.id)}-l.jpg 2200w"
             sizes="(min-width:1100px) 33vw, (min-width:560px) 50vw, 100vw" alt="${esc(p.alt)}" loading="lazy" decoding="async"></a>`;
    });
    masonry.innerHTML = c.map((x) => `<div class="col">${x.html}</div>`).join('');
    $$('img', masonry).forEach((img) => {
      if (img.complete && img.naturalWidth) img.classList.add('ok');
      else img.addEventListener('load', () => img.classList.add('ok'), { once: true });
    });
  }

  /* ------------------------------------------------------------------ */
  /* wordmark: fitted to the exact content width                          */
  /* ------------------------------------------------------------------ */

  const mark = $('[data-fit]');
  function fitMark() {
    const target = mark.parentElement.clientWidth; // the h1 = first grid column (full width on phones)
    mark.style.fontSize = '100px';
    /* the span is pulled left by its 0.03em margin, so its box must be 3px (at 100px) wider than the target */
    const fs = (100 * target) / (mark.getBoundingClientRect().width - 3);
    mark.style.fontSize = `${fs}px`;
    $('.slate').style.setProperty('--fs', `${fs}px`);
    frameLetters();
  }

  /* ------------------------------------------------------------------ */
  /* wordmark as a monitor wall: every letter is a window onto a film,    */
  /* the letters cut between films on an edit rhythm. All letters share   */
  /* one picture plane, so when they show the same film it reads as one   */
  /* continuous image through the whole name (hover a letter).            */
  /* ------------------------------------------------------------------ */

  const ls = $$('.l', mark);
  const now = $('[data-now]');
  const pool = films.map((f, i) => i);
  const stillLoaded = new Set(); // films whose still has loaded
  pool.forEach((i) => { const im = new Image(); im.onload = () => stillLoaded.add(i); im.src = films[i].still; });
  const shows = ls.map((_, k) => pool.length ? pool[k % pool.length] : -1); // film index per letter
  let held = -1; // film every letter shows while a letter is hovered
  let live = false;

  function frameLetters() {
    if (!ls.length) return;
    const r = ls.map((l) => l.getBoundingClientRect());
    const left = r[0].left, top = Math.min(...r.map((x) => x.top));
    const w = r[r.length - 1].right - left, h = Math.max(...r.map((x) => x.bottom)) - top;
    const bw = Math.max(w, (h * 16) / 9), bh = (bw * 9) / 16; // cover the whole name with a 16:9 still
    ls.forEach((l, k) => {
      l.style.backgroundSize = `${bw}px ${bh}px`;
      l.style.backgroundPosition = `${left - r[k].left + (w - bw) / 2}px ${top - r[k].top + (h - bh) / 2}px`;
    });
  }

  function paintLetter(k) {
    const i = held >= 0 ? held : shows[k];
    if (!live || i < 0) return;
    ls[k].style.backgroundImage = `url("${films[i].still}")`;
    ls[k].dataset.film = i;
  }
  const caption = (i) => { now.textContent = i >= 0 ? join([films[i].client, films[i].title], ' — ') : ''; };

  function cut() {
    if (held < 0 && !document.hidden && view === 'films' && th.hidden && pool.length > 1) {
      const k = Math.floor(Math.random() * ls.length);
      const free = pool.filter((i) => stillLoaded.has(i) && !shows.includes(i));
      const next = (free.length ? free : pool.filter((i) => i !== shows[k]))[Math.floor(Math.random() * (free.length || pool.length - 1))];
      if (next !== undefined) { shows[k] = next; paintLetter(k); caption(next); }
    }
    setTimeout(cut, 420 + Math.random() * 900); // irregular, like an edit, never a metronome
  }

  function startWall() { // after the loader: ink letters cut to footage one by one, left to right
    if (!pool.length) return;
    ls.forEach((l, k) => setTimeout(() => {
      live = true;
      paintLetter(k);
      mark.classList.add('is-live');
      if (k === ls.length - 1) { caption(shows[k]); if (!REDUCE) setTimeout(cut, 900); }
    }, REDUCE ? 0 : 160 + k * 140));
  }

  /* the letters' padded boxes overlap, so pick the letter whose centre is nearest the pointer */
  const letterAt = (x) => ls.reduce((b, l, k) => { const r = l.getBoundingClientRect(), d = Math.abs((r.left + r.right) / 2 - x); return d < b.d ? { k, d } : b; }, { k: 0, d: Infinity }).k;
  mark.dataset.cursor = '▶ Play';
  mark.addEventListener('click', (e) => { const i = held >= 0 ? held : shows[letterAt(e.clientX)]; if (live && i >= 0) location.hash = `#/film/${films[i].id}`; });
  if (FINE) {
    mark.addEventListener('pointermove', (e) => {
      const i = shows[letterAt(e.clientX)];
      if (!live || i === held) return;
      held = i;
      ls.forEach((_, j) => paintLetter(j));
      caption(held);
    });
    mark.addEventListener('pointerleave', () => { held = -1; ls.forEach((_, j) => paintLetter(j)); });
  }
  const barMark = $('.bar-mark');
  new IntersectionObserver(([e]) => {
    barMark.classList.toggle('is-hidden', e.isIntersecting && view === 'films');
  }, { rootMargin: `-${52}px 0px 0px 0px` }).observe(mark);

  /* ------------------------------------------------------------------ */
  /* views + router                                                      */
  /* ------------------------------------------------------------------ */

  let view = '';
  let navigated = false; // false while the first route came from a cold URL
  const TITLES = { films: `${name} — ${SITE.role || 'Films'}`, photos: `Photos — ${name}`, info: `Info — ${name}` };

  function show(v) {
    if (v === view) return;
    const first = !view;
    view = v;
    $$('[data-view]').forEach((s) => { s.hidden = s.dataset.view !== v; });
    $$('[data-nav]').forEach((a) => { if (a.dataset.nav === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    barMark.classList.toggle('is-hidden', v === 'films' && scrollY < mark.getBoundingClientRect().height);
    if (v === 'photos') layoutPhotos();
    if (v === 'films') { fitMark(); reveal(); }
    if (!first) {
      scrollTo(0, 0);
      if (!REDUCE) $('main').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: OUT });
    }
  }

  function route() {
    const hash = location.hash;
    if (hash && !hash.startsWith('#/')) return; // e.g. the skip link
    const [a, b] = hash.replace(/^#\/?/, '').split('/');
    if (a === 'film') {
      const i = films.findIndex((f) => f.id === b);
      show('films');
      closePhoto(true);
      if (i > -1) openFilm(i); else closeFilm();
    } else if (a === 'photo') {
      const i = PHOTOS.findIndex((p) => p.id === b);
      show('photos');
      closeFilm(true);
      if (i > -1) openPhoto(i); else closePhoto();
    } else {
      closeFilm();
      closePhoto();
      show(a === 'photos' ? 'photos' : a === 'info' ? 'info' : 'films');
      document.title = TITLES[view];
    }
  }

  /* leave an overlay: step back if we came from inside the site, else replace */
  function leave(to) {
    if (navigated) history.back();
    else { history.replaceState(null, '', to); route(); }
  }

  /* ------------------------------------------------------------------ */
  /* overlays: shared pieces                                              */
  /* ------------------------------------------------------------------ */

  let lastFocus = null;
  function lock(on) {
    if (on) { document.documentElement.classList.add('locked'); return; }
    document.documentElement.classList.remove('locked');
  }

  /* FLIP: move `el` from the rectangle `from` to where it is now. Same aspect → uniform scale. */
  function flipIn(el, from) {
    if (REDUCE) return Promise.resolve();
    if (!from) return el.animate([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: OUT }).finished;
    const to = el.getBoundingClientRect();
    const s = from.width / to.width;
    return el.animate([
      { transformOrigin: '0 0', transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${s})` },
      { transformOrigin: '0 0', transform: 'none' }
    ], { duration: 760, easing: EASE }).finished;
  }
  function flipOut(el, to) {
    if (REDUCE) return Promise.resolve();
    if (!to) return el.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.97)' }], { duration: 300, easing: OUT, fill: 'forwards' }).finished;
    const from = el.getBoundingClientRect();
    const s = to.width / from.width;
    return el.animate([
      { transformOrigin: '0 0', transform: 'none' },
      { transformOrigin: '0 0', transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${s})` }
    ], { duration: 640, easing: EASE, fill: 'forwards' }).finished;
  }
  function fade(el, on, delay = 0) {
    if (REDUCE) return Promise.resolve();
    return el.animate([{ opacity: on ? 0 : 1 }, { opacity: on ? 1 : 0 }], { duration: on ? 450 : 300, delay, easing: OUT, fill: 'both' }).finished;
  }
  function backdrop(el, color, on) {
    if (REDUCE) return Promise.resolve();
    const clear = color.replace(/\)$/, ', 0)').replace('rgb(', 'rgba(');
    return el.animate([{ backgroundColor: on ? clear : color }, { backgroundColor: on ? color : clear }], { duration: on ? 500 : 520, easing: OUT, fill: 'both' }).finished;
  }

  /* the on-screen rectangle of a tile, scrolling it into view first (the page is hidden under the overlay) */
  function rectOf(el) {
    if (!el || !el.offsetParent) return null;
    let r = el.getBoundingClientRect();
    if (r.bottom < 60 || r.top > innerHeight - 20) {
      scrollBy(0, r.top - (innerHeight - r.height) / 2);
      r = el.getBoundingClientRect();
    }
    return r;
  }

  function trap(e, root) {
    if (e.key !== 'Tab') return;
    const f = $$('button, a[href], iframe', root).filter((el) => el.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  /* ------------------------------------------------------------------ */
  /* theatre                                                             */
  /* ------------------------------------------------------------------ */

  const th = $('.theatre');
  const frame = $('[data-th-frame]');
  const thChrome = [$('.th-top', th), $('.th-bottom', th)];
  let film = -1;
  let token = 0;

  function embed(f, t) {
    if (t !== token) return;
    if (f.ig) { // Instagram's embed is a white card that does not fit the theatre: link out instead
      frame.insertAdjacentHTML('beforeend', `<a class="th-ig mono" href="https://www.instagram.com/reel/${esc(f.id)}/" target="_blank" rel="noopener">▶ Watch on Instagram ↗</a>`);
      return;
    }
    const ifr = document.createElement('iframe');
    ifr.src = `https://www.youtube-nocookie.com/embed/${f.id}?autoplay=1&rel=0&playsinline=1&color=white`;
    ifr.title = join([f.client, f.title], ' — ');
    ifr.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    ifr.allowFullscreen = true;
    ifr.referrerPolicy = 'strict-origin-when-cross-origin'; // YouTube refuses embeds without a referrer
    ifr.addEventListener('load', () => ifr.classList.add('on'), { once: true });
    frame.append(ifr);
  }

  function fillTheatre(f) {
    $('[data-th-count]').textContent = `${f.n} / ${pad(catSize(f.type))}`;
    $('[data-th-title]').textContent = join([f.client, f.title], ' — ');
    $('[data-th-sub]').textContent = join([join([f.type, f.role, f.year], ' · '), f.credits], ' — ');
    frame.classList.toggle('is-vertical', f.vertical);
    frame.innerHTML = `<img src="${esc(f.still)}" alt="">`;
    document.title = `${join([f.client, f.title], ' — ')} — ${name}`;
  }

  function tileFor(i) {
    const sel = layout === 'grid' ? `.tile a[data-film="${i}"] .tile-frame` : null;
    return sel ? $(sel) : null;
  }

  function openFilm(i) {
    const f = films[i];
    const t = ++token;
    const wasOpen = !th.hidden;
    film = i;
    if (f.type !== cat) showCat(f.type); // deep link into another category
    fillTheatre(f);
    if (wasOpen) { embed(f, t); return; }

    lastFocus = document.activeElement;
    const from = f.vertical ? null : rectOf(tileFor(i));
    th.hidden = false;
    lock(true);
    hideCursor();
    $('[data-close]', th).focus({ preventScroll: true });
    backdrop(th, 'rgb(10, 10, 10)', true);
    thChrome.forEach((c) => fade(c, true, 280));
    flipIn(frame, from).then(() => embed(f, t));
  }

  function closeFilm(instant) {
    if (th.hidden) return;
    token++;
    const ifr = $('iframe', frame);
    if (ifr) ifr.remove(); // stops the sound at once
    const done = () => {
      th.hidden = true;
      th.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      lock(false);
      const tile = $(`[data-film="${film}"]`, layout === 'grid' ? grid : index);
      (tile || lastFocus)?.focus({ preventScroll: true });
    };
    if (instant || REDUCE) { done(); return; }
    const to = films[film].vertical ? null : rectOf(tileFor(film));
    thChrome.forEach((c) => fade(c, false));
    backdrop(th, 'rgb(10, 10, 10)', false);
    flipOut(frame, to).then(done);
  }

  function stepFilm(d) {
    const list = films.map((f, k) => k).filter((k) => films[k].type === films[film].type); // stay in the category
    const i = list[(list.indexOf(film) + d + list.length) % list.length];
    history.replaceState(null, '', `#/film/${films[i].id}`);
    if (!REDUCE) frame.animate([{ opacity: .3 }, { opacity: 1 }], { duration: 400, easing: OUT });
    openFilm(i);
  }

  $('[data-close]', th).addEventListener('click', () => leave('#/'));
  /* Esc never reaches us while focus is inside the YouTube player, so the dark around the film closes too */
  th.addEventListener('click', (e) => { if (e.target.matches('.theatre, .th-stage, .th-top, .th-bottom')) leave('#/'); });
  $('[data-prev]', th).addEventListener('click', () => stepFilm(-1));
  $('[data-next]', th).addEventListener('click', () => stepFilm(1));

  /* ------------------------------------------------------------------ */
  /* photo viewer                                                        */
  /* ------------------------------------------------------------------ */

  const vw = $('.viewer');
  const stage = $('[data-vw-stage]');
  let photo = -1;

  function fitPhoto(p, img) {
    const w = innerWidth - 2 * parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--g'));
    const h = innerHeight - 2 * 52;
    const s = Math.min(w / p.w, h / p.h);
    img.style.width = `${Math.round(p.w * s)}px`;
    img.style.height = `${Math.round(p.h * s)}px`;
  }

  function fillViewer(p, i) {
    $('[data-vw-count]').textContent = `${pad(i + 1)} / ${pad(PHOTOS.length)}`;
    stage.innerHTML = `<img src="images/photos/${esc(p.id)}-l.jpg" alt="${esc(p.alt)}" style="background:${esc(p.tone)}">`;
    fitPhoto(p, $('img', stage));
    document.title = `Photo ${pad(i + 1)} — ${name}`;
  }

  function openPhoto(i) {
    const p = PHOTOS[i];
    const wasOpen = !vw.hidden;
    photo = i;
    fillViewer(p, i);
    if (wasOpen) return;
    lastFocus = document.activeElement;
    const from = rectOf($(`.ph[data-photo="${i}"]`));
    vw.hidden = false;
    lock(true);
    hideCursor();
    $('[data-close]', vw).focus({ preventScroll: true });
    backdrop(vw, 'rgb(246, 245, 242)', true);
    fade($('.vw-top', vw), true, 250);
    flipIn($('img', stage), from);
  }

  function closePhoto(instant) {
    if (vw.hidden) return;
    const done = () => {
      vw.hidden = true;
      vw.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      lock(false);
      ($(`.ph[data-photo="${photo}"]`) || lastFocus)?.focus({ preventScroll: true });
    };
    if (instant || REDUCE) { done(); return; }
    const to = rectOf($(`.ph[data-photo="${photo}"]`));
    fade($('.vw-top', vw), false);
    backdrop(vw, 'rgb(246, 245, 242)', false);
    flipOut($('img', stage), to).then(done);
  }

  function stepPhoto(d) {
    if (!PHOTOS.length) return;
    const i = (photo + d + PHOTOS.length) % PHOTOS.length;
    history.replaceState(null, '', `#/photo/${PHOTOS[i].id}`);
    openPhoto(i);
    if (!REDUCE) $('img', stage).animate([{ opacity: 0, transform: `translateX(${d * 24}px)` }, { opacity: 1, transform: 'none' }], { duration: 500, easing: OUT });
  }

  $('[data-close]', vw).addEventListener('click', () => leave('#/photos'));
  $('[data-prev]', vw).addEventListener('click', () => stepPhoto(-1));
  $('[data-next]', vw).addEventListener('click', () => stepPhoto(1));
  $('[data-prev]', vw).dataset.cursor = '← Prev';
  $('[data-next]', vw).dataset.cursor = 'Next →';

  /* swipe */
  let sx = null;
  vw.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
  vw.addEventListener('touchend', (e) => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx;
    sx = null;
    if (Math.abs(dx) > 50) { e.preventDefault(); stepPhoto(dx < 0 ? 1 : -1); }
  });

  /* keys */
  addEventListener('keydown', (e) => {
    const root = !th.hidden ? th : !vw.hidden ? vw : null;
    if (!root) return;
    trap(e, root);
    if (e.key === 'Escape') leave(root === th ? '#/' : '#/photos');
    else if (e.key === 'ArrowRight') (root === th ? stepFilm : stepPhoto)(1);
    else if (e.key === 'ArrowLeft') (root === th ? stepFilm : stepPhoto)(-1);
  });

  /* ------------------------------------------------------------------ */
  /* cursor label + index peek (fine pointers only)                       */
  /* ------------------------------------------------------------------ */

  const cursor = $('.cursor');
  const peek = $('.peek');
  const peekImg = $('img', peek);
  let mx = 0, my = 0, cx = 0, cy = 0, px = 0, py = 0, raf = 0;
  function hideCursor() { cursor.classList.remove('on'); peek.classList.remove('on'); }

  function frameLoop() {
    cx += (mx - cx) * 0.35; cy += (my - cy) * 0.35;
    px += (mx - px) * 0.12; py += (my - py) * 0.12;
    cursor.style.transform = `translate(${cx + 14}px, ${cy + 14}px)`;
    const pw = peek.offsetWidth, ph = peek.offsetHeight;
    const left = Math.min(px + 32, innerWidth - pw - 16);
    const top = py - ph - 28 > 60 ? py - ph - 28 : py + 28; // above the hovered row, below it if there is no room
    peek.style.transform = `translate(${left}px, ${top}px)`;
    raf = Math.abs(mx - px) + Math.abs(my - py) > 0.3 ? requestAnimationFrame(frameLoop) : 0;
  }

  if (FINE && !REDUCE) {
    addEventListener('pointermove', (e) => {
      mx = e.clientX; my = e.clientY;
      const t = e.target.closest('[data-cursor]');
      if (t && !(th.hidden === false && !th.contains(t))) {
        cursor.textContent = t.dataset.cursor;
        cursor.classList.add('on');
      } else cursor.classList.remove('on');
      const row = e.target.closest('.index a');
      if (row && th.hidden) {
        const f = films[row.dataset.film];
        if (!peek.classList.contains('on')) { px = mx; py = my; }
        if (peekImg.getAttribute('src') !== f.still) peekImg.src = f.still;
        peek.classList.add('on');
      } else peek.classList.remove('on');
      if (!raf) raf = requestAnimationFrame(frameLoop);
    }, { passive: true });
    document.addEventListener('pointerleave', hideCursor);
  }

  /* ------------------------------------------------------------------ */
  /* loader: counts the real loading of the first stills                  */
  /* ------------------------------------------------------------------ */

  const loader = $('.loader');
  function begin() {
    ready = true;
    reveal();
    startWall();
  }

  addEventListener('hashchange', () => { navigated = true; route(); });
  addEventListener('resize', () => {
    if (view === 'films') fitMark();
    if (view === 'photos') layoutPhotos();
    if (!vw.hidden) fitPhoto(PHOTOS[photo], $('img', stage));
  });
  route();
  document.fonts.ready.then(() => { if (view === 'films') fitMark(); });

  if (REDUCE) { loader.remove(); begin(); return; }

  const num = $('[data-loader]');
  const watch = $$('.view:not([hidden]) img').slice(0, 4);
  let loaded = 0, shown = 0, finished = false;
  const settle = () => { loaded++; };
  watch.forEach((img) => {
    if (img.complete) loaded++;
    else { img.addEventListener('load', settle, { once: true }); img.addEventListener('error', settle, { once: true }); }
  });
  const started = performance.now();
  (function count(now) {
    const target = watch.length ? (loaded / watch.length) * 100 : 100;
    const forced = now - started > 2500;
    shown += ((forced ? 100 : target) - shown) * 0.12;
    if (shown > 99.4) shown = 100;
    num.textContent = String(Math.round(shown)).padStart(3, '0');
    if (shown < 100) { requestAnimationFrame(count); return; }
    if (finished) return;
    finished = true;
    setTimeout(() => {
      loader.classList.add('out');
      setTimeout(begin, 350);
      loader.addEventListener('transitionend', () => loader.remove(), { once: true });
    }, 180);
  })(started);
})();
