// TIMSUN TOP: 注目のタイヤ・シリーズ一覧・注目製品・使い方から選ぶ・取扱店数・ニュース・読みもの
import { fetchCatalog, fetchFitmentIndex } from './cj-api.js';
import { SERIES, PATTERNS, NEWS, NEWS_CAT, ARTICLES, USECASES, MOVIES, FEATURED, NEW_PATTERNS, baseOf, sizeOf, parseSize, isSHG } from './data.js';
import { esc, yen, reveal, IMG, eventCard, extAttr, siteData, productURL } from './site.js';
import { mountFitSelect } from './fitselect.js';
import { newsList, CATS } from './news-live.js';
import { angleImg } from './thumbs.js';

// ── 注目のタイヤ(Featured Tyres): 型番ごとのカードを横に流す。写真は製品一覧と同じ斜め向き(thumbs.js)。売れ筋データがないため「人気」バッジは付けない ──
const fmtDate = (d) => { const [y, m, day] = d.split('-').map(Number); return `${y}年${m}月${day}日`; };
// 価格はメーカー希望小売価格(商品マスター)。0(オープン価格)と空欄は「〜円から」に含めない
function patternsOf(items, master = new Map()) {
  const map = new Map();
  for (const h of items) {
    const b = baseOf(h.name); if (!b || !PATTERNS[b] || /^【セット品】/.test(h.name)) continue;
    if (!map.has(b)) map.set(b, []);
    map.get(b).push(h);
  }
  return new Map([...map].map(([id, hs]) => {
    const prices = hs.map((h) => master.get(String(h.id))?.msrp).filter(Boolean);
    return [id, { id, ...PATTERNS[id], from: prices.length ? Math.min(...prices) : null, sizes: new Set(hs.map(sizeOf)).size,
      shg: hs.some((h) => isSHG(h.name)), img: hs.find((h) => h.img?.l)?.img.l }];
  }));
}
function renderItems(pats) {
  document.getElementById('itemsRail').innerHTML = FEATURED.map((id) => pats.get(id)).filter(Boolean).map((p) => {
    const s = SERIES.find((x) => x.id === p.s);
    const badges = [NEW_PATTERNS.includes(p.id) ? '<span class="tag badge-new">NEW</span>' : '',
      p.shg ? '<span class="tag shg">STREET HIGH GRIP</span>' : ''].join('');
    return `<a class="icard" href="${productURL(p.id)}">
      <span class="ph"><img src="${esc(angleImg(p.id, IMG + p.img))}" alt="TIMSUN ${p.id}" width="320" height="320" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${esc(IMG + p.img)}'"><span class="badges">${badges}</span></span>
      <span class="meta"><b class="nm">${p.id}</b><span class="srs">${esc(s?.ja || '')}・${p.sizes}サイズ</span>${p.from ? `<span class="pr"><small>希望小売価格</small> ${yen(p.from)}〜<small>(税込・1本)</small></span>` : ''}</span>
    </a>`;
  }).join('');
}
document.querySelectorAll('.rail-btn').forEach((b) => b.addEventListener('click', () => {
  const r = document.getElementById(b.dataset.rail || 'itemsRail'); r.scrollBy({ left: Number(b.dataset.dir) * r.clientWidth * 0.75, behavior: 'smooth' });
}));

// ── STREET HIGH GRIP のラインアップ(上位グレードの全パターン) ──
function renderShg(pats) {
  const list = [...pats.values()].filter((p) => p.shg)
    .sort((a, b) => Number(NEW_PATTERNS.includes(b.id)) - Number(NEW_PATTERNS.includes(a.id)) || SERIES.findIndex((s) => s.id === a.s) - SERIES.findIndex((s) => s.id === b.s));
  const sizes = list.reduce((n, p) => n + p.sizes, 0);
  document.getElementById('shgCount').textContent = `${list.length}パターン・${sizes}サイズ`;
  document.getElementById('shgRail').innerHTML = list.map((p) => {
    const s = SERIES.find((x) => x.id === p.s);
    return `<a class="icard" href="${productURL(p.id)}">
      <span class="ph"><img src="${esc(angleImg(p.id, IMG + p.img))}" alt="TIMSUN ${p.id}" width="320" height="320" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${esc(IMG + p.img)}'"><span class="badges">${NEW_PATTERNS.includes(p.id) ? '<span class="tag badge-new">NEW</span>' : ''}</span></span>
      <span class="meta"><b class="nm">${p.id}</b><span class="srs">${esc(s?.ja || '')}・${p.sizes}サイズ</span>${p.from ? `<span class="pr"><small>希望小売価格</small> ${yen(p.from)}〜<small>(税込・1本)</small></span>` : ''}</span>
    </a>`;
  }).join('');
}

// ── 使い方から選ぶ(By Riding Style) ──
// 使い方: シリーズ(写真のパネル)と見分けがつくよう、写真を使わずアイコンと言葉で見せる
const UC_ICON = {
  commute: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  work: '<path d="M3.5 8 12 4l8.5 4v8L12 20l-8.5-4z"/><path d="m3.5 8 8.5 4 8.5-4M12 12v8"/>',
  touring: '<path d="M9.5 3 5 21M14.5 3 19 21M12 5v2.5M12 10.5v3M12 16.5v3"/>',
  offroad: '<path d="m2.5 19 6-10 4 6 2.5-3.5 6.5 7.5z"/><path d="m7 11.5 1.5-2.5 1.6 2.4"/>',
};
function renderUsecases() {
  document.getElementById('usecases').innerHTML = USECASES.map((u, i) => {
    const sr = SERIES.find((x) => x.id === u.series);
    return `
    <a class="ucard" href="/products#${u.series}">
      <span class="uc-no">${String(i + 1).padStart(2, '0')}</span>
      <svg class="uc-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${UC_ICON[u.id] || ''}</svg>
      <b>${esc(u.title)}</b>
      <small>${esc(u.text)}</small>
      <span class="uc-go">おすすめ:${esc(sr ? sr.ja : '')}</span>
    </a>`;
  }).join('');
}

// ── タイヤの読みもの(Magazine) ──
function renderMagazine() {
  document.getElementById('magGrid').innerHTML = ARTICLES.slice(0, 6).map((a) => `
    <a class="mcard" href="/magazine?a=${a.slug}"><span class="tag${a.tag === '製品' ? ' shg' : ' muted'}">${esc(a.tag)}</span><b>${esc(a.title)}</b><small>${esc(a.lead)}</small></a>`).join('');
}

// シリーズ: 大きな縦長のパネルを横に並べる(横スクロール)
function renderSeries(counts) {
  document.getElementById('seriesGrid').innerHTML = SERIES.map((s, i) => `
    <a class="stile" href="/products#${s.id}">
      <img src="${s.img}" alt="" width="346" height="500" loading="lazy">
      <span class="stile-body">
        <span class="stile-no en">${String(i + 1).padStart(2, '0')}</span>
        <b class="stile-en en">${esc(s.en)}</b>
        <span class="stile-ja">${esc(s.ja)}</span>
        <span class="stile-cnt">${counts ? `${counts[s.id] || 0}パターン` : ''}</span>
      </span>
    </a>`).join('');
}

async function renderCatalogParts() {
  renderSeries(null);
  try {
    const items = await fetchCatalog();
    // シリーズごとのパターン数
    const pats = {};
    for (const h of items) {
      const b = baseOf(h.name); const p = b && PATTERNS[b];
      if (p) (pats[p.s] ??= new Set()).add(b);
    }
    renderSeries(Object.fromEntries(Object.entries(pats).map(([k, v]) => [k, v.size])));
    fillSizeSelects(items);
    const master = siteData();   // 希望小売価格(ページに埋め込んだもの)
    const mmap = new Map((master?.items || []).map((m) => [String(m.id), m]));
    const pmap = patternsOf(items, mmap);
    renderItems(pmap);
    renderShg(pmap);
    if (master?.asOf) { const n = document.getElementById('itemsAsof'); n.hidden = false; n.textContent = `価格はメーカー希望小売価格(${fmtDate(master.asOf)}時点)です。`; }
    // 注目製品(TS720)のサイズ数と価格帯
    const ts = items.filter((h) => baseOf(h.name) === 'TS720' && !/^【セット品】/.test(h.name));
    const prices = ts.map((h) => mmap.get(String(h.id))?.msrp).filter(Boolean);
    const spec = document.getElementById('tsSpec');
    if (ts.length) spec.querySelector('[data-k="sizes"]').textContent = `${ts.length}サイズ`;
    if (prices.length) spec.querySelector('[data-k="price"]').innerHTML = `希望小売価格 ${yen(Math.min(...prices))}〜<small>(税込・1本)</small>`;   // (税込・1本)は途中で折り返さない
  } catch (e) { console.error(e); }
}

// 取扱店数(実データから。バナーとカードの数字を更新)
async function renderShops() {
  try {
    const shops = await fetch(new URL('../data/shops.json', import.meta.url)).then((r) => r.json());
    const n = String(Math.floor(shops.length / 10) * 10);
    const bs = document.getElementById('bnShops'); if (bs) bs.textContent = n;
    document.querySelectorAll('.js-shops').forEach((e) => { e.textContent = n; });
  } catch (e) { /* 既定の表示のまま */ }
}

// ヒーロー下部の帯: 最新ニュース1件
function renderHeroNews(list = NEWS) {
  const n = list[0]; const a = document.getElementById('heroNews'); if (!n || !a) return;
  a.href = n.u;
  if (extAttr(n.u)) { a.target = '_blank'; a.rel = 'noopener'; } else { a.removeAttribute('target'); a.removeAttribute('rel'); }
  a.querySelector('time').textContent = n.d;
  a.querySelector('.hb-title').textContent = n.t;
}

// イベント(サムネイル・新しい順に4件)とニュース(イベント以外・新しい順に4件)を分けて表示
function renderNews(list = NEWS) {
  document.getElementById('eventGrid').innerHTML = list.filter((n) => n.c === 'event').slice(0, 6).map(eventCard).join('');
  document.getElementById('newsList').innerHTML = list.filter((n) => n.c !== 'event').slice(0, 4).map((n) => `
    <li><a href="${esc(n.u)}"${extAttr(n.u)}>
      <time>${esc(n.d)}</time><span class="tag${n.c === 'product' ? ' shg' : ' muted'}">${CATS[n.c]}</span><span class="t">${esc(n.t)}</span>
    </a></li>`).join('');
}

const video = document.querySelector('.hero-video');
// ヒーロー動画: 自動再生(ボタンは出さない)。画面から外れている間だけ止めて、戻ったら再開する。
// OSで「視差効果を減らす」を選んでいる人には動かさず、静止画(poster)を見せる
if (video) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still) video.pause();
  else if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => { if (!e.isIntersecting) video.pause(); else video.play().catch(() => {}); }, { threshold: 0.2 }).observe(video);
  }
}

// フルサイズバナー: 6秒ごとに自動で切り替え。前後・ドット・一時停止・スワイプ。
// 動きを減らす設定では自動再生しない。マウスを乗せている間・フォーカス中は止める。
(function banners() {
  const track = document.getElementById('bnTrack'); if (!track) return;
  const slides = [...track.children]; const dots = document.getElementById('bnDots');
  const pauseBtn = document.querySelector('.bn-pause');
  let i = 0, timer = null, stopped = matchMedia('(prefers-reduced-motion: reduce)').matches, hover = false;
  dots.innerHTML = slides.map((_, k) => `<button type="button" aria-label="${k + 1}枚目を表示"></button>`).join('');
  const go = (n) => {
    i = (n + slides.length) % slides.length;
    track.style.transform = `translateX(${-100 * i}%)`;
    slides.forEach((s, k) => { const on = k === i; s.classList.toggle('is-active', on); s.setAttribute('aria-hidden', String(!on)); s.tabIndex = on ? 0 : -1; });
    [...dots.children].forEach((d, k) => d.setAttribute('aria-current', String(k === i)));
  };
  const play = () => { clearInterval(timer); if (!stopped && !hover) timer = setInterval(() => go(i + 1), 6000); };
  const syncPause = () => { pauseBtn.setAttribute('aria-pressed', String(stopped)); pauseBtn.setAttribute('aria-label', stopped ? '自動再生を開始' : '自動再生を停止'); };
  document.querySelector('.bn-prev').addEventListener('click', () => { go(i - 1); play(); });
  document.querySelector('.bn-next').addEventListener('click', () => { go(i + 1); play(); });
  dots.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { go([...dots.children].indexOf(b)); play(); } });
  pauseBtn.addEventListener('click', () => { stopped = !stopped; syncPause(); play(); });
  const root = track.closest('.banners');
  root.addEventListener('mouseenter', () => { hover = true; play(); });
  root.addEventListener('mouseleave', () => { hover = false; play(); });
  root.addEventListener('focusin', () => { hover = true; play(); });
  root.addEventListener('focusout', () => { hover = false; play(); });
  let x0 = null;
  track.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  track.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) { go(i + (dx < 0 ? 1 : -1)); play(); } x0 = null; });
  go(0); syncPause(); play();
})();

// 検索パネルのタブ
const tabs = [...document.querySelectorAll('.finder-tabs [role=tab]')];
tabs.forEach((t) => t.addEventListener('click', () => {
  tabs.forEach((x) => { const on = x === t; x.setAttribute('aria-selected', String(on)); document.getElementById(x.getAttribute('aria-controls')).hidden = !on; });
}));

// サイズ検索の選択肢(TIMSUNの取扱サイズから作る)
function fillSizeSelects(items) {
  const sizes = items.map(sizeOf).filter(Boolean).map(parseSize).filter(Boolean);
  const uniq = (k) => [...new Set(sizes.map((x) => x[k]).filter(Boolean))].sort((a, b) => parseFloat(a) - parseFloat(b));
  const fill = (id, list) => document.getElementById(id).insertAdjacentHTML('beforeend', list.map((v) => `<option value="${v}">${v}</option>`).join(''));
  fill('sw', uniq('w')); fill('sa', uniq('a')); fill('sr', uniq('r'));
}

renderCatalogParts();
renderUsecases();
renderMagazine();
renderShops();
renderNews();
renderMovies();
renderHeroNews();
// CMS(WordPress)の新しい記事を取って、イベント・ニュース・ヒーロー下の帯を最新にする
newsList().then((list) => { renderNews(list); renderHeroNews(list); });
mountFitSelect(document.querySelector('[data-fitselect]'));

// 適合データのある車種数(バナーの数字を実データで更新。100単位で切り捨て)
(async () => {
  try {
    const set = new Set();
    for (const h of await fetchFitmentIndex()) {
      for (const [m, gs] of Object.entries(h.moto?.body?.facet || {})) for (const [g, list] of Object.entries(gs || {})) (list || []).forEach((v) => set.add(`${m}:${g}:${v.split('||')[1]}`));
    }
    const f = Math.floor(set.size / 100) * 100;
    if (f) document.querySelectorAll('.js-fit').forEach((e) => { e.textContent = f.toLocaleString('ja-JP'); });
  } catch (e) { /* 既定の表示のまま */ }
})();

// ── ムービー: 各段の高さをそろえ、横幅いっぱいに敷き詰める(横長は大きく、縦長は同じ高さで細く)。
// 画面に入っている間だけ無音で再生する ──
function renderMovies() {
  const grid = document.getElementById('movieGrid');
  const ar = (m) => (m.v ? 9 / 16 : 16 / 9);
  const card = (m) => {
    const ext = /^https?:/.test(m.u);
    return `
    <a class="mv${m.v ? ' tall' : ''}" href="${esc(m.u)}"${ext ? ' target="_blank" rel="noopener"' : ''} style="flex:${ar(m).toFixed(4)} 1 0">
      <span class="mv-media" style="aspect-ratio:${m.v ? '9/16' : '16/9'}">
        <video src="/assets/video/movies/${m.id}.mp4" poster="/assets/video/movies/${m.id}.webp" muted loop playsinline preload="none" aria-hidden="true"></video>
        <span class="mv-tag">${esc(m.tag)}</span>
        <span class="mv-play" aria-hidden="true"></span>
      </span>
      <span class="mv-cap"><b>${esc(m.t)}</b><span class="mv-go">${ext ? 'Instagramで見る' : '音声つきで見る'}</span></span>
    </a>`;
  };
  let lastW = 0;
  const layout = () => {
    const w = grid.clientWidth;
    if (!w || Math.abs(w - lastW) < 2) return; lastW = w;
    const target = w > 900 ? 300 : w > 600 ? 240 : 250; // 1段の目安の高さ(px)
    const rows = []; let row = [], sum = 0;
    if (w <= 600) {
      // スマホ: 横長は1本ずつ全幅、縦長は2本並べて1段に(細くなりすぎないように)
      const tall = MOVIES.filter((m) => m.v);
      MOVIES.forEach((m) => { if (!m.v) rows.push([m]); else if (m === tall[0]) rows.push(tall); });
    } else {
      MOVIES.forEach((m) => {
        row.push(m); sum += ar(m);
        if (sum * target >= w * 0.92) { rows.push(row); row = []; sum = 0; }
      });
      if (row.length) rows.push(row);
    }
    grid.innerHTML = rows.map((r) => {
      const s = r.reduce((a, m) => a + ar(m), 0);
      const full = w / s <= target * (r.every((m) => m.v) ? 1 : 1.3); // 本数が少ない段・縦長だけの段は引き伸ばさない
      return `<div class="mv-row"${full ? '' : ` style="max-width:${Math.round(s * target)}px"`}>${r.map(card).join('')}</div>`;
    }).join('');
    watch();
  };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const io = !still && 'IntersectionObserver' in window && new IntersectionObserver((es) => es.forEach((e) => {
    const v = e.target.querySelector('video');
    if (e.isIntersecting) v.play().catch(() => {}); else v.pause();
  }), { threshold: 0.5 });
  const watch = () => io && grid.querySelectorAll('.mv').forEach((el) => io.observe(el));
  layout(); addEventListener('resize', layout);
}
