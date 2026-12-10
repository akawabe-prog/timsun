// TIMSUN 適合タイヤ検索
// 車種から: 車両メーカー → 排気量(海外はブランド) → 車種 → 型式 → 適合するTIMSUNタイヤ
//   車種一覧は「TIMSUNタイヤが持つ適合データ」から組み立てるため、TIMSUNが合う車種しか出ない。
// サイズから: TIMSUNの取扱サイズだけを選択肢にし、該当する商品を表示する。
import { fetchFitmentIndex, fetchItems, fetchCatalog } from './cj-api.js';
import { sizeOf, parseSize, isSHG, baseOf } from './data.js';

import { MAKERS, GROUP_LABEL, GROUP_ORDER, norm, fold, buildTree } from './fittree.js';
import { IMG, esc, yen, siteData, productURL } from './site.js';
import { mountFitSelect } from './fitselect.js';

const $ = (s, r = document) => r.querySelector(s);

// ── 状態とURL(共有・戻るボタン対応) ──
const state = { m: null, g: null, b: null, f: null };
function readURL() {
  const p = new URLSearchParams(location.search);
  Object.assign(state, { m: p.get('m'), g: p.get('c'), b: p.get('b'), f: p.get('f') });
}
const isSizeTab = () => new URLSearchParams(location.search).get('tab') === 'size';
function writeURL(replace = false) {
  const p = new URLSearchParams();
  if (state.m) p.set('m', state.m);
  if (state.g) p.set('c', state.g);
  if (state.b) p.set('b', state.b);
  if (state.f) p.set('f', state.f);
  const q = new URLSearchParams(location.search).get('q');
  if (q && !state.m) p.set('q', q);
  const url = `${location.pathname}${p.toString() ? `?${p}` : ''}`;
  history[replace ? 'replaceState' : 'pushState'](null, '', url);
}

let TREE = {};
const makerOf = (id) => MAKERS.find((m) => m.id === id);
const bodiesIn = (m, g) => Object.values(TREE[m]?.[g] || {}).sort((a, b) => a.ja.localeCompare(b.ja, 'ja'));
const countBodies = (m) => Object.values(TREE[m] || {}).reduce((n, g) => n + Object.keys(g).length, 0);

// ── 描画 ──
function renderMakers() {
  $('#makers').innerHTML = MAKERS.filter((mk) => TREE[mk.id]).map((mk) => `
    <button class="mk${state.m === mk.id ? ' on' : ''}" data-m="${mk.id}" aria-pressed="${state.m === mk.id}">
      ${mk.logo ? `<img src="https://cdn.customjapan.net/logo/maker/${mk.logo}.webp" alt="" width="120" height="40" loading="lazy">` : '<span class="mk-en">OVERSEAS</span>'}
      <b>${mk.name}</b><small>${countBodies(mk.id)}車種</small>
    </button>`).join('');
}

function renderGroups() {
  const box = $('#groups');
  if (!state.m) { box.hidden = true; return; }
  const gs = GROUP_ORDER.filter((g) => TREE[state.m]?.[g]);
  box.hidden = false;
  box.innerHTML = `<p class="step-t"><span>2</span>${state.m === '20' ? 'ブランドを選択' : '排気量を選択'}</p>
    <div class="chips">${gs.map((g) => `<button class="chip${state.g === g ? ' on' : ''}" data-g="${g}" aria-pressed="${state.g === g}">${GROUP_LABEL[g] || g}<small>${Object.keys(TREE[state.m][g]).length}</small></button>`).join('')}</div>`;
}

function renderBodies() {
  const box = $('#bodies');
  if (!state.m || !state.g) { box.hidden = true; return; }
  const list = bodiesIn(state.m, state.g);
  box.hidden = false;
  // 車種を選んだあとは一覧を閉じ、選んだ車種だけを見せる(「車種を選び直す」で一覧に戻る)
  const picked = state.b && list.find((b) => b.en === state.b);
  if (picked) {
    box.innerHTML = `<p class="step-t"><span>3</span>車種を選択<em>${makerOf(state.m).name} / ${GROUP_LABEL[state.g] || state.g}</em></p>
    <div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px">
      <span class="bd on" style="min-width:180px"><b>${esc(picked.ja)}</b><small>${esc(picked.en)}</small></span>
      <button type="button" class="chip ghost" data-reset="b">車種を選び直す</button>
    </div>`;
    return;
  }
  box.innerHTML = `<p class="step-t"><span>3</span>車種を選択<em>${makerOf(state.m).name} / ${GROUP_LABEL[state.g] || state.g}</em></p>
    <input class="narrow" type="search" placeholder="この中から車種名で絞り込み" aria-label="車種名で絞り込み">
    <div class="bodies">${list.map((b) => `<button class="bd${state.b === b.en ? ' on' : ''}" data-b="${esc(b.en)}" data-k="${esc(fold(b.ja + b.en))}" aria-pressed="${state.b === b.en}"><b>${esc(b.ja)}</b><small>${esc(b.en)}</small></button>`).join('')}</div>`;
  $('.narrow', box).addEventListener('input', (e) => {
    const q = fold(e.target.value);
    box.querySelectorAll('.bd').forEach((el) => { el.hidden = q && !el.dataset.k.includes(q); });
  });
}

function renderFrames() {
  const box = $('#frames');
  const node = state.b && TREE[state.m]?.[state.g]?.[state.b];
  if (!node) { box.hidden = true; return; }
  box.hidden = false;
  const frames = [...node.frames.keys()].sort();
  box.innerHTML = `<p class="step-t"><span>4</span>型式を選択<em>${esc(node.ja)}</em></p>
    <div class="chips">
      ${frames.map((f) => `<button class="chip${state.f === f ? ' on' : ''}" data-f="${esc(f)}" aria-pressed="${state.f === f}">${esc(f)}</button>`).join('')}
      <button class="chip ghost${state.f === '*' ? ' on' : ''}" data-f="*" aria-pressed="${state.f === '*'}">${frames.length ? '型式がわからない' : 'この車種の適合タイヤを見る'}</button>
    </div>
    ${frames.length ? '<p class="hint">型式は車検証の「型式」欄、またはフレーム番号の先頭で確認できます。</p>' : ''}`;
}

const posOf = (h) => {
  const v = (h.spec?.values || []).join(' ');
  if (/^【セット品】/.test(h.name) || v.includes('前後セット')) return ['set'];
  const p = [];
  if (v.includes('フロント')) p.push('front');
  if (v.includes('リア')) p.push('rear');
  return p.length ? p : ['other'];
};
const typeOf = (h) => { const v = (h.spec?.values || []).join(' '); return /TL/.test(v) ? 'チューブレス' : /WT/.test(v) ? 'チューブタイプ' : ''; };
// 商品マスター(サイズ表記=メインサイズ、メーカー希望小売価格。0はオープン価格)。オンラインストアの価格・在庫は出さない
let MASTER = null;
const loadMaster = async () => (MASTER ??= new Map((siteData()?.items || []).map((m) => [String(m.id), m])));
const msrpLabel = (m) => (m?.msrp === 0 ? 'オープン' : m?.msrp ? yen(m.msrp) : '');

function card(h, master) {
  const m = master.get(String(h.id));
  const price = msrpLabel(m);
  // 自社の商品詳細(選んだサイズを開く)へ
  const b = baseOf(h.name);
  const inner = `
    <span class="ph"><img src="${IMG}${esc(h.img?.l || h.img?.s || '')}" alt="" width="320" height="320" loading="lazy" decoding="async"></span>
    <span class="meta">
      <span class="tags">${isSHG(h.name) ? '<span class="tag shg">STREET HIGH GRIP</span>' : ''}</span>
      <b class="nm">${esc(h.name)}</b>
      <span class="sz">${esc(m?.mainSize || sizeOf(h))}${typeOf(h) ? ` / ${typeOf(h)}` : ''}</span>
      ${price ? `<span class="pr"><small class="pr-k">希望小売価格</small>${esc(price)}${price === 'オープン' ? '' : '<small>(税込・1本)</small>'}</span>` : ''}
      ${b ? '<span class="go">詳しく見る →</span>' : ''}
    </span>`;
  return b ? `<a class="tire" href="${productURL(b, h.id)}">${inner}</a>` : `<div class="tire">${inner}</div>`;
}

let reqSeq = 0;
async function renderResults() {
  const box = $('#results');
  const node = state.b && TREE[state.m]?.[state.g]?.[state.b];
  if (!node || !state.f) { box.hidden = true; box.innerHTML = ''; return; }
  const ids = [...(state.f === '*' ? node.all : (node.frames.get(state.f) || new Set()))];
  const title = `${node.ja}${state.f && state.f !== '*' ? `(${state.f})` : ''}`;
  box.hidden = false;
  box.innerHTML = `<p class="loading">${esc(title)}の適合タイヤを読み込んでいます…</p>`;
  const seq = ++reqSeq;
  let items;
  try { items = await fetchItems(ids); } catch (e) { console.error(e); if (seq === reqSeq) box.innerHTML = '<p class="err">商品情報を読み込めませんでした。時間をおいて再度お試しください。</p>'; return; }
  if (seq !== reqSeq) return; // 連続クリック時は最後の選択だけ描画
  showResults(`${esc(title)}に適合するTIMSUNタイヤ`, items,
    state.f === '*' ? '<p class="note">型式を選んでいないため、この車種のいずれかの型式に適合するタイヤをすべて表示しています。</p>' : '');
}

async function showResults(heading, items, pre = '') {
  const box = $('#results');
  const master = await loadMaster();
  // 掲載している商品(商品マスターから作った分)だけを出す。廃番・前後セット・Web非表示はマスター側で外してある
  items = items.filter((h) => !/^【セット品】/.test(h.name) && (!master.size || master.has(String(h.id))));
  const asofNote = '<p class="note">価格はメーカー希望小売価格(税込)です。販売価格・在庫・お取り付けは、お近くの取扱店にお問い合わせください。</p>';
  const sort = (a, b) => sizeOf(a).localeCompare(sizeOf(b), 'en', { numeric: true });
  const groups = [['front', 'フロント'], ['rear', 'リア'], ['other', 'その他']]
    .map(([k, label]) => [label, items.filter((h) => posOf(h).includes(k)).sort(sort)])
    .filter(([, list]) => list.length);
  box.hidden = false;
  box.innerHTML = items.length ? `
    <h2 class="res-h">${heading}<span>${items.length}点</span></h2>
    ${pre}
    ${groups.map(([label, list]) => `<section class="grp"><h3>${label}<small>${list.length}点</small></h3><div class="tires">${list.map((h) => card(h, master)).join('')}</div></section>`).join('')}
    <p class="note">年式・仕様により適合が異なる場合があります。ご購入前に、商品詳細の適合車種またはお近くの取扱店でご確認ください。</p>${asofNote}`
    : `<h2 class="res-h">${heading}</h2><p class="note">該当するTIMSUNタイヤが見つかりませんでした。条件を変えてお試しください。</p>`;
  box.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}

function renderAll() {
  renderMakers(); renderGroups(); renderBodies(); renderFrames(); renderResults();
}

// ── 型式・車種名のフリーワード検索(全メーカー横断) ──
let FLAT = [];
function buildFlat() {
  FLAT = [];
  for (const [m, groups] of Object.entries(TREE)) {
    for (const [g, bodies] of Object.entries(groups)) {
      for (const b of Object.values(bodies)) {
        FLAT.push({ m, g, b: b.en, ja: b.ja, en: b.en, frames: [...b.frames.keys()], key: fold(`${b.ja}${b.en}${[...b.frames.keys()].join('')}`) });
      }
    }
  }
}
function suggest(q) {
  const box = $('#suggest');
  const k = fold(q);
  if (k.length < 2) { box.hidden = true; return; }
  const hits = [];
  for (const r of FLAT) {
    const fr = r.frames.filter((f) => fold(f).includes(k));
    if (fr.length) fr.forEach((f) => hits.push({ ...r, f }));
    else if (r.key.includes(k)) hits.push({ ...r, f: r.frames.length ? null : '*' });
    if (hits.length >= 30) break;
  }
  box.hidden = false;
  box.innerHTML = hits.length
    ? hits.map((r) => `<button data-m="${r.m}" data-g="${r.g}" data-b="${esc(r.b)}" data-f="${esc(r.f || '')}">
        <b>${esc(r.ja)}${r.f && r.f !== '*' ? `<em>${esc(r.f)}</em>` : ''}</b><small>${makerOf(r.m)?.name || ''} / ${GROUP_LABEL[r.g] || r.g}</small></button>`).join('')
    : '<p class="none">該当する車種が見つかりませんでした。TIMSUNの適合がない車種の可能性があります。</p>';
}

// ── イベント ──
function bind() {
  document.addEventListener('click', (e) => {
    const t = e.target.closest('#pBody button'); if (!t) return;
    if (t.closest('#suggest')) {
      Object.assign(state, { m: t.dataset.m, g: t.dataset.g, b: t.dataset.b, f: t.dataset.f || null });
      $('#suggest').hidden = true; $('#q').value = '';
    } else if (t.dataset.m) Object.assign(state, { m: t.dataset.m, g: null, b: null, f: null });
    else if (t.dataset.g) Object.assign(state, { g: t.dataset.g, b: null, f: null });
    else if (t.dataset.reset === 'b') Object.assign(state, { b: null, f: null });   // 車種を選び直す
    else if (t.dataset.b) Object.assign(state, { b: t.dataset.b, f: null });
    else if (t.dataset.f) state.f = t.dataset.f;
    else return;
    writeURL(); renderAll();
    if (!state.f) document.getElementById(state.b ? 'frames' : state.g ? 'bodies' : 'groups')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  $('#q').addEventListener('input', (e) => suggest(e.target.value));
  addEventListener('popstate', () => { if (isSizeTab()) { selectTab('size'); runSizeFromURL(); } else { selectTab('body'); readURL(); renderAll(); } });
}

async function main() {
  bind();
  bindSize();
  if (isSizeTab()) { selectTab('size'); runSizeFromURL(); return; }
  readURL();
  try {
    TREE = buildTree(await fetchFitmentIndex());
  } catch (e) {
    console.error(e);
    $('#makers').innerHTML = '<p class="err">適合データを読み込めませんでした。時間をおいて再度お試しください。</p>';
    return;
  }
  buildFlat();
  $('#count').textContent = `${FLAT.length.toLocaleString('ja-JP')}車種`;
  // URLの状態が実在しない組み合わせなら捨てる
  if (state.m && !TREE[state.m]) Object.assign(state, { m: null, g: null, b: null, f: null });
  if (state.g && !TREE[state.m]?.[state.g]) Object.assign(state, { g: null, b: null, f: null });
  if (state.b && !TREE[state.m]?.[state.g]?.[state.b]) Object.assign(state, { b: null, f: null });
  writeURL(true);
  renderAll();
  // TOPの検索欄から来た場合(?q=)は候補を開いておく
  const q = new URLSearchParams(location.search).get('q');
  if (q) { $('#q').value = q; suggest(q); $('#q').focus(); }
}
// ── タブ ──
function selectTab(which) {
  const size = which === 'size';
  $('#tabBody').setAttribute('aria-selected', String(!size));
  $('#tabSize').setAttribute('aria-selected', String(size));
  $('#pBody').hidden = size; $('#pSize').hidden = !size;
  $('#results').hidden = true;
}

// ── サイズから探す ──
// サイズの表記は2種類。メトリック(120/70-12。幅はmm)と、インチ(2.50-17。幅はインチで、扁平率は書かない)。
// 幅に小数点があればインチ。選択肢と検索は、選んでいる表記の分だけにする
let CATALOG = null;
let SIZES = [];
let unit = 'mm';
const unitOf = (z) => (z.w.includes('.') ? 'in' : 'mm');
const HOWTO_IN = {
  svg: '<text x="0" y="40" class="sz-big">2.50</text><text x="88" y="40" class="sz-sep">-</text><text x="108" y="40" class="sz-big">17</text><text x="0" y="60" class="sz-lb">タイヤ幅(インチ)</text><text x="108" y="60" class="sz-lb">リム径(インチ)</text>',
  note: 'サイズはタイヤのサイドウォールに表示されています。インチ表示は「2.50-17」のように、タイヤ幅とリム径で表します(扁平率は書きません)。',
};
let HOWTO_MM = null;   // ページに書いてあるメトリックの図(切り替えのために覚えておく)
function fillSizes() {
  const list = SIZES.filter((z) => unitOf(z) === unit);
  const uniq = (k) => [...new Set(list.map((x) => x[k]).filter(Boolean))].sort((a, b) => parseFloat(a) - parseFloat(b));
  const fill = (id, vals) => {
    const el = $(id); const cur = el.value;
    el.innerHTML = `<option value="">すべて</option>${vals.map((v) => `<option value="${v}">${v}</option>`).join('')}`;
    el.value = vals.includes(cur) ? cur : '';
  };
  fill('#sw', uniq('w')); fill('#sa', uniq('a')); fill('#sr', uniq('r'));
}
function setUnit(u) {
  unit = u === 'in' ? 'in' : 'mm';
  const inch = unit === 'in';
  document.querySelectorAll('#sizeUnit button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.u === unit)));
  // 扁平率の欄と、その前の「/」はメトリックだけに出す
  const aspect = $('#sa').closest('label');
  aspect.hidden = inch; aspect.previousElementSibling.hidden = inch;
  $('#sw').closest('label').querySelector('span').textContent = inch ? 'タイヤ幅(インチ)' : 'タイヤ幅(mm)';
  fillSizes();
  // サイズの見方の図も、選んでいる表記に合わせる
  const svg = $('.size-howto svg'), note = $('.size-howto figcaption');
  if (svg && note) {
    HOWTO_MM = HOWTO_MM || { svg: svg.innerHTML, note: 'サイズはタイヤのサイドウォールに表示されています。「2.50-17」のようなインチ表示のタイヤは、上の「インチ(inch)」に切り替えてお探しください。' };
    const h = inch ? HOWTO_IN : HOWTO_MM;
    svg.innerHTML = h.svg; note.textContent = h.note;
  }
}
async function loadCatalog() {
  if (!CATALOG) {
    CATALOG = await fetchCatalog();
    SIZES = CATALOG.map(sizeOf).filter(Boolean).map(parseSize).filter(Boolean);
    fillSizes();
  }
  return CATALOG;
}
async function runSize(w, a, r) {
  const box = $('#results');
  if (unit === 'in') a = '';
  if (!w && !a && !r) { box.hidden = true; return; }
  box.hidden = false; box.innerHTML = '<p class="loading">該当するタイヤを探しています</p>';
  let items;
  try { items = await loadCatalog(); } catch (e) { console.error(e); box.innerHTML = '<p class="err">商品情報を読み込めませんでした。時間をおいて再度お試しください。</p>'; return; }
  const hit = items.filter((h) => { const z = parseSize(sizeOf(h)); return z && unitOf(z) === unit && (!w || z.w === w) && (!a || z.a === a) && (!r || z.r === r); });
  const label = `${w || '—'}${a ? `/${a}` : ''}-${r || '—'}`;
  showResults(`サイズ <span class="en">${esc(label)}</span> のTIMSUNタイヤ`, hit);
}
async function runSizeFromURL() {
  const p = new URLSearchParams(location.search);
  // u=in でインチ。u が無い古いURLは、幅に小数点があればインチとみなす
  setUnit(p.get('u') || ((p.get('w') || '').includes('.') ? 'in' : 'mm'));
  await loadCatalog().catch(() => {});
  ['w', 'a', 'r'].forEach((k) => { const v = p.get(k); $(`#s${k}`).value = v && [...$(`#s${k}`).options].some((o) => o.value === v) ? v : ''; });
  runSize($('#sw').value, $('#sa').value, $('#sr').value);
}
const sizeURL = (q = {}) => { const p = new URLSearchParams({ tab: 'size' }); if (unit === 'in') p.set('u', 'in'); Object.entries(q).forEach(([k, v]) => { if (v) p.set(k, v); }); return `${location.pathname}?${p}`; };
function bindSize() {
  // メトリック/インチの切り替え(ページ側にまだ無ければここで作る。次にページを作り直すときにページ側へ移す)
  if (!$('#sizeUnit')) {
    $('#sizeForm').insertAdjacentHTML('beforebegin', `<div class="unit-sw" id="sizeUnit" role="group" aria-label="サイズの表記">
      <button type="button" data-u="mm" aria-pressed="true"><b>メトリック(mm)</b><small>例 120/70-12</small></button>
      <button type="button" data-u="in" aria-pressed="false"><b>インチ(inch)</b><small>例 2.50-17</small></button>
    </div>`);
  }
  $('#sizeUnit').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-u]');
    if (!b || b.dataset.u === unit) return;
    setUnit(b.dataset.u);
    $('#results').hidden = true;
    history.replaceState(null, '', sizeURL());
  });
  setUnit('mm');
  $('#tabBody').addEventListener('click', () => { selectTab('body'); history.replaceState(null, '', location.pathname); if (!Object.keys(TREE).length) location.reload(); else renderAll(); });
  $('#tabSize').addEventListener('click', () => { selectTab('size'); history.replaceState(null, '', sizeURL()); loadCatalog().catch(() => {}); });
  $('#sizeForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const w = $('#sw').value, a = unit === 'in' ? '' : $('#sa').value, r = $('#sr').value;
    history.pushState(null, '', sizeURL({ w, a, r }));
    runSize(w, a, r);
  });
}

main();
mountFitSelect(document.querySelector('[data-fitselect]'));
