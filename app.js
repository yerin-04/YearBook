(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ───────── 설정 ───────── */
  const MAX_PER_MONTH = 2;
  const PHOTO_SEC = 4.5;   // 사진 한 장이 보이는 시간
  const NOTE_SEC = 4.5;    // 사진 없이 글만 있는 달
  const EMPTY_SEC = 1.6;   // 아무것도 없는 달을 지나가는 시간
  const NOTE_SHOW = 5.5;   // 글이 떠 있는 최대 시간
  const SPEED = 80;        // 캐릭터 걷는 속도(px/s)
  const BLEND = 0.3;       // 계절이 바뀌는 달 경계에서 색이 섞이는 폭(달 단위)

  // 0 겨울(12·1·2월), 1 봄(3·4·5월), 2 여름(6·7·8월), 3 가을(9·10·11월)
  const SEASON_OF = [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 0];
  const PAL = [
    { skyA: [214, 226, 240], skyB: [240, 244, 250], ground: [236, 241, 247], crown: [220, 229, 240], accent: [120, 150, 190] },
    { skyA: [255, 225, 232], skyB: [255, 245, 238], ground: [186, 220, 156], crown: [248, 184, 204], accent: [236, 120, 150] },
    { skyA: [150, 212, 244], skyB: [224, 246, 244], ground: [108, 182, 118], crown: [66, 156, 98], accent: [42, 154, 130] },
    { skyA: [250, 214, 170], skyB: [252, 238, 214], ground: [212, 168, 102], crown: [226, 120, 60], accent: [200, 96, 40] },
  ];

  const SKIN = [255, 224, 199];
  // 계절별 의상
  const OUTFITS = [
    { top: [70, 96, 142], len: 31, sleeve: true, pants: [44, 48, 58], shoe: [90, 70, 54], hat: 'beanie', scarf: [226, 87, 76] },      // 패딩 + 목도리 + 비니
    { top: [246, 169, 189], len: 25, sleeve: true, pants: [143, 179, 217], shoe: [255, 255, 255], hat: 'flower', inner: true },      // 가디건 + 청바지
    { top: [255, 198, 78], len: 22, sleeve: false, pants: [74, 143, 208], shorts: true, shoe: [201, 141, 90], hat: 'straw' },        // 반팔 + 반바지 + 밀짚모자
    { top: [201, 162, 107], len: 31, sleeve: true, pants: [91, 67, 52], shoe: [58, 42, 34], hat: 'beret', belt: [138, 106, 64] },    // 트렌치코트 + 베레모
  ];

  const ICONS = [
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M12 6.5l-2-2M12 6.5l2-2M12 17.5l-2 2M12 17.5l2 2"/></svg>',
    '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="6.5" r="3.4"/><circle cx="17.2" cy="10.3" r="3.4"/><circle cx="15.2" cy="16.4" r="3.4"/><circle cx="8.8" cy="16.4" r="3.4"/><circle cx="6.8" cy="10.3" r="3.4"/><circle cx="12" cy="12" r="2" fill="#fff"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"/></svg>',
    '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.8 4.2 3.4-1.4-.8 4 4.1.6-3 2.9 2.6 2.4-4.6.9.4 3.4-3.2-1.6V22h-1.4v-4.6l-3.2 1.6.4-3.4-4.6-.9 2.6-2.4-3-2.9 4.1-.6-.8-4 3.4 1.4z"/></svg>',
  ];
  const GROUPS = [
    { s: 0, months: [0, 1], title: '겨울', range: '1 – 2월', tag: '한 해의 시작', aside: '새 달력의 첫 장을<br>넘기던 날들' },
    { s: 1, months: [2, 3, 4], title: '봄', range: '3 – 5월', tag: '피어나는 계절' },
    { s: 2, months: [5, 6, 7], title: '여름', range: '6 – 8월', tag: '가장 뜨거웠던 날들' },
    { s: 3, months: [8, 9, 10], title: '가을', range: '9 – 11월', tag: '물들어 가는 시간' },
    { s: 0, months: [11], title: '겨울', range: '12월', tag: '한 해의 끝', aside: '여기까지 오느라 정말 수고했어요.<br>이제 일 년을 함께 걸어 볼까요?' },
  ];

  /* ───────── 상태 ───────── */
  const photos = Array.from({ length: 12 }, () => []); // [{id, url}]
  let year = localStorage.getItem('yearbook-year') || String(new Date().getFullYear());
  let notes = Array(12).fill('');
  try {
    const saved = JSON.parse(localStorage.getItem('yearbook-notes'));
    if (Array.isArray(saved)) notes = notes.map((_, i) => String(saved[i] || ''));
  } catch { /* 저장된 글이 없으면 빈 상태로 시작 */ }
  let notesOn = localStorage.getItem('yearbook-notes-on') !== '0';

  /* ───────── 저장소 (IndexedDB) ───────── */
  let db = null;
  const openDB = () => new Promise((res, rej) => {
    const r = indexedDB.open('yearbook', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  const store = (mode, fn) => new Promise((res, rej) => {
    if (!db) return res(null);
    const t = db.transaction('photos', mode);
    const rq = fn(t.objectStore('photos'));
    t.oncomplete = () => res(rq && rq.result);
    t.onerror = () => rej(t.error);
  });

  async function loadSaved() {
    try {
      db = await openDB();
      const rows = (await store('readonly', s => s.getAll())) || [];
      rows.sort((a, b) => a.at - b.at);
      for (const r of rows) {
        if (photos[r.month] && photos[r.month].length < MAX_PER_MONTH) {
          photos[r.month].push({ id: r.id, url: URL.createObjectURL(r.blob) });
        }
      }
    } catch (e) {
      console.warn('저장소를 열 수 없어 이번 방문에만 유지됩니다.', e);
    }
  }

  /* ───────── 사진 추가/삭제 ───────── */
  async function shrink(file) {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    if (k === 1 && file.size < 1.5e6) { bmp.close(); return file; }
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    return new Promise(res => c.toBlob(b => res(b || file), 'image/jpeg', 0.9));
  }

  async function addFiles(m, fileList) {
    const files = [...fileList].filter(f => f.type.startsWith('image/'));
    if (!files.length) return;
    const room = MAX_PER_MONTH - photos[m].length;
    if (files.length > room) toast(`한 달에 ${MAX_PER_MONTH}장까지 넣을 수 있어요`);
    let failed = 0;
    for (const [i, f] of files.slice(0, room).entries()) {
      try {
        const blob = await shrink(f);
        const id = `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 8)}`;
        photos[m].push({ id, url: URL.createObjectURL(blob) });
        store('readwrite', s => s.put({ id, month: m, at: Date.now() + i, blob })).catch(console.warn);
      } catch {
        failed++;
      }
    }
    if (failed) toast('열 수 없는 사진이 있어요 (JPG·PNG를 권장해요)');
    renderGrid();
  }

  function removePhoto(m, id) {
    const i = photos[m].findIndex(p => p.id === id);
    if (i < 0) return;
    URL.revokeObjectURL(photos[m][i].url);
    photos[m].splice(i, 1);
    store('readwrite', s => s.delete(id)).catch(console.warn);
    renderGrid();
  }

  /* ───────── 편집 화면 ───────── */
  const grid = $('#grid');
  const fileInput = $('#file');
  let pendingMonth = 0;
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

  function cardHTML(m) {
    const list = photos[m];
    const slots = [];
    for (let i = 0; i < MAX_PER_MONTH; i++) {
      const p = list[i];
      slots.push(p
        ? `<div class="slot"><img src="${p.url}" alt="${m + 1}월 사진 ${i + 1}"><button class="remove" data-id="${p.id}" aria-label="사진 삭제">×</button></div>`
        : `<button class="slot empty" aria-label="${m + 1}월 사진 추가">+</button>`);
    }
    return `<section class="card" data-m="${m}">
      <header><h3>${m + 1}월</h3><span class="n">${list.length} / ${MAX_PER_MONTH}</span></header>
      <div class="slots">${slots.join('')}</div>
      <textarea class="note" rows="2" maxlength="80" placeholder="이 달의 기록이나 한마디" aria-label="${m + 1}월 기록">${esc(notes[m])}</textarea>
    </section>`;
  }

  function renderGrid() {
    grid.innerHTML = GROUPS.map(g => `<section class="group g${g.s}">
      <header class="group-head">${ICONS[g.s]}<h2>${g.title}</h2><span class="range">${g.range}</span><span class="tag">${g.tag}</span></header>
      <div class="cards">${g.months.map(cardHTML).join('')}${g.aside ? `<p class="aside${g.months.length === 1 ? ' wide' : ''}">${g.aside}</p>` : ''}</div>
    </section>`).join('');
    updateCount();
  }

  function updateCount() {
    const n = photos.reduce((a, l) => a + l.length, 0);
    const k = notes.filter(t => t.trim()).length;
    const parts = [];
    if (n) parts.push(`사진 ${n}장`);
    if (k) parts.push(`기록 ${k}개`);
    $('#count').textContent = parts.join(' · ') || '아직 비어 있어요';
  }

  grid.addEventListener('click', e => {
    const card = e.target.closest('.card');
    if (!card) return;
    const m = +card.dataset.m;
    const rm = e.target.closest('.remove');
    if (rm) return removePhoto(m, rm.dataset.id);
    if (e.target.closest('.slot.empty')) {
      pendingMonth = m;
      fileInput.value = '';
      fileInput.click();
    }
  });
  grid.addEventListener('input', e => {
    if (!e.target.classList.contains('note')) return;
    notes[+e.target.closest('.card').dataset.m] = e.target.value;
    localStorage.setItem('yearbook-notes', JSON.stringify(notes));
    updateCount();
  });
  fileInput.addEventListener('change', () => addFiles(pendingMonth, fileInput.files));

  grid.addEventListener('dragover', e => {
    const card = e.target.closest('.card');
    if (!card) return;
    e.preventDefault();
    $$('.card.drag').forEach(c => c !== card && c.classList.remove('drag'));
    card.classList.add('drag');
  });
  grid.addEventListener('dragleave', e => {
    const card = e.target.closest('.card');
    if (card && !card.contains(e.relatedTarget)) card.classList.remove('drag');
  });
  grid.addEventListener('drop', e => {
    const card = e.target.closest('.card');
    if (!card) return;
    e.preventDefault();
    card.classList.remove('drag');
    addFiles(+card.dataset.m, e.dataTransfer.files);
  });
  // 카드 밖에 떨어뜨려도 브라우저가 사진을 열어 버리지 않게
  addEventListener('dragover', e => e.preventDefault());
  addEventListener('drop', e => e.preventDefault());

  const yearInput = $('#year');
  yearInput.value = year;
  yearInput.addEventListener('input', () => {
    yearInput.value = yearInput.value.replace(/\D/g, '').slice(0, 4);
    year = yearInput.value;
    localStorage.setItem('yearbook-year', year);
    document.title = `${year} 연말정산`;
  });
  document.title = `${year} 연말정산`;

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }

  /* ───────── 계절 계산 ───────── */
  // 계절은 달로 딱 나뉘고(3·6·9·12월에 바뀜), 바뀌는 경계에서만 색과 의상이 잠깐 섞인다.
  const TURNS = [[2, 0, 1], [5, 1, 2], [8, 2, 3], [11, 3, 0]];
  function seasonWeights(t) {
    const w = [0, 0, 0, 0];
    for (const [b, from, to] of TURNS) {
      if (Math.abs(t - b) < BLEND) {
        let u = (t - b + BLEND) / (2 * BLEND);
        u = u * u * (3 - 2 * u);
        w[from] = 1 - u;
        w[to] = u;
        return w;
      }
    }
    w[SEASON_OF[Math.max(0, Math.min(11, Math.floor(t)))]] = 1;
    return w;
  }
  const mix = (key, w) => {
    const o = [0, 0, 0];
    for (let s = 0; s < 4; s++) for (let i = 0; i < 3; i++) o[i] += PAL[s][key][i] * w[s];
    return o;
  };
  const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const shade = (c, k) => c.map(v => Math.max(0, Math.min(255, v * k)));

  /* ───────── 재생 화면 ───────── */
  const player = $('#player');
  const canvas = $('#scene');
  const ctx = canvas.getContext('2d');
  const bubble = $('#bubble');
  const ghost = $('#ghost');
  const caption = $('#caption');
  const notesBtn = $('#notes-toggle');
  const ticks = $('#ticks');
  const endEl = $('#end');
  const slides = $$('.slide', player).map(el => ({ el, img: $('img', el), blur: $('.blur', el) }));

  let W = 0, H = 0, charX = 0;
  let starts = [], durs = [], total = 0, trees = [];
  let elapsed = 0, playing = false, ended = false, raf = 0, last = 0, clock = 0;
  let curMonth = -1, slideKey = null, front = 0;
  let particles = [], spawnAcc = 0;

  function rng(seed) {
    return () => {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function buildTimeline() {
    starts = []; durs = []; total = 0;
    for (let m = 0; m < 12; m++) {
      starts.push(total);
      const d = photos[m].length ? photos[m].length * PHOTO_SEC : notes[m].trim() ? NOTE_SEC : EMPTY_SEC;
      durs.push(d);
      total += d;
    }
    const r = rng(7);
    trees = [];
    for (let x = -900; x < total * SPEED + 2600; x += 130 + r() * 190) {
      trees.push({ x, r: 13 + r() * 9, h: 16 + r() * 12, k: 0.92 + r() * 0.16 });
    }
  }

  function resize() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    W = player.clientWidth; H = player.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    charX = Math.max(84, W * 0.28);
    bubble.style.left = charX + 'px';
  }

  function setSlide(key, url) {
    if (key === slideKey) return;
    slideKey = key;
    const cur = slides[front], nxt = slides[1 - front];
    if (!url) { cur.el.classList.remove('on'); return; }
    nxt.img.src = url;
    nxt.blur.style.backgroundImage = `url("${url}")`;
    nxt.img.style.animation = 'none';
    void nxt.img.offsetWidth;
    nxt.img.style.animation = '';
    nxt.el.classList.add('on');
    cur.el.classList.remove('on');
    front = 1 - front;
  }

  function setMonth(m) {
    if (m === curMonth) return;
    curMonth = m;
    bubble.textContent = `${m + 1}월`;
    ghost.textContent = m + 1;
    bubble.classList.remove('pop');
    void bubble.offsetWidth;
    bubble.classList.add('pop');
    $$('button', ticks).forEach((b, i) => b.classList.toggle('now', i === m));
  }

  function setPlaying(v) {
    playing = v;
    $('#toggle').textContent = v ? '일시정지' : '재생';
  }

  function setNotesOn(v) {
    notesOn = v;
    localStorage.setItem('yearbook-notes-on', v ? '1' : '0');
    notesBtn.textContent = v ? '글 끄기' : '글 켜기';
    notesBtn.setAttribute('aria-pressed', v);
  }

  function seek(m) {
    m = Math.max(0, Math.min(11, m));
    elapsed = starts[m];
    setMonth(m);
    ended = false;
    endEl.hidden = true;
    setPlaying(true);
  }

  function openPlayer() {
    if (!photos.some(l => l.length) && !notes.some(t => t.trim())) return toast('사진을 한 장 이상 넣어 주세요');
    buildTimeline();
    ticks.innerHTML = photos.map((l, m) =>
      `<li><button class="${l.length || notes[m].trim() ? 'has' : ''}" data-m="${m}" aria-label="${m + 1}월로 이동">${m + 1}</button></li>`).join('');
    $('.end-year').textContent = year;
    player.hidden = false;
    $('#editor').hidden = true;
    resize();
    elapsed = 0; ended = false; curMonth = -1; slideKey = null; particles = [];
    slides.forEach(s => s.el.classList.remove('on'));
    caption.classList.remove('show');
    endEl.hidden = true;
    setNotesOn(notesOn);
    setPlaying(true);
    last = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
  }

  function closePlayer() {
    cancelAnimationFrame(raf);
    setPlaying(false);
    player.hidden = true;
    $('#editor').hidden = false;
  }

  function frame(now) {
    // rAF 시각은 클릭 시점보다 살짝 이를 수 있어 음수가 되지 않게 막는다
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    if (playing) elapsed = Math.min(total, elapsed + dt);

    let m = 11;
    while (m > 0 && elapsed < starts[m]) m--;
    const local = elapsed - starts[m];
    const f = Math.max(0, Math.min(0.9999, local / durs[m]));
    const w = seasonWeights(m + f);

    setMonth(m);
    const list = photos[m];
    if (list.length) {
      const i = Math.min(list.length - 1, Math.floor(f * list.length));
      setSlide(list[i].id, list[i].url);
    } else {
      setSlide(`empty-${m}`, null);
    }

    // 그 달의 기록: 달이 시작되면 떠올랐다가 조금 뒤 사라진다
    const note = notes[m].trim();
    const show = notesOn && !!note && !ended && local > 0.4 && local < Math.min(durs[m] - 0.8, 0.4 + NOTE_SHOW);
    if (show && caption.textContent !== note) caption.textContent = note;
    caption.classList.toggle('show', show);

    player.style.setProperty('--skyA', rgb(mix('skyA', w)));
    player.style.setProperty('--skyB', rgb(mix('skyB', w)));
    player.style.setProperty('--accent', rgb(mix('accent', w)));

    draw(w, SEASON_OF[m], playing || ended ? dt : 0);

    if (playing && elapsed >= total) {
      setPlaying(false);
      ended = true;
      endEl.hidden = false;
    }
    raf = requestAnimationFrame(frame);
  }

  /* ───────── 그리기 ───────── */
  const line = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  const dot = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };

  function draw(w, season, pdt) {
    ctx.clearRect(0, 0, W, H);
    clock += pdt;
    const bandTop = H - 54;
    const feetY = H - 32;
    const world = elapsed * SPEED;
    const ground = mix('ground', w);
    const crown = mix('crown', w);

    drawSun(w[2]);
    updateParticles(season, pdt);

    // 땅 위로 은은하게 번지는 계절빛
    const g = ctx.createLinearGradient(0, bandTop - 130, 0, bandTop);
    g.addColorStop(0, rgb(ground, 0));
    g.addColorStop(1, rgb(ground, 0.5));
    ctx.fillStyle = g;
    ctx.fillRect(0, bandTop - 130, W, 130);

    // 나무
    for (const t of trees) {
      const x = charX + t.x - world * 0.85 - 40; // 살짝 느리게 흘러 깊이감을 준다
      if (x < -40 || x > W + 40) continue;
      ctx.fillStyle = '#8a6a52';
      ctx.fillRect(x - 2, bandTop - t.h, 4, t.h + 2);
      ctx.fillStyle = rgb(shade(crown, t.k));
      dot(x, bandTop - t.h - t.r * 0.7, t.r);
    }

    // 땅
    ctx.fillStyle = rgb(ground);
    ctx.fillRect(0, bandTop, W, H - bandTop);
    ctx.fillStyle = rgb(shade(ground, 0.9));
    ctx.fillRect(0, bandTop, W, 2);

    // 달 표지판
    ctx.font = '700 11px "Pretendard Variable", "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let m = 0; m < 12; m++) {
      const x = charX + starts[m] * SPEED - world + 46;
      if (x < -40 || x > W + 40) continue;
      ctx.fillStyle = '#9b7a60';
      ctx.fillRect(x - 1.5, bandTop - 26, 3, 28);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.roundRect(x - 18, bandTop - 42, 36, 19, 5);
      ctx.fill();
      ctx.fillStyle = '#3a3a38';
      ctx.fillText(`${m + 1}월`, x, bandTop - 32);
    }

    drawCharacter(charX, feetY, world / 9, w, playing);

    // 캐릭터 앞쪽으로도 떨어지는 입자
    for (const p of particles) if (p.frontLayer) drawParticle(p);
  }

  /* ───────── 여름 햇빛 ───────── */
  function drawSun(a) {
    if (a <= 0.01) return;
    const small = W < 640;
    const cx = small ? 58 : 96, cy = small ? 128 : 100, R = small ? 26 : 34;
    const far = Math.hypot(W, H);
    ctx.save();
    ctx.globalAlpha = a;

    // 화면 전체로 번지는 따뜻한 빛
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, far * 0.8);
    glow.addColorStop(0, 'rgba(255,238,160,.62)');
    glow.addColorStop(0.22, 'rgba(255,232,150,.2)');
    glow.addColorStop(1, 'rgba(255,232,150,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // 내리쬐는 빛줄기
    ctx.translate(cx, cy);
    for (let i = 0; i < 5; i++) {
      const ang = 0.16 + i * 0.3 + Math.sin(clock * 0.4 + i) * 0.03;
      const half = 0.05 + 0.02 * Math.sin(clock * 0.7 + i * 2);
      const beam = ctx.createLinearGradient(0, 0, Math.cos(ang) * far, Math.sin(ang) * far);
      beam.addColorStop(0, 'rgba(255,246,196,.36)');
      beam.addColorStop(1, 'rgba(255,246,196,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang - half) * far, Math.sin(ang - half) * far);
      ctx.lineTo(Math.cos(ang + half) * far, Math.sin(ang + half) * far);
      ctx.fill();
    }

    // 해
    ctx.rotate(clock * 0.25);
    ctx.strokeStyle = '#ffcf40';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const t = i * Math.PI / 6;
      const r2 = R + (i % 2 ? 15 : 22) + Math.sin(clock * 3 + i) * 2.5;
      line(Math.cos(t) * (R + 8), Math.sin(t) * (R + 8), Math.cos(t) * r2, Math.sin(t) * r2);
    }
    ctx.fillStyle = '#ffcf40'; dot(0, 0, R);
    ctx.fillStyle = '#ffe07a'; dot(0, 0, R * 0.78);
    ctx.restore();
  }

  /* ───────── 캐릭터 ───────── */
  function drawCharacter(x, y, phase, w, moving) {
    ctx.fillStyle = 'rgba(0,0,0,.13)';
    ctx.beginPath(); ctx.ellipse(x, y + 1, 17, 4, 0, 0, Math.PI * 2); ctx.fill();

    // 계절이 바뀌는 동안에는 이전 의상 위로 다음 의상이 서서히 덮인다
    const live = [0, 1, 2, 3].filter(s => w[s] > 0.01);
    if (live.length === 2) {
      const [a, b] = live;
      const incoming = (a + 1) % 4 === b ? b : a;
      drawOutfit(x, y, phase, OUTFITS[incoming === a ? b : a], 1, moving);
      drawOutfit(x, y, phase, OUTFITS[incoming], w[incoming], moving);
    } else {
      drawOutfit(x, y, phase, OUTFITS[live[0]], 1, moving);
    }
  }

  function drawOutfit(x, y, phase, o, alpha, moving) {
    const sw = moving ? Math.sin(phase) : 0;
    const L = 20;
    const hip = L * Math.cos(0.55 * Math.abs(sw));
    const sh = -hip - 17; // 어깨 높이

    const leg = (dir, k) => {
      const a = sw * 0.55 * dir;
      const fx = Math.sin(a) * L, fy = -hip + Math.cos(a) * L;
      ctx.lineWidth = 6;
      if (o.shorts) {
        ctx.strokeStyle = rgb(shade(SKIN, k)); line(0, -hip, fx, fy);
        ctx.lineWidth = 8;
        ctx.strokeStyle = rgb(shade(o.pants, k)); line(0, -hip, fx * 0.4, -hip + (fy + hip) * 0.4);
      } else {
        ctx.strokeStyle = rgb(shade(o.pants, k)); line(0, -hip, fx, fy);
      }
      ctx.fillStyle = rgb(shade(o.shoe, k));
      ctx.beginPath(); ctx.ellipse(fx + 2, fy - 1, 5.5, 3.2, 0, 0, Math.PI * 2); ctx.fill();
    };
    const arm = (dir, k) => {
      const a = sw * 0.6 * dir;
      const hx = Math.sin(a) * 13, hy = sh + Math.cos(a) * 13;
      ctx.lineWidth = 5;
      if (o.sleeve) {
        ctx.strokeStyle = rgb(shade(o.top, k)); line(0, sh, hx, hy);
      } else {
        ctx.strokeStyle = rgb(shade(SKIN, k + 0.08)); line(0, sh, hx, hy);
        ctx.lineWidth = 6.5;
        ctx.strokeStyle = rgb(shade(o.top, k)); line(0, sh, hx * 0.35, sh + (hy - sh) * 0.35);
      }
      ctx.fillStyle = rgb(shade(SKIN, k + 0.08)); dot(hx, hy, 2.7);
    };

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.scale(1.15, 1.15);
    ctx.lineCap = 'round';

    leg(-1, 0.8);
    arm(1, 0.8);
    leg(1, 1);

    // 몸통
    ctx.fillStyle = rgb(o.top);
    ctx.beginPath(); ctx.roundRect(-11, -hip - 23, 22, o.len, 9); ctx.fill();
    if (o.inner) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(3, -hip - 21, 6, o.len - 5, 3); ctx.fill(); }
    if (o.belt) { ctx.fillStyle = rgb(o.belt); ctx.fillRect(-11, -hip - 5, 22, 3); }

    arm(-1, 0.9);

    if (o.scarf) {
      ctx.fillStyle = rgb(o.scarf);
      const wave = Math.sin(phase * 1.3) * 0.8;
      ctx.beginPath(); ctx.roundRect(-21 - (moving ? 3 : 0), -hip - 23 + wave, 12, 5, 2.5); ctx.fill();
      ctx.beginPath(); ctx.roundRect(-10, -hip - 25, 20, 7, 3.5); ctx.fill();
    }

    // 머리
    const hy = -hip - 34;
    ctx.fillStyle = rgb(SKIN); dot(0, hy, 12);
    ctx.fillStyle = '#2f2a28';
    ctx.beginPath(); ctx.arc(0, hy, 12, Math.PI * 0.95, Math.PI * 1.9); ctx.lineTo(-3, hy - 3); ctx.fill();
    dot(5.5, hy + 1, 1.5);
    ctx.fillStyle = 'rgba(240,120,120,.5)'; dot(6.5, hy + 5.5, 2.4);

    if (o.hat === 'beanie') {
      ctx.fillStyle = '#e2574c';
      ctx.beginPath(); ctx.arc(0, hy - 3, 12.6, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#f08a80';
      ctx.beginPath(); ctx.roundRect(-13.2, hy - 6, 26.4, 5, 2.5); ctx.fill();
      ctx.fillStyle = '#fff'; dot(0, hy - 16.5, 3.6);
    } else if (o.hat === 'flower') {
      ctx.fillStyle = '#ff9db8';
      for (let i = 0; i < 5; i++) dot(-6 + Math.cos(i * 1.257) * 2.6, hy - 10 + Math.sin(i * 1.257) * 2.6, 2);
      ctx.fillStyle = '#ffd95a'; dot(-6, hy - 10, 1.5);
    } else if (o.hat === 'straw') {
      ctx.fillStyle = '#e9cb8d';
      ctx.beginPath(); ctx.ellipse(1, hy - 8, 17, 3.6, -0.06, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, hy - 8, 9, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#c8553d'; ctx.fillRect(-9, hy - 11, 18, 2.4);
    } else if (o.hat === 'beret') {
      ctx.fillStyle = '#8e2f3a';
      ctx.beginPath(); ctx.ellipse(-2, hy - 10, 13.5, 5.6, -0.16, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-2.5, hy - 18, 1.6, 4);
    }
    ctx.restore();
  }

  /* ───────── 계절 입자: 눈(겨울) · 벚꽃(봄) · 단풍(가을) ───────── */
  const RATE = [16, 14, 0, 9]; // 여름은 햇빛만
  const LEAF = ['#d9432b', '#e8702e', '#eda634', '#c2371f'];
  const MAPLE = [[0, -1], [0.25, -0.45], [0.7, -0.6], [0.55, -0.1], [0.95, 0.1], [0.45, 0.3], [0.5, 0.7], [0, 0.45],
    [-0.5, 0.7], [-0.45, 0.3], [-0.95, 0.1], [-0.55, -0.1], [-0.7, -0.6], [-0.25, -0.45]];

  function spawn(type) {
    const p = { type, a: 1, x: Math.random() * (W + 260) - 60, y: -20, rot: Math.random() * 6.28, life: 0, seed: Math.random() * 100, frontLayer: Math.random() < 0.3 };
    if (type === 0) Object.assign(p, { r: 1.6 + Math.random() * 2.8, vx: -8, vy: 34 + Math.random() * 36, vr: 0 });
    if (type === 1) Object.assign(p, { r: 4 + Math.random() * 3, vx: -26, vy: 30 + Math.random() * 30, vr: 1.5 });
    if (type === 3) Object.assign(p, { r: 7 + Math.random() * 4.5, vx: -34, vy: 40 + Math.random() * 32, vr: 1.6, color: LEAF[Math.random() * LEAF.length | 0] });
    particles.push(p);
  }

  function updateParticles(season, dt) {
    if (dt > 0) {
      spawnAcc += dt * RATE[season] * Math.min(1.6, W / 900);
      while (spawnAcc > 1) { spawnAcc--; spawn(season); }
      for (const p of particles) {
        p.life += dt;
        p.x += (p.vx + Math.sin(p.life * 1.4 + p.seed) * 22) * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        if (p.type !== season) p.a -= dt * 2.2; // 계절이 바뀌면 지난 계절의 입자는 곧 사라진다
      }
      particles = particles.filter(p => p.a > 0 && p.y < H + 20);
    }
    for (const p of particles) if (!p.frontLayer) drawParticle(p);
  }

  function drawParticle(p) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.a);
    ctx.translate(p.x, p.y);
    if (p.type === 0) {
      ctx.fillStyle = 'rgba(255,255,255,.94)';
      ctx.shadowColor = 'rgba(90,110,140,.35)'; ctx.shadowBlur = 4;
      dot(0, 0, p.r);
    } else if (p.type === 1) {
      ctx.rotate(p.rot);
      ctx.scale(1, 0.55 + 0.45 * Math.sin(p.life * 3 + p.seed));
      ctx.fillStyle = 'rgba(255,186,206,.96)';
      ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * 0.62, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = 'rgba(255,225,234,.9)';
      ctx.beginPath(); ctx.ellipse(-p.r * 0.25, 0, p.r * 0.45, p.r * 0.3, 0, 0, 6.29); ctx.fill();
    } else {
      ctx.rotate(p.rot);
      ctx.scale(1, 0.45 + 0.55 * Math.abs(Math.sin(p.life * 1.8 + p.seed)));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      MAPLE.forEach(([px, py], i) => (i ? ctx.lineTo(px * p.r, py * p.r) : ctx.moveTo(px * p.r, py * p.r)));
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = p.color; ctx.lineWidth = 1.2;
      line(0, p.r * 0.45, 0, p.r * 1.1);
    }
    ctx.restore();
  }

  /* ───────── 조작 ───────── */
  $('#play').addEventListener('click', openPlayer);
  $('#back').addEventListener('click', closePlayer);
  $('#end-back').addEventListener('click', closePlayer);
  $('#replay').addEventListener('click', () => seek(0));
  $('#toggle').addEventListener('click', () => (ended ? seek(0) : setPlaying(!playing)));
  notesBtn.addEventListener('click', () => setNotesOn(!notesOn));
  ticks.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) seek(+b.dataset.m);
  });
  addEventListener('resize', () => { if (!player.hidden) resize(); });
  addEventListener('keydown', e => {
    if (player.hidden) return;
    if (e.key === ' ') { e.preventDefault(); ended ? seek(0) : setPlaying(!playing); }
    else if (e.key === 'ArrowRight') seek(curMonth + 1);
    else if (e.key === 'ArrowLeft') seek(curMonth - 1);
    else if (e.key === 'Escape') closePlayer();
  });

  /* ───────── 시작 ───────── */
  renderGrid();
  loadSaved().then(renderGrid);
})();
