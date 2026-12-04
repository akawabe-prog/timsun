// TIMSUN 製品: シリーズ別のパターン一覧(/products)と、型番ごとの詳細ページ(/products/ts689)
// 商品(型番・サイズ・仕様・説明文・画像・価格)は商品マスターから作り、dev/build.py がページに埋め込んだもの(#site-data)。
// 価格はメーカー希望小売価格のみ(0はオープン価格)。オンラインストアの価格・在庫・購入リンクは出さない。型番→シリーズは data.js の PATTERNS、未登録の型番はマスターのジャンルから決める。
import { fetchFitmentIndex } from './cj-api.js';
import { SERIES, PATTERNS, baseOf, variantOf, isSHG, sizeOf } from './data.js';
import { esc, yen, reveal, IMG, spyAnchors, siteData, productURL } from './site.js';
import { MAKERS } from './fittree.js';

// 商品マスターの3枚目(本来はトレッド面)に、性能の説明画像が入っている商品画像。
// 製品ページの写真(サムネイル)とトレッドパターン欄には使わない。新しい型番で同じことが起きたらここに足す
const NOT_TIRE_IMGS = new Set([
  '/items/18035186_3.jpg',   // TS689FA 性能比較チャート
  '/items/27807002_3.jpg',   // TS712F ストリートハイグリップ性能
  '/items/27807026_3.jpg',   // TS712R 同上
  '/items/29496082_3.jpg',   // TS880F 同上
  '/items/29496099_3.jpg',   // TS880R 同上
]);

// 一覧カードのサムネイル: 向きをそろえるため、現行公式サイト(timsun-japan.com)の斜め向きの写真を使う。
// 無い型番(TS720・TS860・TS870・TS980)と、読み込めなかったときは商品マスターの1枚目
const ANGLE_BASE = 'https://www.timsun-japan.com/wp-content/uploads/';
const ANGLE = {
  TS600: '2019/11/TS-600-1.jpg', TS602: '2019/11/TS-602-1.jpg', TS605: '2019/11/TS-605-1.jpg', TS606: '2019/11/TS-606-1.jpg',
  TS607: '2019/11/TS-607-1.jpg', TS608: '2019/11/TS-608-1.jpg', TS613: '2019/11/TS-613F-1.jpg', TS615: '2019/11/TS-615-1.jpg',
  TS616: '2019/11/TS-616-1.jpg', TS622: '2019/11/TS-622-1.jpg', TS626: '2019/11/TS-626-1.jpg', TS628: '2019/11/TS-628-1.jpg',
  TS629: '2019/11/TS-629-1.jpg', TS633: '2019/11/TS-633-1.jpg', TS636: '2019/11/TS-636-1.jpg', TS645: '2019/11/TS-645-1.jpg',
  TS646: '2019/11/TS-646-1.jpg', TS647: '2019/11/TS-647-1.jpg', TS649: '2019/11/TS-649-1.jpg', TS652: '2019/11/TS-652-1.jpg',
  TS659: '2019/11/TS-659F-1.jpg', TS660: '2019/11/TS-660-1.jpg', TS667: '2019/11/TS-667-1.jpg', TS677: '2019/11/TS-677-1.jpg',
  TS680: '2019/11/TS-680-1.jpg', TS681: '2019/11/TS-681-1.jpg', TS685: '2019/11/TS-685-1.jpg', TS689: '2019/11/TS-689-1.jpg',
  TS690: '2023/06/TS690R.jpg', TS692: '2019/11/TS-692-1.jpg', TS697: '2019/11/TS-697-1.jpg', TS703: '2019/11/TS-703-1.jpg',
  TS707: '2019/11/TS-707F-1.jpg', TS708: '2019/11/TS-708A-1.jpg', TS712: '2021/07/TS712R.jpg', TS717: '2019/11/TS-717.jpg',
  TS800: '2021/07/TS800A.jpg', TS801: '2019/11/TS-801-1.jpg', TS802: '2019/11/TS-802-1.jpg', TS808: '2019/11/TS-808-1.jpg',
  TS809: '2019/11/TS-809-1.jpg', TS818: '2019/11/TS-818-1.jpg', TS819: '2019/11/TS-819-1.jpg', TS822: '2019/11/TS-822-1.jpg',
  TS823: '2019/11/TS-823-1.jpg', TS825: '2019/11/TS-825-1.jpg', TS826: '2019/11/TS-826-1.jpg', TS828: '2019/11/TS-828-1.jpg',
  TS829: '2019/11/TS-829-1.jpg', TS833: '2019/11/TS-833-1.jpg', TS835: '2022/04/TS835F.jpg', TS871: '2020/08/TS871R.jpg',
  TS880: '2023/06/TS880R.jpg',
};
const thumbOf = (p) => (ANGLE[p.id] ? ANGLE_BASE + ANGLE[p.id] : `${IMG}${p.img}`);

const $ = (s) => document.querySelector(s);
const isSet = (h) => !!h.m?.set || /^【セット品】/.test(h.name);
const priceOf = (h) => h.price?.regular?.pc?.taxIn;
const STOCK_RANK = { '◯在庫あり': 0, '△残りわずか': 1, '★在庫限り': 2, '別倉庫': 3, '入荷待': 4 };
const posOf = (h) => {
  if (isSet(h)) return '前後セット';
  const v = h.m?.pos || (h.spec?.values || []).join(' ');
  if (/前後兼用|フロント\/リア/.test(v)) return 'フロント/リア';
  const f = v.includes('フロント'), r = v.includes('リア');
  return f && r ? 'フロント/リア' : f ? 'フロント' : r ? 'リア' : '—';
};
const typeOf = (h) => { if (h.m?.tube) return h.m.tube; const v = (h.spec?.values || []).join(' '); return /TL/.test(v) ? 'TL' : /WT|TT/.test(v) ? 'TT' : ''; };

// data.js に未登録の型番のシリーズ(商品マスターのジャンルから dev/make_master.py で決めたもの)
const seriesOf = (items) => items.find((h) => h.m?.series)?.m.series || null;
// 1行の大きさ表記(110/70-12 47P)
const sizeKey = (h) => h.m?.size || sizeOf(h);   // マスターの商品サイズ(110/70-12)
const sizeLabel = (h) => (h.m?.mainSize && !isSet(h) ? h.m.mainSize : h.m?.size ? `${h.m.size}${h.m.load ? ` ${h.m.load}` : ''}` : sizeOf(h));   // 表示は商品マスターのメインサイズ
// メーカー希望小売価格の表示(0はオープン価格、空欄は「—」)
const msrpLabel = (m) => (m?.msrp === 0 ? 'オープン' : m?.msrp ? yen(m.msrp) : '—');

// 車種の人気度(0〜100。新車販売・中古の流通量・累計台数から付けた点数。dev/make_popular.py)
const POP = new Map();
const CURRENT = new Set();   // 国内4社の現行車種(古いメーカーと思われないよう、代表車種では先に並べる)
const keyOf = (n) => String(n).replace(/[(（].*$/, '').replace(/\s+/g, '').toLowerCase();
// 同じ車種の表記ゆれを1つの名前にまとめる(英字表記→カタカナ、排気量違いのPCX・NMAXなど)
const ALIAS = [
  [/^JOG$/i, 'ジョグ'], [/^DIO$/i, 'ディオ'], [/^DIO\s*(\d+)$/i, 'ディオ$1'], [/^TODAY$/i, 'トゥデイ'], [/^TACT$/i, 'タクト'],
  [/^VINO$/i, 'ビーノ'], [/^GIORNO$/i, 'ジョルノ'], [/^ZOOMER$/i, 'ズーマー'], [/^LET'?S$/i, 'レッツ'],
  [/^PCX\s*(\d+|e[:：]?HEV)?$/i, 'PCX'], [/^NMAX\s*\d*$/i, 'NMAX'], [/^BW[’']S\s*(\d*)$/i, 'BW’S$1'], [/^V-?STROM\s*(\d+)$/i, 'Vストローム$1'], [/^NINJA\s*/i, 'ニンジャ'],
];
const nameOf = (n) => {   // 「シグナスX(SE12J/…)」→「シグナスX」
  const s = String(n).replace(/[(（].*$/, '').split('/')[0].trim();   // 「シグナスX/SR」「エイプ50/タイプD」は「/」の前を車種名に
  const a = ALIAS.find(([re]) => re.test(s));
  return a ? s.replace(a[0], a[1]) : s;
};
const scoreOf = (n) => POP.get(keyOf(nameOf(n))) || POP.get(keyOf(n)) || 0;
const isCurrent = (n) => CURRENT.has(keyOf(nameOf(n))) || CURRENT.has(keyOf(n));
// 車種名の一覧を、現行車種を先に、その中で人気の高い順(同点は登場回数の多い順)に並べ替え、重複をまとめる
function rankModels(names) {
  const cnt = new Map(), label = new Map();   // 空白の有無だけ違う表記(CT110 ハンターカブ/CT110ハンターカブ)も同じ車種として数える
  names.forEach((n) => {
    const v = nameOf(n); if (!v) return;
    const k = keyOf(v);
    if (!label.has(k)) label.set(k, v);
    cnt.set(k, (cnt.get(k) || 0) + 1);
  });
  return [...cnt.keys()].sort((a, b) => Number(isCurrent(label.get(b))) - Number(isCurrent(label.get(a))) || scoreOf(label.get(b)) - scoreOf(label.get(a)) || cnt.get(b) - cnt.get(a) || label.get(a).localeCompare(label.get(b), 'ja'))
    .map((k) => label.get(k));
}

// 商品マスターを読む
async function loadItems() {
  const [pres] = await Promise.allSettled([fetch('/assets/data/popular.json').then((r) => r.json())]);
  const D = siteData();   // 製品一覧は全商品の要約、型番ページはその型番だけ全項目(full)
  if (pres.status === 'fulfilled') {
    Object.entries(pres.value.scores || {}).forEach(([n, v]) => POP.set(keyOf(n), v));
    (pres.value.current || []).forEach((n) => CURRENT.add(keyOf(nameOf(n))));
  }
  if (!D) throw new Error('商品データがありません');
  ASOF = D.asOf;
  PATTERN = D.pattern || null;
  const full = new Map((D.full || []).map((m) => [String(m.id), m]));
  return D.items.map((x) => full.get(String(x.id)) || x).map((m) => ({
    id: m.id, name: m.name, m,
    img: { l: m.imgs?.[0], s: m.imgs?.[0] },
    price: { regular: { pc: { taxIn: m.msrp || null } } },   // 「〜円から」はメーカー希望小売価格で出す
  }));
}

// 型番の表記(TS689F GECKO 2)。商品マスターのメーカータイプを使い、無ければ商品名から
const varOf = (h) => (h.m?.type && !h.m.type.includes('_') ? h.m.type : variantOf(h.name));
// 並び: TS689 / TS689F / TS689FA / TS689F GECKO 2 / TS689R GECKO 2(愛称付きは後ろ)
const byVariant = (a, b) => Number(a.includes(' ')) - Number(b.includes(' ')) || a.localeCompare(b, 'en', { numeric: true });

// 型番ごとにまとめる
function groupPatterns(items) {
  const map = new Map();
  for (const h of items) {
    const b = baseOf(h.name);
    if (!b) continue;
    // data.js に未登録の新しい型番も、マスターのジャンルとキャッチから一覧・詳細を作る
    if (!map.has(b)) map.set(b, { id: b, s: null, d: '', ...PATTERNS[b], items: [] });
    map.get(b).items.push(h);
  }
  for (const p of map.values()) {
    const singles = p.items.filter((h) => !isSet(h));
    const prices = singles.map(priceOf).filter(Boolean);
    p.shg = p.items.some((h) => isSHG(h.name) || h.m?.grade === 'ストリートハイグリップ');
    if (!p.s) p.s = seriesOf(p.items);
    if (!p.d) p.d = p.items.find((h) => h.m?.catch)?.m.catch || '';
    // 代表車種: マスターの代表適合車種を、市場で多い・人気の車種から順に
    p.reps = rankModels(singles.flatMap((h) => h.m?.fits || []));
    p.variants = [...new Set(singles.map(varOf).filter(Boolean))].sort(byVariant);
    p.sizes = new Set(singles.map(sizeKey).filter(Boolean)).size;
    p.from = prices.length ? Math.min(...prices) : null;
    p.img = (singles.find((h) => h.img?.l) || p.items[0])?.img?.l;
  }
  return map;
}

function patternCard(p) {
  return `<a class="pt rv" href="${productURL(p.id)}">
    <span class="ph"><img src="${esc(thumbOf(p))}" alt="" width="320" height="320" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${esc(IMG + p.img)}'"></span>
    <span class="meta">
      <span class="tags">${p.shg ? '<span class="tag shg">STREET HIGH GRIP</span>' : '<span class="tag muted">STANDARD</span>'}</span>
      <b class="en nm">${p.id}</b>
      ${p.variants.length > 1 ? `<span class="vars en">${p.variants.map(esc).join(' / ')}</span>` : ''}
      <span class="d">${esc(p.d)}</span>
      ${p.reps?.length ? `<span class="reps"><small>主な車種</small>${p.reps.slice(0, 3).map(esc).join(' / ')}</span>` : ''}
      <span class="foot"><span>${p.sizes}サイズ</span>${p.from ? `<span><small>希望小売価格</small> <span class="en">${yen(p.from)}〜</span></span>` : ''}</span>
    </span>
  </a>`;
}

function renderList(pats) {
  const bySeries = (sid) => [...pats.values()].filter((p) => p.s === sid)
    .sort((a, b) => Number(b.shg) - Number(a.shg) || a.id.localeCompare(b.id));
  const series = SERIES.filter((s) => bySeries(s.id).length);
  $('#snav').innerHTML = series.map((s) => `<a href="#${s.id}">${esc(s.ja)}<small>${bySeries(s.id).length}</small></a>`).join('');
  $('#seriesList').innerHTML = series.map((s, i) => `
    <section class="series-sec${i % 2 ? ' alt' : ''}" id="${s.id}">
      <div class="wrap">
        <header class="series-head">
          ${s.img ? `<img src="${s.img}" alt="" width="346" height="500" loading="lazy">` : '<span class="biz en">JAPAN<br>ONLY</span>'}
          <div>
            <p class="eyebrow">Series ${String(SERIES.indexOf(s) + 1).padStart(2, '0')}</p>
            <h2 class="h2"><span class="en">${esc(s.en)}</span><small>${esc(s.ja)}</small></h2>
            <p class="lead">${esc(s.lead)}</p>
          </div>
        </header>
        <div class="pts">${bySeries(s.id).map(patternCard).join('')}</div>
      </div>
    </section>`).join('');
  reveal(document.querySelectorAll('#seriesList .rv'));
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

// ── パターン詳細 ──
// 構成: 名前とページ内メニュー → 大きな写真 → 特長(公式の説明文) → 製品の特長画像 → トレッドパターン → サイズ・価格 → 適合車種 → 同じシリーズのタイヤ
const POS_ORDER = ['フロント', 'リア', 'フロント/リア', '前後セット'];
const POS_EN = { 'フロント': 'Front', 'リア': 'Rear', 'フロント/リア': 'Front / Rear', '前後セット': 'Set' };
const jaOf = (f) => String(f).split('||')[0];
// 前後セットの商品名(【セット品】… 前 TS689F 90/90-12 54J TL 後 TS689 110/80-10 58J TL 車種名)から、前後のサイズと車種を取り出す
const setParts = (h) => {
  const m = h.name.match(/前\s+TS\S+\s+(\S+\s+\S+)\s+(?:TL|TT|WT)?\s*後\s+TS\S+\s+(\S+\s+\S+)\s+(?:TL|TT|WT)?\s*(.*)$/);
  return m ? { size: `前 ${m[1]} / 後 ${m[2]}`, for: m[3].trim() } : { size: h.name.replace(/^【セット品】/, ''), for: '' };
};

// 適合車種: 商品の車種データをメーカーごとにまとめる
function fitOf(items) {
  const out = new Map();
  for (const h of items) {
    const body = h.moto?.body?.facet || {};
    for (const [mk, groups] of Object.entries(body)) {
      for (const list of Object.values(groups || {})) {
        for (const f of list || []) {
          if (!out.has(mk)) out.set(mk, new Set());
          out.get(mk).add(jaOf(f));
        }
      }
    }
  }
  return MAKERS.filter((m) => out.get(m.id)?.size).map((m) => ({ ...m, bodies: rankModels([...out.get(m.id)]) }));
}

const REPS_SHOW = 8;
const repsHtml = (list) => list.slice(0, REPS_SHOW).map((n) => `<li><a href="/fitment?q=${encodeURIComponent(n)}">${esc(n)}</a></li>`).join('');

function pickCard(h) {
  const sp = h.m || {};
  const row = (k, v) => (v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : '');
  return `
    <section class="pd-pick" aria-label="選んだサイズ">
      <div class="wrap pd-pick-in">
        <img src="${IMG}${esc(h.img?.l || h.img?.s || '')}" alt="" width="200" height="200">
        <div class="pd-pick-main">
          <p class="pd-pick-k">選んだサイズ</p>
          <p class="pd-pick-size en">${esc(isSet(h) ? setParts(h).size : sizeLabel(h))}</p>
          <p class="pd-pick-sub">${esc(varOf(h) || '')}・${esc(posOf(h))}${typeOf(h) ? `・<span class="en">${typeOf(h)}</span>` : ''}・品番 <span class="en">${esc(h.id)}</span></p>
          ${h.m?.fits?.length ? `<p class="pd-pick-fits">主な適合車種: ${rankModels(h.m.fits).slice(0, 4).map(esc).join(' / ')}</p>` : ''}
          <dl class="pd-pick-spec">
            ${row('標準リム幅', sp?.std && `<span class="en">${esc(sp.std)}</span>インチ`)}
            ${row('許容リム幅', sp?.rims?.length && `<span class="en">${sp.rims.map(esc).join(' / ')}</span>`)}
            ${row('外径', sp?.od && `<span class="en">${esc(sp.od)}</span>mm`)}
            ${row('トレッド幅', sp?.tw && `<span class="en">${esc(sp.tw)}</span>mm`)}
          </dl>
        </div>
        <div class="pd-pick-buy">
          <p class="pd-pick-msrp">メーカー希望小売価格(税込)</p>
          <p class="pd-pick-price"><span class="en">${esc(msrpLabel(sp))}</span></p>
          <a class="btn" href="/shops">取扱店を探す</a>
        </div>
      </div>
    </section>`;
}

function renderDetail(p, pickId) {
  const s = SERIES.find((x) => x.id === p.s) || { id: '', ja: 'その他', en: 'Other' };
  document.title = `${p.id}|${s.ja}|TIMSUN(ティムソン)日本公式サイト`;
  const singles = p.items.filter((h) => !isSet(h));
  // 説明文(マスターの説明文サブのうちパターン固有の文)。同じ文の型番の表記はまとめる
  const copy = [];
  singles.forEach((h) => {
    const t = h.m?.copy; if (!t) return;
    const v = varOf(h) || p.id;
    const c = copy.find((x) => x.text === t);
    if (c) { if (!c.vs.includes(v)) c.vs.push(v); } else copy.push({ vs: [v], text: t });
  });
  copy.forEach((c) => { c.v = c.vs.join(' / '); });
  const seriesCopy = singles.find((h) => h.m?.seriesCopy)?.m;   // シリーズ(グレード)共通の文
  // 一行の説明: data.js に無い型番は、マスターのキャッチか説明文の最初の一文
  const lead = p.d || (copy[0]?.text ? `${copy[0].text.split('。')[0]}。` : `TIMSUN ${p.id}`);
  // 写真: 型番の表記ごとに1枚目(全体)と3枚目(トレッド面)
  const byVar = new Map();
  singles.forEach((h) => { const v = varOf(h) || p.id; if (!byVar.has(v) && h.img?.l) byVar.set(v, h); });
  const shots = [...byVar.entries()].flatMap(([v, h]) => {
    const im = h.m?.imgs || [h.img.l];
    const full = im.find((x) => /_1\.jpg$/.test(x)) || im[0];
    const tr = im.find((x) => /_3\.jpg$/.test(x) && !NOT_TIRE_IMGS.has(x));   // 性能の説明画像は出さない
    return [{ src: `${IMG}${full}`, cap: v }, ...(tr ? [{ src: `${IMG}${tr}`, cap: `${v} トレッド面`, tread: true }] : [])];
  });
  const first = byVar.values().next().value || p.items[0];
  // ?i=商品ID: 適合検索などから選んだサイズ。上にまとめて見せ、サイズ表の行に印を付ける
  const pick = pickId && p.items.find((h) => String(h.id) === String(pickId));
  // 製品の特長画像: マスターの商品画像4枚目以降
  const infos = (first?.m?.imgs || []).filter((x) => /_([4-9]|1\d)\.jpg$/.test(x));
  const tread = shots.find((x) => x.tread);
  const groups = POS_ORDER.map((pos) => ({ pos, rows: p.items.filter((h) => posOf(h) === pos)
    .sort((a, b) => sizeKey(a).localeCompare(sizeKey(b), 'en', { numeric: true })) })).filter((g) => g.rows.length);
  const others = [...PATS.values()].filter((x) => x.s === p.s && x.id !== p.id)
    .sort((a, b) => Number(b.shg) - Number(a.shg) || a.id.localeCompare(b.id)).slice(0, 8);
  const types = [...new Set(singles.map(typeOf).filter(Boolean))];
  const inches = [...new Set(singles.map((h) => (sizeKey(h).match(/-(\d+)/) || [])[1]).filter(Boolean))].map(Number).sort((a, b) => a - b);
  const hasF = singles.some((h) => posOf(h).includes('フロント')), hasR = singles.some((h) => posOf(h).includes('リア'));
  const poss = [hasF && 'フロント', hasR && 'リア'].filter(Boolean);

  $('#detailView').innerHTML = `
    <header class="pd-head">
      <div class="wrap">
        <ol class="crumb"><li><a href="/">TOP</a></li><li><a href="/products">製品</a></li><li><a href="/products#${s.id}">${esc(s.ja)}</a></li><li>${p.id}</li></ol>
        <div class="pd-title">
          <div>
            ${p.shg ? '<img class="pd-grade" src="/assets/img/shg-logo.webp" alt="STREET HIGH GRIP" width="640" height="87">' : '<p class="pd-grade-std en">STANDARD</p>'}
            <h1 class="pd-name en">${p.id}</h1>
            <p class="pd-sub"><span class="en">${esc(s.en)}</span>${esc(s.ja)}${p.variants.length > 1 ? `<span class="pd-vars en">${p.variants.map(esc).join(' / ')}</span>` : ''}</p>
          </div>
          <div class="pd-cta">
            ${p.from ? `<p class="pd-from"><small>メーカー希望小売価格</small><span class="en">${yen(p.from)}〜</span><small>税込・1本</small></p>` : ''}
            <a class="btn" href="#pdSizes">サイズと価格を見る</a>
          </div>
        </div>
      </div>
    </header>
    <nav class="anav pd-anav" aria-label="この製品の内容">
        <ul class="anav-in">
          <li><a href="#pdFeature">特長</a></li>
          ${tread ? '<li><a href="#pdTread">トレッドパターン</a></li>' : ''}
          <li><a href="#pdSizes">サイズ・価格</a></li>
          <li hidden id="pdFitNav"><a href="#pdFit">適合車種</a></li>
          ${others.length ? '<li><a href="#pdOthers">同じシリーズのタイヤ</a></li>' : ''}
        </ul>
      </nav>

    ${pick ? pickCard(pick) : ''}
    <section class="pd-hero" aria-label="製品写真">
      <div class="wrap pd-gallery">
        <figure class="pd-main"><img id="pdMain" src="${esc(pick?.img?.l ? IMG + pick.img.l : shots[0]?.src || IMG + p.img)}" alt="TIMSUN ${p.id}" width="640" height="640"></figure>
        ${shots.length > 1 ? `<div class="pd-thumbs" role="group" aria-label="写真を切り替え">${shots.map((x, i) => `
          <button type="button" class="pd-th${i ? '' : ' on'}" data-src="${esc(x.src)}" aria-label="${esc(x.cap)}"><img src="${esc(x.src)}" alt="" width="120" height="120" loading="lazy" onerror="this.parentElement.remove()"></button>`).join('')}</div>` : ''}
      </div>
    </section>

    <section class="sec pd-feature" id="pdFeature">
      <div class="wrap pd-feat">
        <div>
          <p class="eyebrow">Feature</p>
          <h2 class="pd-catch">${esc(lead)}</h2>
          ${p.reps?.length ? `<div class="pd-reps" id="pdReps"><p class="pd-reps-h">代表車種<small>現行の人気車種から順に</small></p><ul>${repsHtml(p.reps)}</ul></div>` : '<div class="pd-reps" id="pdReps" hidden></div>'}
          <ul class="pd-chips">
            <li><small>シリーズ</small><span>${esc(s.ja)}</span></li>
            <li><small>グレード</small><span>${p.shg ? 'ストリートハイグリップ' : 'スタンダード'}</span></li>
            ${poss.length ? `<li><small>装着位置</small><span>${poss.map(esc).join('・')}</span></li>` : ''}
            ${types.length ? `<li><small>構造</small><span class="en">${types.join(' / ')}</span></li>` : ''}
            ${inches.length ? `<li><small>リム径</small><span class="en">${inches[0]}${inches.length > 1 ? `〜${inches[inches.length - 1]}` : ''}インチ</span></li>` : ''}
            <li><small>サイズ</small><span><span class="en">${p.sizes}</span>サイズ</span></li>
          </ul>
        </div>
        <div class="pd-copy">
          ${copy.length ? copy.map((c) => `
            <div class="pd-copy-b">
              ${copy.length > 1 ? `<p class="pd-copy-v en">${esc(c.v)}</p>` : ''}
              ${c.text.split('\n').map((t) => `<p>${esc(t)}</p>`).join('')}
            </div>`).join('') : `<p>${esc(lead)}</p>`}
          ${seriesCopy ? `
            <div class="pd-series">
              <p class="pd-copy-v">${esc(seriesCopy.grade || (p.shg ? 'ストリートハイグリップ' : 'スタンダード'))}シリーズについて</p>
              ${seriesCopy.seriesCopy.split('\n').filter(Boolean).map((t) => `<p>${esc(t)}</p>`).join('')}
            </div>` : ''}
        </div>
      </div>
      ${infos.length ? `
      <div class="wrap pd-info">
        <h3 class="pd-h3">製品の特長<small>画像を押すと大きく表示します</small></h3>
        <div class="pd-info-rail">${infos.map((x, n) => `<a class="pd-info-i" href="${IMG}${esc(x)}" target="_blank" rel="noopener"><img src="${IMG}${esc(x)}" alt="${p.id} 製品の特長 ${n + 1}" width="600" height="600" loading="lazy" onerror="const b=this.closest('.pd-info');this.parentElement.remove();if(b&&!b.querySelector('.pd-info-i'))b.remove()"></a>`).join('')}</div>
      </div>` : ''}
    </section>

    ${tread ? `
    <section class="pd-tread" id="pdTread" aria-label="トレッドパターン">
      <p class="pd-tread-bg en" aria-hidden="true">${p.id}</p>
      <div class="wrap pd-tread-in">
        <img src="${esc(tread.src)}" alt="${p.id} のトレッドパターン" width="640" height="640" loading="lazy" onerror="this.closest('section').remove()">
        <div>
          <p class="eyebrow">Tread Pattern</p>
          <h2 class="h2">${p.id}のトレッドパターン</h2>
          <p class="pd-tread-t">${esc(lead)}</p>
        </div>
      </div>
    </section>` : ''}

    <section class="sec pd-sizes" id="pdSizes">
      <div class="wrap">
        <div class="sec-head en-head"><h2 class="title-en">Size &amp; Price<span class="sr">サイズ・価格</span></h2><span class="pd-count">${p.items.length}商品</span></div>
        ${groups.map((g) => `
          <div class="pd-grp">
            <h3 class="pd-grp-h"><span class="en">${POS_EN[g.pos]}</span>${esc(g.pos)}<small>${g.rows.length}</small></h3>
            <div class="sizes-wrap">
              <table class="spec sizes pd-table">
                <thead><tr><th>サイズ</th><th>品番</th><th class="num">標準リム幅<br><small>インチ</small></th><th>許容リム幅<br><small>インチ</small></th><th class="num">外径<br><small>mm</small></th><th class="num">トレッド幅<br><small>mm</small></th><th class="num">メーカー希望小売価格<br><small>税込</small></th></tr></thead>
                <tbody>${g.rows.map((h) => {
                  const sp = h.m || {};
                  return `<tr${pick && h === pick ? ' class="pick" id="pdPickRow"' : ''}>
                  <td class="en pd-size">${isSet(h) ? `${esc(setParts(h).size)}${setParts(h).for ? `<small>${esc(setParts(h).for)}</small>` : ''}` : `${esc(sizeLabel(h))}<small class="en">${esc(h.m?.type || variantOf(h.name) || '')}</small>`}</td>
                  <td class="en">${esc(h.id)}</td>
                  <td class="num en">${esc(sp?.std || '—')}</td>
                  <td class="en pd-rims">${sp?.rims?.length ? sp.rims.map(esc).join(' / ') : '—'}</td>
                  <td class="num en">${sp?.od ? `${esc(sp.od)}${sp.odr ? `<small>${esc(sp.odr.replace('-', '–'))}</small>` : ''}` : '—'}</td>
                  <td class="num en">${sp?.tw ? `${esc(sp.tw)}${sp.twr ? `<small>${esc(sp.twr.replace('-', '–'))}</small>` : ''}` : '—'}</td>
                  <td class="num">${esc(msrpLabel(sp))}</td></tr>`;
                }).join('')}</tbody>
              </table>
            </div>
          </div>`).join('')}
        <p class="note sizes-note">サイズ・寸法(括弧内は製品の許容範囲)・メーカー希望小売価格は、TIMSUN商品マスター${ASOF ? `(${fmtDate(ASOF)}時点)` : ''}の情報です。販売価格・在庫・お取り付けは、お近くの取扱店にお問い合わせください。</p>
        <p class="pd-links"><a class="link" href="/magazine?a=size">タイヤサイズ表記の見方</a><a class="link" href="/shops">取扱店を探す</a></p>
      </div>
    </section>

    <section class="sec alt pd-fit" id="pdFit" hidden>
      <div class="wrap">
        <div class="sec-head en-head"><h2 class="title-en">Fitment<span class="sr">適合車種</span></h2><a class="more" href="/fitment">適合タイヤ検索</a></div>
        <p class="pd-fit-lead">${p.id}が適合する車種です(現行の人気車種から順に表示)。型式・年式によってサイズが異なるため、ご購入前に適合タイヤ検索でお確かめください。</p>
        <div id="pdFitBody"></div>
      </div>
    </section>

    ${others.length ? `
    <section class="sec pd-others" id="pdOthers">
      <div class="wrap">
        <div class="sec-head en-head"><h2 class="title-en">Other ${esc(s.en)} Tyres<span class="sr">同じシリーズのタイヤ</span></h2><a class="more" href="/products#${s.id}">${esc(s.ja)}の一覧</a></div>
        <div class="pts">${others.map(patternCard).join('')}</div>
      </div>
    </section>` : ''}`;

  // 写真の切り替え
  const main = document.getElementById('pdMain');
  document.querySelectorAll('.pd-th').forEach((b) => b.addEventListener('click', () => {
    main.src = b.dataset.src;
    document.querySelectorAll('.pd-th').forEach((x) => x.classList.toggle('on', x === b));
  }));
  reveal(document.querySelectorAll('#detailView .rv'));
  renderFit(p).finally(() => spyAnchors(document.getElementById('detailView')));
}

// 適合車種: 適合タイヤ検索と同じ車種データを読み、この型番の商品が合う車種をメーカーごとに並べる
const FIT_SHOW = 24; // 最初に見せる車種の数
async function renderFit(p) {
  let fits = [];
  try {
    const ids = new Set(p.items.map((h) => String(h.id)));
    fits = fitOf((await fetchFitmentIndex()).filter((h) => ids.has(String(h.id))));
  } catch (e) { console.error(e); }
  // 代表車種を、適合データの全車種も含めて人気順に選び直す
  const all = rankModels([...p.items.flatMap((h) => h.m?.fits || []), ...fits.flatMap((m) => m.bodies)]).filter((n) => scoreOf(n) > 0 || isCurrent(n));
  const box = document.getElementById('pdReps');
  if (box && all.length) {
    box.hidden = false;
    box.innerHTML = `<p class="pd-reps-h">代表車種<small>現行の人気車種から順に</small></p><ul>${repsHtml(all)}</ul>`;
  }
  if (!fits.length) {
    // 適合データが無いとき: マスターの代表適合車種を並べる
    const reps = [...new Set(p.items.flatMap((h) => h.m?.fits || []))].sort((a, b) => a.localeCompare(b, 'ja'));
    if (!reps.length) return;
    document.getElementById('pdFitBody').innerHTML = `<div class="pd-fit-list"><ul class="${reps.length > FIT_SHOW ? 'fold' : ''}">${reps.map((b) => `<li><a href="/fitment?q=${encodeURIComponent(b.replace(/\(.*$/, ''))}">${esc(b)}</a></li>`).join('')}</ul>${reps.length > FIT_SHOW ? `<button type="button" class="btn btn-ghost pd-fit-more">${reps.length}車種をすべて表示</button>` : ''}</div>`;
    document.querySelectorAll('.pd-fit-more').forEach((b) => b.addEventListener('click', () => { b.previousElementSibling.classList.remove('fold'); b.remove(); }));
    document.getElementById('pdFit').hidden = false;
    document.getElementById('pdFitNav').hidden = false;
    return;
  }
  document.getElementById('pdFitBody').innerHTML = `
    <div class="pd-fit-tabs" role="tablist">${fits.map((m, i) => `<button type="button" role="tab" aria-selected="${i === 0}" data-mk="${m.id}">${esc(m.name)}<small>${m.bodies.length}</small></button>`).join('')}</div>
    ${fits.map((m, i) => `<div class="pd-fit-list" data-mk="${m.id}"${i ? ' hidden' : ''}>
      <ul class="${m.bodies.length > FIT_SHOW ? 'fold' : ''}">${m.bodies.map((b) => `<li><a href="/fitment?q=${encodeURIComponent(b)}">${esc(b)}</a></li>`).join('')}</ul>
      ${m.bodies.length > FIT_SHOW ? `<button type="button" class="btn btn-ghost pd-fit-more">${esc(m.name)}の${m.bodies.length}車種をすべて表示</button>` : ''}
    </div>`).join('')}`;
  document.querySelectorAll('.pd-fit-more').forEach((b) => b.addEventListener('click', () => { b.previousElementSibling.classList.remove('fold'); b.remove(); }));
  document.getElementById('pdFit').hidden = false;
  document.getElementById('pdFitNav').hidden = false;
  document.querySelectorAll('.pd-fit-tabs button').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.pd-fit-tabs button').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    document.querySelectorAll('.pd-fit-list').forEach((u) => { u.hidden = u.dataset.mk !== b.dataset.mk; });
  }));
}

let PATS = null;
let PATTERN = null;   // 型番ページのときの型番
let ASOF = null;
const fmtDate = (d) => { const [y, m, day] = d.split('-').map(Number); return `${y}年${m}月${day}日`; };
function route() {
  const q = new URLSearchParams(location.search);
  // 旧URL(/products?p=TS689&i=…)は型番ページへ
  if (!PATTERN && q.get('p')) { location.replace(productURL(q.get('p'), q.get('i'))); return; }
  const id = PATTERN;
  const p = id && PATS.get(id.toUpperCase());
  const pickId = new URLSearchParams(location.search).get('i');
  $('#listView').hidden = !!p;
  $('#listHero').hidden = !!p;
  $('#detailView').hidden = !p;
  if (p) { renderDetail(p, pickId); scrollTo(0, 0); dispatchEvent(new Event('scroll')); } // 上の黒い帯を隠したのでヘッダーを白に
  else if (id) { location.replace('/products'); }   // 該当の型番が無いとき
}

async function main() {
  try {
    PATS = groupPatterns(await loadItems());
  } catch (e) {
    console.error(e);
    $('#seriesList').innerHTML = '<div class="wrap"><p class="err">製品情報を読み込めませんでした。時間をおいて再度お試しください。</p></div>';
    return;
  }
  // ?grade=shg: ストリートハイグリップだけを表示
  const grade = new URLSearchParams(location.search).get('grade');
  if (grade === 'shg' && !PATTERN) {
    document.title = 'ストリートハイグリップ|製品一覧|TIMSUN(ティムソン)日本公式サイト';
    $('#crumb').innerHTML = '<li><a href="/">TOP</a></li><li><a href="/products">製品</a></li><li>ストリートハイグリップ</li>';
    $('#pheroBody').innerHTML = `<p class="eyebrow detail-eyebrow">TIMSUN Premium Line</p>
      <h1 class="h1">ストリートハイグリップ</h1>
      <p class="lead">グリップ力と耐摩耗性のバランス、そしてウェットグリップを追求したTIMSUNの上位ブランド。走るシーンごとにパターンをそろえています。</p>
      <p class="grade-switch"><a class="tag shg" aria-current="page">STREET HIGH GRIP</a><a class="tag muted" href="/products">すべての製品</a></p>`;
    renderList(new Map([...PATS].filter(([, p]) => p.shg)));
    document.querySelector('.grades')?.setAttribute('hidden', '');
  } else {
    renderList(PATS);
  }
  if (ASOF) $('#seriesList').insertAdjacentHTML('afterbegin', `<div class="wrap"><p class="note asof">価格はメーカー希望小売価格(税込)で、${fmtDate(ASOF)}時点のものです。</p></div>`);
  route();
  addEventListener('popstate', () => location.reload());
}
main();
