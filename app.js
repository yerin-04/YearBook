(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ───────── 설정 ───────── */
  const MAX_PER_MONTH = 2;
  const MAX_NOTES = 4; // 한 달에 넣을 수 있는 글 수 (재생 화면에 한꺼번에 뜨는 수)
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

  const ICONS = [
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M12 6.5l-2-2M12 6.5l2-2M12 17.5l-2 2M12 17.5l2 2"/></svg>',
    '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="6.5" r="3.4"/><circle cx="17.2" cy="10.3" r="3.4"/><circle cx="15.2" cy="16.4" r="3.4"/><circle cx="8.8" cy="16.4" r="3.4"/><circle cx="6.8" cy="10.3" r="3.4"/><circle cx="12" cy="12" r="2" fill="#fff"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"/></svg>',
    '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.8 4.2 3.4-1.4-.8 4 4.1.6-3 2.9 2.6 2.4-4.6.9.4 3.4-3.2-1.6V22h-1.4v-4.6l-3.2 1.6.4-3.4-4.6-.9 2.6-2.4-3-2.9 4.1-.6-.8-4 3.4 1.4z"/></svg>',
  ];
  const MONTHS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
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
  let issues = Array.from({ length: 12 }, () => []);
  try {
    const saved = JSON.parse(localStorage.getItem('yearbook-issues'));
    if (Array.isArray(saved)) issues = issues.map((_, i) => (Array.isArray(saved[i]) ? saved[i].map(String) : []));
  } catch { /* 저장된 이슈가 없으면 빈 상태로 시작 */ }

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

  // 카드 색은 계절 색(겨울 하늘 · 봄 핑크 · 여름 연두 · 가을 주황)의 톤온톤. 같은 계절 안에서 달마다 농도만 달라진다.
  const TONE = [0, 1, 0, 1, 2, 0, 1, 2, 0, 1, 2, 2];
  // 달마다 글을 여러 개 적을 수 있다. 저장은 줄바꿈으로 이어 붙인 문자열 그대로(notes[m])
  function notesHTML(m) {
    const lines = notes[m].split('\n');
    const rows = lines.map((t, i) => `<div class="note-row">
        <input class="note" type="text" maxlength="60" placeholder="${i ? '한마디 더' : '이 달의 기록이나 한마디'}" aria-label="${m + 1}월 기록 ${i + 1}" value="${esc(t).replace(/"/g, '&quot;')}">
        ${lines.length > 1 ? `<button class="note-del" data-i="${i}" aria-label="이 글 삭제">×</button>` : ''}
      </div>`).join('');
    return `<div class="notes">${rows}${lines.length < MAX_NOTES ? '<button class="note-add">+ 글 추가</button>' : ''}</div>`;
  }
  const saveNotes = () => { localStorage.setItem('yearbook-notes', JSON.stringify(notes)); updateCount(); };
  // 카드 한 장만 다시 그린다 (보고 있던 위치와 선택 상태 유지)
  function refreshCard(m) {
    const old = $(`.card[data-m="${m}"]`, grid);
    const box = document.createElement('div');
    box.innerHTML = cardHTML(m);
    const el = box.firstElementChild;
    el.classList.toggle('active', old.classList.contains('active'));
    old.replaceWith(el);
    return el;
  }

  const MONTH_EN = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];

  // 달 카드: 폴라로이드. 위쪽 사진 창에 사진 칸 두 개, 아래 여백에 타자기 글씨로 달 이름과 기록
  function cardHTML(m) {
    const list = photos[m];
    const slots = [];
    for (let i = 0; i < MAX_PER_MONTH; i++) {
      const p = list[i];
      slots.push(p
        ? `<div class="slot"><img src="${p.url}" alt="${m + 1}월 사진 ${i + 1}"><button class="remove" data-id="${p.id}" aria-label="사진 삭제">×</button></div>`
        : `<button class="slot empty" aria-label="${m + 1}월 사진 추가">+</button>`);
    }
    return `<section class="card p${m % 4}" data-m="${m}">
      <div class="slots">${slots.join('')}</div>
      <div class="label"><h3>${m + 1}월 · ${MONTH_EN[m]}</h3><span>${list.length} / ${MAX_PER_MONTH}</span></div>
      ${notesHTML(m)}
    </section>`;
  }

  // 1월부터 12월까지 한 줄로 넘기는 캐러셀. 맨 끝(12월 옆)에는 마무리 문구 카드가 있다.
  // 다시 그려도 보고 있던 달이 유지되도록 위치를 기억한다.
  let carIndex = 0, headSeason = -1, headRange = '';
  const track = () => $('.cards', grid);
  const groupOf = m => GROUPS.find(g => g.months.includes(m));

  function renderGrid() {
    grid.innerHTML = `<section class="group">
      <header class="group-head"><span class="icon"></span><h2></h2><span class="range"></span></header>
      <div class="carousel">
        <div class="cards">${MONTHS.map(cardHTML).join('')}
          <div class="outro">
            <p>여기까지 오느라<br>정말 수고했어요.</p>
            <p class="small">이제 일 년을 함께 걸어 볼까요?</p>
            <button class="primary" data-play>✦ 재생하기</button>
          </div>
        </div>
      </div>
      <div class="dots">${MONTHS.map(m => `<button class="dot-btn t${SEASON_OF[m]}" data-i="${m}" aria-label="${m + 1}월 보기"></button>`).join('')}</div>
    </section>`;
    headSeason = -1; headRange = '';
    layoutCarousels();
    updateCount();
  }

  function markActive() {
    const i = carIndex;
    [...track().children].forEach((c, k) => c.classList.toggle('active', k === i));
    $$('.dots .dot-btn', grid).forEach((d, k) => d.classList.toggle('on', k === i));
    // 가운데 온 달의 계절로 제목과 색을 바꾼다
    const g = groupOf(Math.min(11, i));
    if (g.s !== headSeason) {
      headSeason = g.s;
      $('.group', grid).className = `group t${g.s}`;
      $('.group-head .icon', grid).innerHTML = ICONS[g.s];
      $('.group-head h2', grid).textContent = g.title;
    }
    if (g.range !== headRange) { headRange = g.range; $('.group-head .range', grid).textContent = g.range; }
  }
  function goCard(i, smooth = true) {
    const t = track();
    i = Math.max(0, Math.min(t.children.length - 1, i));
    carIndex = i;
    const c = t.children[i];
    t.scrollTo({ left: c.offsetLeft - (t.clientWidth - c.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'instant' });
    markActive();
  }
  function layoutCarousels() {
    if (!grid.hidden && track()) goCard(carIndex, false);
  }

  // 밀어서 넘기면 가운데에 온 카드가 선택된다
  grid.addEventListener('scroll', e => {
    const t = e.target;
    if (!t.classList || !t.classList.contains('cards')) return;
    const mid = t.scrollLeft + t.clientWidth / 2;
    let best = 0, dist = Infinity;
    [...t.children].forEach((c, i) => {
      const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
      if (d < dist) { dist = d; best = i; }
    });
    if (best !== carIndex) { carIndex = best; markActive(); }
  }, true);

  // 마우스로 잡아 끌기
  let drag = null, dragged = false;
  grid.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('textarea, input')) return;
    const t = e.target.closest('.cards');
    if (t) drag = { t, x: e.clientX, left: t.scrollLeft, moved: false };
  });
  addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 6) return;
    drag.moved = true;
    drag.t.classList.add('dragging');
    drag.t.scrollLeft = drag.left - dx;
  });
  addEventListener('pointerup', () => {
    if (!drag) return;
    const { t, moved } = drag;
    drag = null;
    if (!moved) return;
    dragged = true;
    setTimeout(() => { dragged = false; }, 60);
    t.classList.remove('dragging');
    goCard(carIndex);
  });

  function updateCount() {
    const n = photos.reduce((a, l) => a + l.length, 0);
    const k = notes.filter(t => t.trim()).length;
    const parts = [];
    if (n) parts.push(`사진 ${n}장`);
    if (k) parts.push(`기록 ${k}개`);
    const q = issues.reduce((a, l, m) => a + l.length + visibleNews(m).length, 0);
    if (q) parts.push(`이슈 ${q}개`);
    $('#count').textContent = parts.join(' · ') || '아직 비어 있어요';
  }

  grid.addEventListener('click', e => {
    if (dragged) return; // 끌다가 놓은 건 클릭으로 치지 않는다
    const dotBtn = e.target.closest('.dot-btn');
    if (dotBtn) return goCard(+dotBtn.dataset.i);
    const item = e.target.closest('.cards > *');
    if (item && !item.classList.contains('active')) return goCard([...item.parentElement.children].indexOf(item));
    if (e.target.closest('[data-play]')) return $('#play').click();
    const card = e.target.closest('.card');
    if (!card) return;
    const m = +card.dataset.m;
    const rm = e.target.closest('.remove');
    if (rm) return removePhoto(m, rm.dataset.id);
    if (e.target.closest('.note-add')) return addNote(m);
    const del = e.target.closest('.note-del');
    if (del) {
      const lines = notes[m].split('\n');
      lines.splice(+del.dataset.i, 1);
      notes[m] = lines.join('\n');
      saveNotes();
      return refreshCard(m);
    }
    if (e.target.closest('.slot.empty')) {
      pendingMonth = m;
      fileInput.value = '';
      fileInput.click();
    }
  });
  grid.addEventListener('input', e => {
    if (!e.target.classList.contains('note')) return;
    const card = e.target.closest('.card');
    notes[+card.dataset.m] = $$('.note', card).map(n => n.value.replace(/\n/g, ' ')).join('\n');
    saveNotes();
  });
  function addNote(m) {
    if (notes[m].split('\n').length >= MAX_NOTES) return;
    notes[m] += '\n';
    saveNotes();
    const inputs = $$('.note', refreshCard(m));
    inputs[inputs.length - 1].focus({ preventScroll: true });
  }
  // 엔터를 누르면 글 한 줄이 더 생긴다
  grid.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.isComposing || !e.target.classList.contains('note')) return;
    e.preventDefault();
    addNote(+e.target.closest('.card').dataset.m);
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

  /* ───────── 탭 · 올해의 이슈 ───────── */
  const issuesEl = $('#issues');
  const MAX_ISSUES = 6;

  // 미리 채워진 뉴스: 그 해의 자료가 있을 때만 보이고, 필요 없는 건 숨길 수 있다
  let hiddenNews = [];
  try { hiddenNews = JSON.parse(localStorage.getItem('yearbook-news-hidden')) || []; } catch { /* 숨긴 뉴스 없음 */ }
  const newsOf = m => ((window.YEARBOOK_NEWS || {})[year] || [])[m] || [];
  const newsKey = (m, i) => `${year}-${m}-${i}`;
  const visibleNews = m => newsOf(m).map((n, i) => ({ n, i })).filter(({ i }) => !hiddenNews.includes(newsKey(m, i)));

  function renderIssues(focusMonth = -1) {
    const hasNews = issues.some((_, m) => newsOf(m).length);
    const hiddenCount = hiddenNews.filter(k => k.startsWith(year + '-')).length;
    issuesEl.innerHTML = `<p class="issues-lead">${hasNews ? `${year}년 달마다 있었던 주요 뉴스를 미리 채워 두었어요. 필요 없는 건 지우고, 나만의 사건도 더해 보세요.` : '올해 달마다 있었던 큰 일들을 정리해 보세요. 세상의 뉴스도, 나만의 사건도 좋아요.'}${hiddenCount ? ` <button class="restore-news">숨긴 뉴스 ${hiddenCount}개 다시 보기</button>` : ''}</p>
      <div class="issue-list">${issues.map((list, m) => `<section class="issue-row g${SEASON_OF[m]}" data-m="${m}">
        <h3><span class="dot"></span>${m + 1}월</h3>
        <div class="issue-body">
          <ul>${visibleNews(m).map(({ n, i }) => `<li class="news"><time>${n[0]}</time><span>${esc(n[1])}</span><button class="hide-news" data-i="${i}" aria-label="뉴스 숨기기">×</button></li>`).join('')}${list.map((t, i) => `<li><span>${esc(t)}</span><button class="remove-issue" data-i="${i}" aria-label="이슈 삭제">×</button></li>`).join('')}</ul>
          ${list.length < MAX_ISSUES ? `<input class="issue-input" maxlength="60" placeholder="${list.length || visibleNews(m).length ? '나만의 이슈 더하기 (Enter)' : '이 달의 큰 이슈를 적고 Enter'}" aria-label="${m + 1}월 이슈 추가">` : ''}
        </div>
      </section>`).join('')}</div>${hasNews ? '<p class="news-src">뉴스는 위키백과 <a href="https://en.wikipedia.org/wiki/2026" target="_blank" rel="noopener">2026</a> · <a href="https://en.wikipedia.org/wiki/2026_in_South_Korea" target="_blank" rel="noopener">2026 in South Korea</a> 문서를 바탕으로 정리했어요.</p>' : ''}`;
    if (focusMonth >= 0) { const inp = $(`.issue-row[data-m="${focusMonth}"] .issue-input`, issuesEl); if (inp) inp.focus(); }
  }
  function saveIssues() {
    localStorage.setItem('yearbook-issues', JSON.stringify(issues));
    updateCount();
  }
  issuesEl.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.isComposing || !e.target.classList.contains('issue-input')) return;
    const text = e.target.value.trim();
    if (!text) return;
    const m = +e.target.closest('.issue-row').dataset.m;
    issues[m].push(text);
    saveIssues();
    renderIssues(m);
  });
  issuesEl.addEventListener('click', e => {
    if (e.target.closest('.restore-news')) {
      hiddenNews = hiddenNews.filter(k => !k.startsWith(year + '-'));
      localStorage.setItem('yearbook-news-hidden', JSON.stringify(hiddenNews));
      updateCount();
      return renderIssues();
    }
    const hide = e.target.closest('.hide-news');
    if (hide) {
      hiddenNews.push(newsKey(+hide.closest('.issue-row').dataset.m, +hide.dataset.i));
      localStorage.setItem('yearbook-news-hidden', JSON.stringify(hiddenNews));
      updateCount();
      return renderIssues();
    }
    const rm = e.target.closest('.remove-issue');
    if (!rm) return;
    issues[+rm.closest('.issue-row').dataset.m].splice(+rm.dataset.i, 1);
    saveIssues();
    renderIssues();
  });

  $('.tabs').addEventListener('click', e => {
    const tab = e.target.closest('.tab');
    if (!tab) return;
    $$('.tab').forEach(t => { t.classList.toggle('on', t === tab); t.setAttribute('aria-selected', t === tab); });
    grid.hidden = tab.dataset.tab !== 'photos';
    issuesEl.hidden = tab.dataset.tab !== 'issues';
    layoutCarousels();
  });

  const yearInput = $('#year');
  yearInput.value = year;
  $('#hero-year').textContent = year;
  yearInput.addEventListener('input', () => {
    yearInput.value = yearInput.value.replace(/\D/g, '').slice(0, 4);
    year = yearInput.value;
    localStorage.setItem('yearbook-year', year);
    $('#hero-year').textContent = year;
    renderIssues();
    updateCount();
    document.title = `${year} YearBook · 사진으로 돌아보는 나의 한 해`;
  });
  document.title = `${year} YearBook · 사진으로 돌아보는 나의 한 해`;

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
  let ctx = canvas.getContext('2d'); // 영상 저장 중에는 녹화용 캔버스로 잠시 바뀐다
  const bubble = $('#bubble');
  const ghost = $('#ghost');
  const capBox = $('#captions');
  const notesBtn = $('#notes-toggle');
  const ticks = $('#ticks');
  const endEl = $('#end');
  const slides = $$('.slide', player).map(el => ({ el, img: $('img', el), blur: $('.blur', el) }));

  let W = 0, H = 0, charX = 0, dpr = 1, capKey = null;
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
    dpr = Math.min(2, devicePixelRatio || 1);
    W = player.clientWidth; H = player.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    charX = Math.max(84, W * 0.28);
    sceneK = W < 640 ? 1.3 : 1;
    bubble.style.left = charX + 14 + 'px';
    moveTickBar();
  }

  // 사진은 걷는 방향에 맞춰 오른쪽에서 밀려 들어오고 왼쪽으로 빠진다 (뒤로 이동하면 반대)
  let slideOrder = -1;
  function setSlide(key, url, order) {
    if (key === slideKey) return;
    slideKey = key;
    const fwd = order >= slideOrder;
    slideOrder = order;
    const cur = slides[front], nxt = slides[1 - front];
    cur.el.dataset.pos = fwd ? 'left' : 'right';
    if (!url) return;
    nxt.el.classList.add('jump');
    nxt.el.dataset.pos = fwd ? 'right' : 'left';
    nxt.img.src = url;
    nxt.blur.style.backgroundImage = `url("${url}")`;
    nxt.img.style.animation = 'none';
    void nxt.img.offsetWidth;
    nxt.img.style.animation = '';
    nxt.el.classList.remove('jump');
    nxt.el.dataset.pos = 'center';
    front = 1 - front;
  }

  // 그 달의 글을 줄 단위로 나눠 화면 여기저기 랜덤한 자리에 놓는다
  function placeCaptions(note) {
    capBox.classList.remove('show');
    capBox.innerHTML = '';
    const placed = [];
    const top = W < 640 ? 128 : 92, bottom = 200;
    note.split('\n').map(t => t.trim()).filter(Boolean).slice(0, MAX_NOTES).forEach((text, i) => {
      const el = document.createElement('p');
      el.className = 'cap';
      el.textContent = text;
      el.style.fontSize = `calc(var(--cap) * ${(0.9 + Math.random() * 0.4).toFixed(2)})`;
      el.style.transitionDelay = `${i * 0.45}s`;
      el.style.setProperty('--rot', `${(Math.random() * 6 - 3).toFixed(1)}deg`);
      capBox.appendChild(el);
      const w = el.offsetWidth, h = el.offsetHeight;
      let x, y, tries = 0;
      do {
        x = 20 + Math.random() * Math.max(0, W - w - 40);
        y = top + Math.random() * Math.max(0, H - top - bottom - h);
      } while (++tries < 14 && placed.some(r => x < r.x + r.w + 16 && x + w + 16 > r.x && y < r.y + r.h + 12 && y + h + 12 > r.y));
      placed.push({ x, y, w, h });
      el.style.left = x + 'px';
      el.style.top = y + 'px';
    });
    void capBox.offsetWidth; // 새 위치에서 페이드 인이 시작되도록
  }

  // 현재 달을 나타내는 분홍 동그라미가 단계 사이를 미끄러지듯 옮겨 간다
  function moveTickBar() {
    const li = ticks.children[curMonth];
    if (!li) return;
    const btn = li.lastElementChild, bar = $('#tick-bar');
    bar.style.width = bar.style.height = btn.offsetWidth + 'px';
    bar.style.transform = `translate(${btn.offsetLeft}px, ${btn.offsetTop}px)`;
  }

  function setMonth(m) {
    if (m === curMonth) return;
    curMonth = m;
    bubble.textContent = `${m + 1}월`;
    ghost.textContent = m + 1;
    ghost.classList.remove('show');
    void ghost.offsetWidth;
    ghost.classList.add('show'); // 달이 바뀐 직후에만 잠깐 떴다가 사라진다
    bubble.classList.remove('pop');
    void bubble.offsetWidth;
    bubble.classList.add('pop');
    $$('li', ticks).forEach((li, i) => { li.classList.toggle('done', i <= m); li.lastElementChild.classList.toggle('now', i === m); });
    moveTickBar();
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
    slides.forEach(s => { s.el.classList.add('jump'); s.el.dataset.pos = 'right'; void s.el.offsetWidth; s.el.classList.remove('jump'); });
    slideOrder = -1;
    capBox.classList.remove('show'); capKey = null;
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
    layoutCarousels();
    fitWordmark();
    startHero();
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
      setSlide(list[i].id, list[i].url, m * 10 + i);
    } else {
      setSlide(`empty-${m}`, null, m * 10);
    }

    // 그 달의 기록: 달이 시작되면 떠올랐다가 조금 뒤 사라진다
    const note = notes[m].trim();
    const show = notesOn && !!note && !ended && local > 0.4 && local < Math.min(durs[m] - 0.8, 0.4 + NOTE_SHOW);
    if (show && capKey !== m) { capKey = m; placeCaptions(note); }
    if (!show) capKey = null;
    capBox.classList.toggle('show', show);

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

  let sceneK = 1; // 하단 장면(기린·표지판·나무) 배율. 휴대폰처럼 좁은 화면에서는 조금 키운다

  function draw(w, season, pdt, clear = true) {
    if (clear) ctx.clearRect(0, 0, W, H);
    clock += pdt;
    const s = sceneK;
    const bandTop = H - 54 * s;
    const feetY = H - 32 * s;
    const world = elapsed * SPEED;
    const ground = mix('ground', w);
    const crown = mix('crown', w);

    drawSun(w[2]);
    updateParticles(season, pdt);

    // 땅 위로 은은하게 번지는 계절빛
    const g = ctx.createLinearGradient(0, bandTop - 130 * s, 0, bandTop);
    g.addColorStop(0, rgb(ground, 0));
    g.addColorStop(1, rgb(ground, 0.5));
    ctx.fillStyle = g;
    ctx.fillRect(0, bandTop - 130 * s, W, 130 * s);

    // 나무
    for (const t of trees) {
      const x = charX + t.x - world * 0.85 - 40; // 살짝 느리게 흘러 깊이감을 준다
      if (x < -40 || x > W + 40) continue;
      ctx.fillStyle = '#8a6a52';
      ctx.fillRect(x - 2 * s, bandTop - t.h * s, 4 * s, t.h * s + 2);
      ctx.fillStyle = rgb(shade(crown, t.k));
      dot(x, bandTop - (t.h + t.r * 0.7) * s, t.r * s);
    }

    // 땅
    ctx.fillStyle = rgb(ground);
    ctx.fillRect(0, bandTop, W, H - bandTop);
    ctx.fillStyle = rgb(shade(ground, 0.9));
    ctx.fillRect(0, bandTop, W, 2);

    // 달 표지판
    ctx.font = `700 ${11 * s}px "Pretendard Variable", "Malgun Gothic", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let m = 0; m < 12; m++) {
      const x = charX + starts[m] * SPEED - world + 84 * s;
      if (x < -40 || x > W + 40) continue;
      ctx.fillStyle = '#9b7a60';
      ctx.fillRect(x - 1.5 * s, bandTop - 26 * s, 3 * s, 28 * s);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.roundRect(x - 18 * s, bandTop - 42 * s, 36 * s, 19 * s, 5 * s);
      ctx.fill();
      ctx.fillStyle = '#3a3a38';
      ctx.fillText(`${m + 1}월`, x, bandTop - 32 * s);
    }

    drawCharacter(charX, feetY, world / 9, season, playing);

    // 캐릭터 앞쪽으로도 떨어지는 입자
    for (const p of particles) if (p.frontLayer) drawParticle(p);
  }

  /* ───────── 여름 햇빛 ───────── */
  function drawSun(a) {
    if (a <= 0.01) return;
    const small = W < 640;
    const cx = small ? 58 : 96, cy = small ? 168 : 136, R = small ? 26 : 34;
    const far = Math.hypot(W, H);
    ctx.save();
    ctx.globalAlpha = a;

    // 화면 전체로 번지는 따뜻한 빛
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, far * 0.8);
    glow.addColorStop(0, 'rgba(255,238,160,.3)');
    glow.addColorStop(0.22, 'rgba(255,232,150,.09)');
    glow.addColorStop(1, 'rgba(255,232,150,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // 내리쬐는 빛줄기
    ctx.translate(cx, cy);
    for (let i = 0; i < 5; i++) {
      const ang = 0.16 + i * 0.3 + Math.sin(clock * 0.4 + i) * 0.03;
      const half = 0.05 + 0.02 * Math.sin(clock * 0.7 + i * 2);
      const beam = ctx.createLinearGradient(0, 0, Math.cos(ang) * far, Math.sin(ang) * far);
      beam.addColorStop(0, 'rgba(255,246,196,.15)');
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

  /* ───────── 캐릭터 (기린) ───────── */
  // 별도 캔버스에 그린 뒤 고운 잡티를 얹어 보송보송한 질감을 낸다.
  const GIRAFFE = { base: [246, 216, 152], light: [252, 235, 198], spot: [204, 146, 92], ear: [224, 170, 118] };
  const GW = 150, GH = 132, GOX = 62, GOY = 122, GK = 0.9;
  const gcv = document.createElement('canvas');
  const gx = gcv.getContext('2d');
  const fluff = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const x = c.getContext('2d');
    const d = x.createImageData(96, 96);
    for (let i = 0; i < d.data.length; i += 4) {
      d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() > 0.5 ? 255 : 120;
      d.data[i + 3] = Math.random() * 52;
    }
    x.putImageData(d, 0, 0);
    return c;
  })();

  let gS = 0;
  function sizeGiraffe(scale) {
    if (gS === scale) return;
    gS = scale;
    gcv.width = Math.ceil(GW * scale); gcv.height = Math.ceil(GH * scale);
  }

  function drawCharacter(x, y, phase, season, moving) {
    const k = GK * sceneK;
    sizeGiraffe(dpr * sceneK);
    ctx.fillStyle = 'rgba(0,0,0,.13)';
    ctx.beginPath(); ctx.ellipse(x + 1, y + 1, 22 * k, 4.5 * k, 0, 0, Math.PI * 2); ctx.fill();
    paintGiraffe(phase, season, moving);
    ctx.drawImage(gcv, x - GOX * k, y - GOY * k, GW * k, GH * k);
  }

  function paintGiraffe(phase, season, moving) {
    const sw = moving ? Math.sin(phase) : 0;
    const bob = moving ? Math.abs(Math.cos(phase)) * 1.3 : 0;
    const { base, light, spot, ear } = GIRAFFE;

    // 가장자리를 같은 색으로 살짝 번지게 해 털이 일어난 느낌을 준다
    const fur = (c, blur = 2.4) => { gx.fillStyle = gx.strokeStyle = rgb(c); gx.shadowColor = rgb(c); gx.shadowBlur = blur * gS / 2; };
    const flat = c => { gx.fillStyle = gx.strokeStyle = c; gx.shadowBlur = 0; };
    const circ = (cx, cy, r) => { gx.beginPath(); gx.arc(cx, cy, r, 0, 6.29); gx.fill(); };
    const ell = (cx, cy, rx, ry, rot = 0) => { gx.beginPath(); gx.ellipse(cx, cy, rx, ry, rot, 0, 6.29); gx.fill(); };
    const seg = (x1, y1, x2, y2, wd) => { gx.lineWidth = wd; gx.beginPath(); gx.moveTo(x1, y1); gx.lineTo(x2, y2); gx.stroke(); };
    const leg = (hx, a, c) => {
      gx.save(); gx.translate(hx, -21); gx.rotate(a); fur(c);
      gx.beginPath(); gx.roundRect(-5.5, 0, 11, 21, 5.5); gx.fill(); gx.restore();
    };
    const scarf = c => {
      fur(c, 1.2);
      seg(1, -41 + Math.sin(phase * 1.3) * 0.8, -9 - (moving ? 3 : 0), -36 + Math.sin(phase * 1.3) * 2, 6);
      seg(3, -44, 17, -40, 7.5);
    };
    const flower = (cx, cy) => {
      flat('#ff9db8');
      for (let i = 0; i < 5; i++) circ(cx + Math.cos(i * 1.257) * 2.9, cy + Math.sin(i * 1.257) * 2.9, 2.3);
      flat('#ffd95a'); circ(cx, cy, 1.7);
    };

    gx.setTransform(gS, 0, 0, gS, 0, 0);
    gx.clearRect(0, 0, GW + 1, GH + 1);
    gx.save();
    gx.translate(GOX, GOY);
    gx.lineCap = gx.lineJoin = 'round';

    // 뒤쪽 다리 · 꼬리
    const far = shade(base, 0.87);
    leg(-12, sw * 0.42, far);
    leg(9, -sw * 0.42, far);
    gx.translate(0, -bob);
    fur(base); circ(-20, -31, 4.4);
    gx.translate(0, bob);

    // 앞쪽 다리
    leg(-8, -sw * 0.42, base);
    leg(13, sw * 0.42, base);

    // 몸통 · 목
    gx.translate(0, -bob);
    fur(base);
    ell(0, -29, 20.5, 14.5);
    seg(8, -35, 13, -58, 15.5);
    fur(spot, 1);
    [[-9, -31, 5], [3, -23, 4.4], [-15, -23, 3.4], [-1, -38, 3.6], [11, -29, 3.8], [8, -48, 3.4], [14, -55, 2.8], [4, -42, 2.4]]
      .forEach(([cx, cy, r]) => circ(cx, cy, r));

    if (season === 0) scarf([226, 87, 76]);
    if (season === 1) scarf([247, 160, 184]);
    if (season === 3) scarf([222, 164, 56]);

    // 머리 (걸을 때 살짝 끄덕인다)
    gx.translate(13, -58);
    gx.rotate(moving ? Math.sin(phase * 2) * 0.035 : 0);
    gx.translate(-13, 58);

    fur(base); ell(0, -80, 7.2, 5.2, -0.5); ell(33, -79, 7.2, 5.2, 0.5);
    fur(ear, 0.8); ell(0.5, -79.6, 4.2, 2.8, -0.5); ell(32.5, -78.6, 4.2, 2.8, 0.5);

    fur(base); circ(16, -70, 17);
    fur(spot, 1); circ(8, -82, 3.5); circ(21, -84, 3); circ(4, -63, 4.2);
    fur(light, 2); ell(23, -64, 11.5, 9);

    // 머리 장식: 뿔보다 먼저 그려 뿔이 그 사이로 솟게 한다
    if (season === 0) {                     // 겨울: 귀마개
      flat('#e2574c'); gx.beginPath(); gx.arc(16, -70, 18.6, Math.PI * 1.1, Math.PI * 1.9); gx.lineWidth = 3.6; gx.stroke();
    } else if (season === 2) {              // 여름: 밀짚모자
      fur([233, 203, 141], 1); ell(16, -86, 21, 4.3);
      gx.beginPath(); gx.arc(16, -86, 8.6, Math.PI, 0); gx.fill();
      flat('#c8553d'); gx.fillRect(7.6, -89.4, 16.8, 2.5);
    } else if (season === 3) {              // 가을: 베레모
      fur([142, 47, 58], 1); ell(11, -87.5, 13.5, 5.6, -0.16);
      gx.fillRect(10, -95, 1.7, 3.5);
    }

    // 뿔
    fur(base, 1.6); seg(9, -85, 6.5, -93.5, 5.2); seg(23, -86, 25.5, -93.5, 5.2);
    fur(spot, 1.6); circ(6, -95.5, 4.5); circ(26, -95.5, 4.5);

    if (season === 0) { fur([255, 255, 255], 2.4); circ(-1.5, -76, 6.6); circ(34, -75, 6.6); }
    if (season === 1) { flower(7, -86); flower(16, -89); flower(25, -86.5); }

    // 눈 · 코
    flat('#15120f'); circ(13, -71, 2.5); circ(29, -70, 2.3);
    flat('rgba(255,255,255,.9)'); circ(13.8, -71.8, 0.8); circ(29.7, -70.8, 0.7);
    flat('#5a4038');
    gx.beginPath(); gx.moveTo(20.6, -67.4); gx.lineTo(26, -67.4); gx.lineTo(23.3, -64.2); gx.closePath();
    gx.lineWidth = 1.6; gx.stroke(); gx.fill();
    gx.restore();

    // 보송한 질감과 은은한 입체감
    gx.setTransform(1, 0, 0, 1, 0, 0);
    gx.shadowBlur = 0;
    gx.globalCompositeOperation = 'source-atop';
    gx.fillStyle = gx.createPattern(fluff, 'repeat');
    gx.fillRect(0, 0, gcv.width, gcv.height);
    const lightG = gx.createLinearGradient(0, 0, gcv.width * 0.6, gcv.height);
    lightG.addColorStop(0, 'rgba(255,255,255,.14)');
    lightG.addColorStop(0.5, 'rgba(255,255,255,0)');
    lightG.addColorStop(1, 'rgba(120,80,40,.14)');
    gx.fillStyle = lightG;
    gx.fillRect(0, 0, gcv.width, gcv.height);
    gx.globalCompositeOperation = 'source-over';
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

  /* ───────── 영상으로 저장 ───────── */
  // 재생 화면을 캔버스 한 장에 직접 그려서(배경·사진·기린·글·말풍선) 그대로 녹화한다.
  // 상단바 같은 조작 버튼은 영상에 들어가지 않는다.
  const recEl = $('#rec');
  const recCv = $('#rec-canvas');
  let recState = null;
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const easeIO = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const loadImg = url => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
  const TEXT_FONT = '"Pretendard Variable", "Malgun Gothic", sans-serif';

  async function startRecording() {
    if (recState) return;
    endEl.hidden = true;
    const mime = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
      .find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
    const RW = innerWidth >= innerHeight ? 1280 : 720, RH = RW === 1280 ? 720 : 1280;

    recState = { pending: true }; // 준비하는 동안 두 번 눌리지 않게
    cancelAnimationFrame(raf);
    setPlaying(false);
    $('#rec-pct').textContent = '준비 중';
    $('#rec-bar').style.width = '0%';
    recEl.hidden = false;

    // 되는 브라우저에서는 화면을 실시간으로 녹화하지 않고, 한 장씩 그려 곧바로 인코딩한다 (훨씬 빠르다)
    const encCfg = { codec: 'avc1.42001f', width: RW, height: RH, bitrate: 6000000, framerate: REC_FPS };
    const fast = await canEncodeFast(encCfg);
    if (!fast && (!mime || !recCv.captureStream)) {
      recState = null;
      recEl.hidden = true;
      toast('이 브라우저에서는 영상 저장을 지원하지 않아요');
      return restartPlayer();
    }
    $('.rec-hint').textContent = fast ? '금방 끝나요. 잠시만 기다려 주세요.' : '실제 재생 시간만큼 걸려요. 끝날 때까지 이 화면을 열어 두세요.';

    const saved = { ctx, W, H, charX };
    try {
      // 사진과 흐린 배경용 축소본, 글씨체를 미리 준비
      const media = new Map();
      for (const list of photos) for (const p of list) {
        const img = await loadImg(p.url);
        const tiny = document.createElement('canvas');
        tiny.width = RW >= RH ? 48 : 27; tiny.height = RW >= RH ? 27 : 48;
        const k = Math.max(tiny.width / img.width, tiny.height / img.height);
        tiny.getContext('2d').drawImage(img, (tiny.width - img.width * k) / 2, (tiny.height - img.height * k) / 2, img.width * k, img.height * k);
        media.set(p.id, { img, tiny });
      }
      if (document.fonts) {
        const sample = notes.join('') + '월한해동안수고했어요0123456789';
        await Promise.all([document.fonts.load(`700 28px ${TEXT_FONT}`, sample), document.fonts.load('28px "Bagel Fat One"', sample)]).catch(() => {});
      }

      recCv.width = RW; recCv.height = RH;
      ctx = recCv.getContext('2d');
      W = RW; H = RH; charX = Math.max(84, W * 0.28);
      sceneK = RW < RH ? 2.4 : 1; // 세로 영상(720폭)은 휴대폰 화면(약 390폭)에서 보이는 크기에 맞춘다
      buildTimeline();
      elapsed = 0; clock = 0; spawnAcc = 0; particles = [];
      playing = true; // 기린이 걷도록 (버튼 표시는 건드리지 않는다)

      recState = { media, recorder: null, saved, t: 0, cancelled: false, capM: -1, caps: [], slide: { cur: null, prev: null, key: null, order: -1, fwd: true, t0: -9 } };
      if (fast) {
        await encodeFast(encCfg);
      } else {
        const recorder = new MediaRecorder(recCv.captureStream(REC_FPS), { mimeType: mime, videoBitsPerSecond: 8000000 });
        const chunks = [];
        recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
        recorder.onstop = () => finishRecording(chunks, mime);
        recState.recorder = recorder;
        recorder.start();
        last = performance.now();
        raf = requestAnimationFrame(recFrame);
      }
    } catch (e) {
      console.warn(e);
      ({ ctx, W, H, charX } = saved);
      recState = null;
      recEl.hidden = true;
      toast('영상을 만들지 못했어요');
      restartPlayer();
    }
  }

  const END_HOLD = 3; // 마지막 인사 화면이 떠 있는 시간(초)

  const REC_FPS = 30;
  const MUXER_URL = 'https://cdn.jsdelivr.net/npm/mp4-muxer@5.2.1/build/mp4-muxer.min.js';

  // 빠른 인코딩(WebCodecs + MP4 묶음 도구)을 쓸 수 있는지. 안 되면 실시간 녹화로 돌아간다
  async function canEncodeFast(cfg) {
    try {
      if (!window.VideoEncoder || !window.VideoFrame) return false;
      // 그래픽 칩 인코더를 쓸 수 있으면 그쪽이 훨씬 빠르다
      if ((await VideoEncoder.isConfigSupported({ ...cfg, hardwareAcceleration: 'prefer-hardware' })).supported) cfg.hardwareAcceleration = 'prefer-hardware';
      else if (!(await VideoEncoder.isConfigSupported(cfg)).supported) return false;
      if (!window.Mp4Muxer) {
        await new Promise((res, rej) => {
          const el = document.createElement('script');
          el.src = MUXER_URL; el.onload = res; el.onerror = rej;
          document.head.appendChild(el);
        });
      }
      return !!window.Mp4Muxer;
    } catch (e) { return false; }
  }

  // 정해진 간격(1/30초)으로 한 장씩 그려 바로 인코딩한다. 실시간을 기다리지 않아 재생 시간보다 훨씬 빨리 끝난다
  async function encodeFast(cfg) {
    const st = recState;
    const target = new Mp4Muxer.ArrayBufferTarget();
    const muxer = new Mp4Muxer.Muxer({ target, video: { codec: 'avc', width: cfg.width, height: cfg.height }, fastStart: 'in-memory' });
    let err = null;
    const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: e => { err = e; } });
    enc.configure(cfg);
    const pause = ms => new Promise(r => setTimeout(r, ms));
    let i = 0, done = false, lastYield = performance.now();
    while (!done && !st.cancelled && !err) {
      done = recStep(1 / REC_FPS);
      const frame = new VideoFrame(recCv, { timestamp: Math.round(i * 1e6 / REC_FPS), duration: Math.round(1e6 / REC_FPS) });
      enc.encode(frame, { keyFrame: i % 60 === 0 });
      frame.close();
      i++;
      // 인코더가 밀리면 한 장 처리될 때까지만 기다린다 (타이머로 기다리면 훨씬 느리다)
      while (enc.encodeQueueSize > 10 && !err) { await Promise.race([new Promise(r => enc.addEventListener('dequeue', r, { once: true })), pause(50)]); }           // 인코더가 밀리면 잠깐 기다린다
      if (performance.now() - lastYield > 50) { await pause(0); lastYield = performance.now(); } // 진행률 표시·취소 버튼이 살아 있도록
    }
    if (err) { try { enc.close(); } catch (e) {} throw err; }
    if (st.cancelled) { try { enc.close(); } catch (e) {} return finishRecording([], 'video/mp4'); }
    await enc.flush();
    enc.close();
    muxer.finalize();
    finishRecording([target.buffer], 'video/mp4');
  }

  // 실시간 녹화(빠른 인코딩이 안 되는 브라우저)용: 화면 주사율에 맞춰 한 장씩 그린다
  function recFrame(now) {
    const st = recState;
    if (!st) return;
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    if (recStep(dt)) { st.recorder.stop(); return; }
    raf = requestAnimationFrame(recFrame);
  }

  // 영상 한 장을 그린다. 끝까지 갔으면 true
  function recStep(dt) {
    const st = recState;
    st.t += dt;
    elapsed = Math.min(total, st.t);
    const over = st.t - total;

    let m = 11;
    while (m > 0 && elapsed < starts[m]) m--;
    const local = elapsed - starts[m];
    const f = Math.max(0, Math.min(0.9999, local / durs[m]));
    const w = seasonWeights(m + f);

    // 배경
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, rgb(mix('skyA', w)));
    bg.addColorStop(1, rgb(mix('skyB', w)));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // 사진: 옆으로 밀려 들어오고 나간다
    const sl = st.slide, list = photos[m];
    const idx = list.length ? Math.min(list.length - 1, Math.floor(f * list.length)) : 0;
    const key = list.length ? list[idx].id : `empty-${m}`, order = m * 10 + idx;
    if (key !== sl.key) {
      sl.prev = sl.cur;
      sl.cur = list.length ? st.media.get(key) : null;
      sl.fwd = order >= sl.order; sl.order = order; sl.key = key; sl.t0 = st.t;
    }
    const age = st.t - sl.t0, p = easeIO(clamp01(age));
    const dir = sl.fwd ? 1 : -1;
    recBlur(sl.prev, 1 - p);
    recBlur(sl.cur, p);
    recPhoto(sl.prev, -dir * p * W * 1.1, 1.045);
    recPhoto(sl.cur, dir * (1 - p) * W * 1.1, 1 + 0.045 * (1 - Math.pow(1 - clamp01(age / 9), 2)));

    // 반투명한 큰 월 숫자: 달이 바뀐 직후에만 사진 위에 잠깐 뜬다
    const ghostA = 0.2 * clamp01(local / 0.3) * clamp01((2.4 - local) / 0.7);
    if (ghostA > 0) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `${Math.min(W * 0.34, H * 0.52)}px "Bagel Fat One", ${TEXT_FONT}`;
      ctx.fillStyle = rgb(mix('accent', w), ghostA);
      ctx.fillText(m + 1, W / 2, H * 0.44);
    }

    // 해 · 계절 입자 · 나무 · 땅 · 기린
    draw(w, SEASON_OF[m], dt, false);

    // 그 달의 글
    const note = notes[m].trim();
    if (notesOn && note && over < 0) {
      if (st.capM !== m) { st.capM = m; st.caps = layoutRecCaps(note); }
      const start = 0.4, end = Math.min(durs[m] - 0.8, 0.4 + NOTE_SHOW);
      for (const c of st.caps) {
        const aIn = clamp01((local - start - c.delay) / 0.9);
        const a = aIn * clamp01((end + 0.9 - local) / 0.9);
        if (a <= 0) continue;
        ctx.save();
        ctx.translate(c.x, c.y + (1 - aIn) * 14);
        ctx.rotate(c.rot);
        ctx.globalAlpha = a * 0.72; // 글은 살짝 비치게
        ctx.font = `${c.size}px "Bagel Fat One", ${TEXT_FONT}`;
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 2;
        ctx.fillStyle = '#fff';
        c.lines.forEach((t, i) => ctx.fillText(t, 0, i * c.size * 1.4));
        ctx.restore();
      }
    }

    // 마지막 인사
    if (over >= 0) {
      const a = clamp01(over / 0.9);
      ctx.fillStyle = `rgba(242,102,139,${0.94 * a})`;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = a * 0.16;
      ctx.fillStyle = '#fff';
      ctx.font = `${W * 0.21}px "Bagel Fat One", ${TEXT_FONT}`;
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('YEARBOOK', W / 2, H + W * 0.02);
      ctx.globalAlpha = a;
      ctx.textBaseline = 'middle';
      ctx.font = `28px "Bagel Fat One", ${TEXT_FONT}`;
      ctx.fillText(year, W / 2, H / 2 - 44);
      ctx.font = `700 ${Math.min(44, W * 0.07)}px ${TEXT_FONT}`;
      ctx.fillText('한 해 동안 수고했어요', W / 2, H / 2 + 8);
      ctx.globalAlpha = 1;
    }

    const pct = Math.min(100, Math.round(st.t / (total + END_HOLD) * 100));
    $('#rec-pct').textContent = pct + '%';
    $('#rec-bar').style.width = pct + '%';

    return st.t >= total + END_HOLD;
  }

  function recBlur(md, alpha) {
    if (!md || alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = alpha * 0.22; // 사진 색은 살짝만 비치고 계절 하늘색이 유지된다
    ctx.drawImage(md.tiny, -W * 0.05, -H * 0.05, W * 1.1, H * 1.1);
    ctx.restore();
  }

  function recPhoto(md, dx, scale) {
    if (!md || Math.abs(dx) >= W * 1.09) return;
    const pad = W * (W < H ? 0.14 : 0.22), top = 60, bottom = 110 + 130 * sceneK; // 화면 재생과 같은 여백: 사진은 작게, 기린 위쪽에 둔다
    const bw = W - pad * 2, bh = H - top - bottom;
    const k = Math.min(bw / md.img.width, bh / md.img.height) * scale;
    const dw = md.img.width * k, dh = md.img.height * k;
    ctx.save();
    ctx.shadowColor = 'rgba(255,255,255,.95)'; ctx.shadowBlur = 34; ctx.shadowOffsetY = 6;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(md.img, pad + (bw - dw) / 2 + dx, top + (bh - dh) / 2, dw, dh);
    ctx.restore();
  }

  // 글을 줄 단위로 나눠 랜덤한 자리에 배치 (화면 재생과 같은 규칙)
  function layoutRecCaps(note) {
    const placed = [], top = 40, bottom = 70 + 130 * sceneK, maxW = Math.min(520, W - 40);
    return note.split('\n').map(t => t.trim()).filter(Boolean).slice(0, MAX_NOTES).map((text, i) => {
      const size = Math.round((W < 900 ? 24 : 29) * (0.9 + Math.random() * 0.4));
      ctx.font = `${size}px "Bagel Fat One", ${TEXT_FONT}`;
      const lines = [];
      let cur = '';
      for (const ch of text) {
        if (cur && ctx.measureText(cur + ch).width > maxW) { lines.push(cur); cur = ch.trim(); } else cur += ch;
      }
      if (cur) lines.push(cur);
      const w = Math.max(...lines.map(l => ctx.measureText(l).width)), h = lines.length * size * 1.4;
      let x, y, tries = 0;
      do {
        x = 20 + Math.random() * Math.max(0, W - w - 40);
        y = top + Math.random() * Math.max(0, H - top - bottom - h);
      } while (++tries < 14 && placed.some(r => x < r.x + r.w + 16 && x + w + 16 > r.x && y < r.y + r.h + 12 && y + h + 12 > r.y));
      placed.push({ x, y, w, h });
      return { lines, size, x, y, rot: (Math.random() * 6 - 3) * Math.PI / 180, delay: i * 0.45 };
    });
  }

  function finishRecording(chunks, mime) {
    const st = recState;
    if (!st) return;
    ({ ctx, W, H, charX } = st.saved);
    recState = null;
    recEl.hidden = true;
    if (!st.cancelled && chunks.length) {
      const ext = mime.includes('mp4') ? 'mp4' : 'webm';
      const url = URL.createObjectURL(new Blob(chunks, { type: mime.split(';')[0] }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `YearBook-${year}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      toast(`영상을 저장했어요 (${ext.toUpperCase()})`);
    }
    restartPlayer();
  }

  // 녹화가 끝나면 화면 재생을 처음부터 다시 시작한다
  function restartPlayer() {
    resize();
    particles = []; curMonth = -1; slideKey = null; slideOrder = -1; capKey = null;
    slides.forEach(s => { s.el.classList.add('jump'); s.el.dataset.pos = 'right'; void s.el.offsetWidth; s.el.classList.remove('jump'); });
    seek(0);
    last = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
  }

  $('#save-video').addEventListener('click', startRecording);
  $('#rec-cancel').addEventListener('click', () => {
    if (!recState || recState.pending) return;
    recState.cancelled = true; // 빠른 인코딩은 다음 장에서 스스로 멈춘다
    if (recState.recorder) { cancelAnimationFrame(raf); recState.recorder.stop(); }
  });
  // 탭을 가리면 화면 그리기가 멈춰 영상이 끊기므로 알려 준다
  document.addEventListener('visibilitychange', () => {
    if (recState && recState.recorder && document.hidden) toast('이 화면을 열어 두어야 영상이 끊기지 않아요');
  });

  /* ───────── 첫 화면: 워드마크 맞춤 · 걷는 기린 ───────── */
  const wordmark = $('.wordmark');
  function fitWordmark() {
    wordmark.style.fontSize = '100px';
    const w = wordmark.firstElementChild.offsetWidth;
    if (w) wordmark.style.fontSize = `${(100 * wordmark.clientWidth / w).toFixed(1)}px`;
  }
  fitWordmark();
  if (document.fonts) document.fonts.ready.then(fitWordmark);

  const heroCv = $('#hero-giraffe');
  const hx = heroCv.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let heroRaf = 0;
  function heroFrame(t) {
    if ($('#editor').hidden) return;
    const d = Math.min(2, devicePixelRatio || 1);
    const cw = heroCv.clientWidth, ch = heroCv.clientHeight;
    if (cw) {
      if (heroCv.width !== Math.round(cw * d)) { heroCv.width = Math.round(cw * d); heroCv.height = Math.round(ch * d); }
      hx.setTransform(d, 0, 0, d, 0, 0);
      hx.clearRect(0, 0, cw, ch);

      // 뒤에서 천천히 도는 꽃
      hx.save();
      hx.translate(cw / 2, ch * 0.5);
      hx.rotate(calm ? 0 : t / 12000);
      hx.scale(0.74, 0.74);
      hx.fillStyle = '#ffe4eb';
      for (let i = 0; i < 8; i++) {
        hx.rotate(Math.PI / 4);
        hx.beginPath(); hx.ellipse(0, -ch * 0.3, ch * 0.105, ch * 0.2, 0, 0, 6.29); hx.fill();
      }
      hx.fillStyle = '#fff';
      hx.beginPath(); hx.arc(0, 0, ch * 0.1, 0, 6.29); hx.fill();
      hx.restore();

      // 제자리에서 걷는 기린 (지금 계절 옷차림)
      const k = ch * 0.96 / GH;
      const gx0 = cw / 2 - (GOX + 6) * k, gy0 = ch * 0.04;
      hx.fillStyle = 'rgba(160,90,110,.16)';
      hx.beginPath(); hx.ellipse(gx0 + GOX * k, gy0 + GOY * k + 2, 24 * k, 5 * k, 0, 0, 6.29); hx.fill();
      sizeGiraffe(k * d);
      paintGiraffe(t / 150, SEASON_OF[new Date().getMonth()], !calm);
      hx.drawImage(gcv, gx0, gy0, GW * k, GH * k);
    }
    if (!calm) heroRaf = requestAnimationFrame(heroFrame);
  }
  function startHero() {
    cancelAnimationFrame(heroRaf);
    heroRaf = requestAnimationFrame(heroFrame);
  }
  startHero();
  addEventListener('resize', () => { fitWordmark(); layoutCarousels(); if (calm) startHero(); });

  /* ───────── 조작 ───────── */
  $('#play-hero').addEventListener('click', openPlayer);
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
  addEventListener('resize', () => { if (!player.hidden && !recState) resize(); });
  addEventListener('keydown', e => {
    if (player.hidden || recState) return;
    if (e.key === ' ') { e.preventDefault(); ended ? seek(0) : setPlaying(!playing); }
    else if (e.key === 'ArrowRight') seek(curMonth + 1);
    else if (e.key === 'ArrowLeft') seek(curMonth - 1);
    else if (e.key === 'Escape') closePlayer();
  });

  /* ───────── 시작 ───────── */
  renderGrid();
  renderIssues();
  loadSaved().then(renderGrid);
})();
