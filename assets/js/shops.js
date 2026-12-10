// TIMSUN 取扱店: 上の絞り込み(都道府県・店舗名や住所)で探す。都道府県を選ぶと市区町村でさらに絞れ、一覧は市区町村ごとにまとめて出す。
// ?pref=大阪&city=堺市 で直接開ける。絞り込みの帯はスクロールしても上に残る
import { esc } from './site.js';

const REGIONS = [
  ['北海道・東北', ['北海道', '青森', '岩手', '宮城', '秋田', '山形', '福島']],
  ['関東', ['東京', '神奈川', '埼玉', '千葉', '茨城', '栃木', '群馬', '山梨']],
  ['信越・北陸', ['新潟', '長野', '富山', '石川', '福井']],
  ['東海', ['愛知', '岐阜', '静岡', '三重']],
  ['近畿', ['大阪', '兵庫', '京都', '滋賀', '奈良', '和歌山']],
  ['中国', ['鳥取', '島根', '岡山', '広島', '山口']],
  ['四国', ['徳島', '香川', '愛媛', '高知']],
  ['九州・沖縄', ['福岡', '佐賀', '長崎', '熊本', '大分', '宮崎', '鹿児島', '沖縄']],
];
const PREFS = REGIONS.flatMap(([, ps]) => ps);
const $ = (s) => document.querySelector(s);
const fold = (s) => String(s).normalize('NFKC').toLowerCase().replace(/[\s\-‐ー－]/g, '');
let SHOPS = [];
const q0 = new URLSearchParams(location.search);
let pref = q0.get('pref') || '';
let city = q0.get('city') || '';

// 住所から市区町村を取り出す(政令市は市まで、東京23区は区まで、郡部は町村名)。一覧の見出しと絞り込みに使う
const GUN_CITY = ['郡山市', '大和郡山市', '郡上市', '蒲郡市', '小郡市'];   // 名前に「郡」が入る市
function cityOf(addr) {
  const r = String(addr || '').replace(/^\s*(北海道|東京都|大阪府|京都府|.{2,3}県)/, '').trim();
  const g = GUN_CITY.find((c) => r.startsWith(c)); if (g) return g;
  let m = r.match(/^[^市区]{1,5}市?郡(.{1,6}?[町村])/); if (m) return m[1];
  const head = [...r];
  const iM = head.slice(0, 8).findIndex((c, i) => i >= 1 && c === '市');
  const iK = head.slice(0, 6).findIndex((c, i) => i >= 1 && c === '区');
  if (iM > 0 && (iK < 0 || iM < iK)) {
    let e = iM + 1;
    if (head[e] === '市' && !/^市[場ケヶノ之]/.test(head.slice(e).join(''))) e += 1;   // 四日市市・野々市市など
    return head.slice(0, e).join('');
  }
  if (iK > 0) return head.slice(0, iK + 1).join('');
  m = r.match(/^.{1,6}?[町村]/);
  return m ? m[0] : 'その他';
}

function setURL() {
  const q = new URLSearchParams();
  if (pref) q.set('pref', pref);
  if (pref && city) q.set('city', city);
  history.replaceState(null, '', q.toString() ? `?${q}` : location.pathname);
}

// 都道府県の選択肢(上のプルダウンと、選ぶ前に見せる一覧)
function renderPrefs() {
  const by = SHOPS.reduce((m, s) => ((m[s.pref] = (m[s.pref] || 0) + 1), m), {});
  $('#prefSel').innerHTML = `<option value="">都道府県を選ぶ</option>${REGIONS.map(([name, ps]) => `
    <optgroup label="${name}">${ps.map((p) => `<option value="${p}"${by[p] ? '' : ' disabled'}${p === pref ? ' selected' : ''}>${p}(${by[p] || 0})</option>`).join('')}</optgroup>`).join('')}`;
  $('#regions').innerHTML = REGIONS.map(([name, ps]) => `
    <div class="region"><h3>${name}</h3><div>${ps.map((p) => `
      <button type="button" data-p="${p}" ${by[p] ? '' : 'disabled'}>${p}<small>${by[p] || 0}</small></button>`).join('')}
    </div></div>`).join('');
}

const row = (s) => {
  const tel = String(s.tel || '');
  return `
  <li class="sh-row">
    <b class="sh-name">${esc(s.name)}</b>
    <span class="sh-addr">〒${esc(s.zip)} ${esc(s.addr)}</span>
    ${tel ? `<a class="sh-tel en" href="tel:${esc(tel.replace(/[^\d]/g, ''))}">${esc(tel)}</a>` : '<span class="sh-tel"></span>'}
    <a class="sh-map" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.name} ${s.addr}`)}" target="_blank" rel="noopener">地図</a>
  </li>`;
};
const group = (title, list) => `
  <section class="sh-g">
    <h3 class="sh-g-h">${esc(title)}<small class="en">${list.length}</small></h3>
    <ul class="sh-list">${list.map(row).join('')}</ul>
  </section>`;

function render() {
  const k = fold($('#kw').value);
  const inPref = SHOPS.filter((s) => !pref || s.pref === pref);
  // 市区町村の絞り込み(都道府県を選んだときだけ。店の多い順)
  const cities = new Map();
  if (pref) inPref.forEach((s) => cities.set(s.city, (cities.get(s.city) || 0) + 1));
  if (city && !cities.has(city)) city = '';
  const box = $('#cities');
  box.hidden = !pref || cities.size < 2;
  if (!box.hidden) {
    const sorted = [...cities].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'));
    box.innerHTML = `<button type="button" data-c="" aria-pressed="${!city}">すべて<small class="en">${inPref.length}</small></button>${sorted.map(([c, n]) => `
      <button type="button" data-c="${esc(c)}" aria-pressed="${c === city}">${esc(c)}<small class="en">${n}</small></button>`).join('')}`;
  }
  const list = inPref.filter((s) => (!city || s.city === city) && (!k || fold(`${s.name}${s.addr}`).includes(k)));
  const active = !!(pref || k);
  $('#shPick').hidden = active;     // 都道府県の一覧は、選ぶ前だけ見せる
  $('#shReset').hidden = !active;
  $('#shopCount').innerHTML = active ? `<b class="en">${list.length}</b>店` : '';
  if (!active) { $('#shops').innerHTML = ''; return; }
  if (!list.length) { $('#shops').innerHTML = '<p class="note sh-none">該当する取扱店が見つかりませんでした。条件を変えてお試しください。</p>'; return; }
  // まとめ方: 都道府県を選んだときは市区町村ごと、全国から探したときは都道府県ごと
  const keyOf = pref ? (s) => s.city : (s) => s.pref;
  const groups = new Map();
  list.forEach((s) => { const g = keyOf(s); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(s); });
  const order = pref
    ? [...groups].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'ja'))
    : [...groups].sort((a, b) => PREFS.indexOf(a[0]) - PREFS.indexOf(b[0]));
  $('#shops').innerHTML = order.map(([g, ss]) => group(g, ss)).join('');
}

function toResults() {
  // 絞り込みの帯は上に張り付くので、位置はその外側(セクションの先頭)から測る
  const y = $('.sh-sec').getBoundingClientRect().top + scrollY - 68;
  if (scrollY > y) scrollTo({ top: y });
}

async function main() {
  try {
    SHOPS = await fetch(new URL('../data/shops.json', import.meta.url)).then((r) => r.json());
  } catch (e) {
    $('#shops').innerHTML = '<p class="err">取扱店を読み込めませんでした。時間をおいて再度お試しください。</p>';
    return;
  }
  SHOPS.forEach((s) => { s.city = cityOf(s.addr); });
  if (pref && !PREFS.includes(pref)) pref = '';
  $('#total').textContent = String(Math.floor(SHOPS.length / 10) * 10);
  renderPrefs(); render();
  const pick = (p) => { pref = p; city = ''; $('#prefSel').value = p; setURL(); render(); toResults(); };
  $('#prefSel').addEventListener('change', (e) => pick(e.target.value));
  $('#regions').addEventListener('click', (e) => { const b = e.target.closest('button[data-p]'); if (b) pick(b.dataset.p); });
  $('#cities').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-c]'); if (!b) return;
    city = b.dataset.c; setURL(); render(); toResults();
  });
  $('#kw').addEventListener('input', render);
  $('#shReset').addEventListener('click', () => { $('#kw').value = ''; pick(''); });
}
main();
