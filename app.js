(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ───────── 설정 ───────── */
  const MAX_PER_MONTH = 2;
  const PHOTO_SEC = 4.5;   // 사진 한 장이 보이는 시간
  const EMPTY_SEC = 1.6;   // 사진 없는 달을 지나가는 시간
  const SPEED = 80;        // 캐릭터 걷는 속도(px/s)

  // 0 겨울, 1 봄, 2 여름, 3 가을
  const SEASON_OF = [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 0];
  const SEASON_NAME = ['겨울', '봄', '여름', '가을'];
  const PAL = [
    { skyA: [214, 226, 240], skyB: [240, 244, 250], ground: [236, 241, 247], crown: [220, 229, 240], accent: [120, 150, 190], coat: [70, 92, 142] },
    { skyA: [255, 225, 232], skyB: [255, 245, 238], ground: [186, 220, 156], crown: [248, 184, 204], accent: [236, 120, 150], coat: [244, 150, 172] },
    { skyA: [176, 222, 240], skyB: [226, 246, 240], ground: [108, 182, 118], crown: [66, 156, 98], accent: [42, 154, 130], coat: [255, 198, 78] },
    { skyA: [250, 214, 170], skyB: [252, 238, 214], ground: [212, 168, 102], crown: [226, 120, 60], accent: [200, 96, 40], coat: [176, 92, 58] },
  ];

  /* ───────── 상태 ───────── */
  const photos = Array.from({ length: 12 }, () => []); // [{id, url}]
  let year = localStorage.getItem('yearbook-year') || String(new Date().getFullYear());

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

  function renderGrid() {
    grid.innerHTML = photos.map((list, m) => {
      const slots = [];
      for (let i = 0; i < MAX_PER_MONTH; i++) {
        const p = list[i];
        slots.push(p
          ? `<div class="slot"><img src="${p.url}" alt="${m + 1}월 사진 ${i + 1}"><button class="remove" data-id="${p.id}" aria-label="사진 삭제">×</button></div>`
          : `<button class="slot empty" aria-label="${m + 1}월 사진 추가">+</button>`);
      }
      return `<section class="card s${SEASON_OF[m]}" data-m="${m}">
        <header><span class="dot"></span><h3>${m + 1}월</h3><span class="season">${SEASON_NAME[SEASON_OF[m]]}</span></header>
        <div class="slots">${slots.join('')}</div>
      </section>`;
    }).join('');
    const n = photos.reduce((a, l) => a + l.length, 0);
    const months = photos.filter(l => l.length).length;
    $('#count').textContent = n ? `사진 ${n}장 · ${months}개월` : '아직 사진이 없어요';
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
  // 각 계절의 한가운데(1월 중순, 4월 중순 …)를 기준점으로 두고 그 사이를 부드럽게 섞는다.
  const ANCHORS = [[-2.5, 3], [0.5, 0], [3.5, 1], [6.5, 2], [9.5, 3], [12.5, 0]];
  function seasonWeights(t) {
    const w = [0, 0, 0, 0];
    for (let i = 0; i < ANCHORS.length - 1; i++) {
      const [a, sa] = ANCHORS[i], [b, sb] = ANCHORS[i + 1];
      if (t >= a && t <= b) {
        let u = Math.min(1, Math.max(0, ((t - a) / (b - a) - 0.25) / 0.5));
        u = u * u * (3 - 2 * u);
        w[sa] += 1 - u;
        w[sb] += u;
        return w;
      }
    }
    w[0] = 1;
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
  const ticks = $('#ticks');
  const endEl = $('#end');
  const slides = $$('.slide', player).map(el => ({ el, img: $('img', el), blur: $('.blur', el) }));

  let W = 0, H = 0, charX = 0;
  let starts = [], durs = [], total = 0, trees = [];
  let elapsed = 0, playing = false, ended = false, raf = 0, last = 0;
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
      const d = photos[m].length ? photos[m].length * PHOTO_SEC : EMPTY_SEC;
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

  function seek(m) {
    m = Math.max(0, Math.min(11, m));
    elapsed = starts[m];
    setMonth(m);
    ended = false;
    endEl.hidden = true;
    setPlaying(true);
  }

  function openPlayer() {
    if (!photos.some(l => l.length)) return toast('사진을 한 장 이상 넣어 주세요');
    buildTimeline();
    ticks.innerHTML = photos.map((l, m) =>
      `<li><button class="${l.length ? 'has' : ''}" data-m="${m}" aria-label="${m + 1}월로 이동">${m + 1}</button></li>`).join('');
    $('.end-year').textContent = year;
    player.hidden = false;
    $('#editor').hidden = true;
    resize();
    elapsed = 0; ended = false; curMonth = -1; slideKey = null; particles = [];
    slides.forEach(s => s.el.classList.remove('on'));
    endEl.hidden = true;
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
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (playing) elapsed = Math.min(total, elapsed + dt);

    let m = 11;
    while (m > 0 && elapsed < starts[m]) m--;
    const f = Math.min(0.9999, (elapsed - starts[m]) / durs[m]);
    const w = seasonWeights(m + f);

    setMonth(m);
    const list = photos[m];
    if (list.length) {
      const i = Math.min(list.length - 1, Math.floor(f * list.length));
      setSlide(list[i].id, list[i].url);
    } else {
      setSlide(`empty-${m}`, null);
    }

    player.style.setProperty('--skyA', rgb(mix('skyA', w)));
    player.style.setProperty('--skyB', rgb(mix('skyB', w)));
    player.style.setProperty('--accent', rgb(mix('accent', w)));

    draw(w, playing || ended ? dt : 0);

    if (playing && elapsed >= total) {
      setPlaying(false);
      ended = true;
      endEl.hidden = false;
    }
    raf = requestAnimationFrame(frame);
  }

  /* ───────── 그리기 ───────── */
  function draw(w, pdt) {
    ctx.clearRect(0, 0, W, H);
    const bandTop = H - 54;
    const feetY = H - 32;
    const world = elapsed * SPEED;
    const ground = mix('ground', w);
    const crown = mix('crown', w);

    updateParticles(w, pdt, bandTop);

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
      ctx.beginPath();
      ctx.arc(x, bandTop - t.h - t.r * 0.7, t.r, 0, Math.PI * 2);
      ctx.fill();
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

  function drawCharacter(x, y, phase, w, moving) {
    const sw = moving ? Math.sin(phase) : 0;
    const L = 20;
    const hip = L * Math.cos(0.55 * Math.abs(sw));
    const coat = mix('coat', w);
    const line = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1.15, 1.15);
    ctx.lineCap = 'round';

    ctx.fillStyle = 'rgba(0,0,0,.13)';
    ctx.beginPath(); ctx.ellipse(0, 1, 15, 3.5, 0, 0, Math.PI * 2); ctx.fill();

    // 뒤쪽 팔·다리
    ctx.strokeStyle = '#2c303a'; ctx.lineWidth = 6;
    line(0, -hip, Math.sin(-sw * 0.55) * L, -hip + Math.cos(sw * 0.55) * L);
    ctx.strokeStyle = rgb(shade(coat, 0.78)); ctx.lineWidth = 5;
    line(0, -hip - 17, Math.sin(sw * 0.6) * 13, -hip - 17 + Math.cos(sw * 0.6) * 13);

    // 앞쪽 다리
    ctx.strokeStyle = '#3a3f4b'; ctx.lineWidth = 6;
    line(0, -hip, Math.sin(sw * 0.55) * L, -hip + Math.cos(sw * 0.55) * L);

    // 몸
    ctx.fillStyle = rgb(coat);
    ctx.beginPath(); ctx.roundRect(-11, -hip - 23, 22, 26, 9); ctx.fill();

    // 앞쪽 팔
    ctx.strokeStyle = rgb(shade(coat, 0.88)); ctx.lineWidth = 5;
    line(0, -hip - 17, Math.sin(-sw * 0.6) * 13, -hip - 17 + Math.cos(sw * 0.6) * 13);

    // 겨울 목도리
    if (w[0] > 0.02) {
      ctx.globalAlpha = w[0];
      ctx.fillStyle = '#e2574c';
      const wave = Math.sin(phase * 1.3) * 2;
      ctx.beginPath(); ctx.roundRect(-20 - (moving ? 3 : 0), -hip - 23 + wave * 0.4, 12, 5, 2.5); ctx.fill();
      ctx.beginPath(); ctx.roundRect(-10, -hip - 25, 20, 7, 3.5); ctx.fill();
      ctx.globalAlpha = 1;
    }

    // 머리
    const hy = -hip - 34;
    ctx.fillStyle = '#ffe0c7';
    ctx.beginPath(); ctx.arc(0, hy, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2f2a28';
    ctx.beginPath(); ctx.arc(0, hy, 12, Math.PI * 0.95, Math.PI * 1.9); ctx.lineTo(-3, hy - 3); ctx.fill();
    ctx.beginPath(); ctx.arc(5.5, hy + 1, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(240,120,120,.5)';
    ctx.beginPath(); ctx.arc(6.5, hy + 5.5, 2.4, 0, Math.PI * 2); ctx.fill();

    // 여름 밀짚모자
    if (w[2] > 0.02) {
      ctx.globalAlpha = w[2];
      ctx.fillStyle = '#e9cb8d';
      ctx.beginPath(); ctx.ellipse(1, hy - 8, 17, 3.6, -0.06, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, hy - 8, 9, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#c8553d';
      ctx.fillRect(-9, hy - 11, 18, 2.4);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  /* ───────── 계절 입자 (눈·꽃잎·반짝임·낙엽) ───────── */
  const LEAF = ['#e07a3a', '#d4552d', '#e8a83c', '#b9502a'];
  function spawn(type) {
    const p = { type, x: Math.random() * (W + 200) - 100, y: -20, rot: Math.random() * 6.28, life: 0, seed: Math.random() * 100, frontLayer: Math.random() < 0.3 };
    if (type === 0) Object.assign(p, { r: 1.6 + Math.random() * 2.6, vx: -8, vy: 34 + Math.random() * 36, vr: 0 });
    if (type === 1) Object.assign(p, { r: 4 + Math.random() * 3, vx: -26, vy: 30 + Math.random() * 30, vr: 1.5 });
    if (type === 2) Object.assign(p, { r: 1.5 + Math.random() * 2.5, vx: 4, vy: -(8 + Math.random() * 14), vr: 0, y: H * (0.25 + Math.random() * 0.65), max: 3 + Math.random() * 3 });
    if (type === 3) Object.assign(p, { r: 5 + Math.random() * 3.5, vx: -34, vy: 42 + Math.random() * 34, vr: 2.2, color: LEAF[Math.random() * LEAF.length | 0] });
    particles.push(p);
  }

  function updateParticles(w, dt, bandTop) {
    if (dt > 0) {
      spawnAcc += dt * 13 * Math.min(1.6, W / 900);
      while (spawnAcc > 1) {
        spawnAcc--;
        let r = Math.random(), type = 0;
        for (let s = 0; s < 4; s++) { if (r < w[s]) { type = s; break; } r -= w[s]; }
        if (type === 2 && Math.random() < 0.55) continue; // 여름은 조금 덜 붐비게
        spawn(type);
      }
      for (const p of particles) {
        p.life += dt;
        p.x += (p.vx + Math.sin(p.life * 1.4 + p.seed) * 22) * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
      }
      particles = particles.filter(p => p.type === 2 ? p.life < p.max : p.y < H + 20);
    }
    for (const p of particles) if (!p.frontLayer) drawParticle(p);
  }

  function drawParticle(p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.type === 0) {
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      ctx.shadowColor = 'rgba(90,110,140,.35)'; ctx.shadowBlur = 4;
      ctx.beginPath(); ctx.arc(0, 0, p.r, 0, 6.29); ctx.fill();
    } else if (p.type === 1) {
      ctx.rotate(p.rot);
      ctx.scale(1, 0.55 + 0.45 * Math.sin(p.life * 3 + p.seed));
      ctx.fillStyle = 'rgba(255,190,208,.95)';
      ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * 0.62, 0, 0, 6.29); ctx.fill();
    } else if (p.type === 2) {
      const a = Math.sin(Math.PI * p.life / p.max);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, p.r * 4);
      g.addColorStop(0, `rgba(255,248,200,${0.85 * a})`);
      g.addColorStop(1, 'rgba(255,248,200,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, p.r * 4, 0, 6.29); ctx.fill();
    } else {
      ctx.rotate(p.rot);
      ctx.scale(1, 0.5 + 0.5 * Math.sin(p.life * 2.4 + p.seed));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(-p.r, 0);
      ctx.quadraticCurveTo(0, -p.r * 0.8, p.r, 0);
      ctx.quadraticCurveTo(0, p.r * 0.8, -p.r, 0);
      ctx.fill();
    }
    ctx.restore();
  }

  /* ───────── 조작 ───────── */
  $('#play').addEventListener('click', openPlayer);
  $('#back').addEventListener('click', closePlayer);
  $('#end-back').addEventListener('click', closePlayer);
  $('#replay').addEventListener('click', () => seek(0));
  $('#toggle').addEventListener('click', () => (ended ? seek(0) : setPlaying(!playing)));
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
