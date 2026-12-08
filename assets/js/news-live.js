// TIMSUN ニュース: CJのCMS(WordPress)で「90_TIMSUN」カテゴリを付けた記事を、表示のたびにAPIから取って一覧に加える。
// SHADブランディングサイトの news_live.js と同じ仕組み。APIが取れないときは data.js の NEWS(過去分)だけを出す。
//   一覧: https://cms.customjapan.net/wp-json/custom/v1/posts?categories=481(90_TIMSUN = site_timsun)
//   記事: https://cms.customjapan.net/wp-json/wp/v2/posts/<記事ID> を取って、サイト内の /news?id=<記事ID> に表示する
//         (CJサイトの記事ページ https://www.customjapan.net/a/moto/<記事ID> へは飛ばさない)
//   過去分: 旧ブランドサイトの記事は news-archive.js に移し、/news?id=tj<番号> に表示する
import { NEWS, NEWS_CAT } from './data.js';

const API = 'https://cms.customjapan.net/wp-json/custom/v1/posts?categories=481&per_page=24&_embed'
  + '&_fields=id,date,title.rendered,excerpt.rendered,link,_embedded';
const CMS_POST = (id) => `https://cms.customjapan.net/wp-json/wp/v2/posts/${id}?_embed`;
const CAT_ID = 481;   // 90_TIMSUN。このカテゴリが付いていない記事はサイト内に表示しない
export const ARTICLE = (id) => `/news?id=${id}`;
export const CJ_ARTICLE = (id) => `https://www.customjapan.net/a/moto/${id}`;
// 記事のタグ → ニュースの種類(上から順に見る。どれも無ければ「お知らせ」)
const TAG_TO_CAT = [['#出展', 'event'], ['#イベント', 'event'], ['#メディア', 'media'], ['#新製品', 'product'], ['#製品', 'product']];
export const CATS = { ...NEWS_CAT, news: 'お知らせ' };
// data.js の過去分のうち、CMSにも同じ記事があるもの(CMSの記事ID → 過去分のURL)。CMS側が取れたときは過去分を出さない
const SAME_AS_CMS = {
  7865: 'https://prtimes.jp/main/html/rd/p/000000058.000070755.html',   // 第52回東京モーターサイクルショー出展
  2883: 'https://www.timsun-japan.com/media/2113.html',                  // 『カブonly』掲載
};
const CACHE_KEY = 'timsun-news-live-v2';   // v2: 記事のリンク先をサイト内に変更
const CACHE_MIN = 5;   // 分。0にすると表示のたびにCMSから取る

const strip = (s) => { const d = document.createElement('div'); d.innerHTML = s || ''; return (d.textContent || '').replace(/\s+/g, ' ').trim(); };
// 一覧API(custom/v1)は _embedded.tags、記事API(wp/v2)は _embedded['wp:term'] にタグが入る
const tagsOf = (p) => {
  const e = p._embedded || {};
  const list = e.tags || (e['wp:term'] || []).flat().filter((t) => t && t.taxonomy === 'post_tag');
  return list.map((t) => (t && t.name) || '');
};
const catOf = (p) => { const tags = tagsOf(p); return (TAG_TO_CAT.find(([tag]) => tags.includes(tag)) || [null, 'news'])[1]; };
function imageOf(p) {
  const e = p._embedded || {};
  let fm = e.featured_media || e['wp:featuredmedia'];
  if (Array.isArray(fm)) fm = fm[0];
  if (!fm || typeof fm !== 'object') return '';
  const sizes = (fm.media_details || {}).sizes || {};
  const k = ['medium_large', 'large', 'full'].find((x) => sizes[x] && sizes[x].source_url);
  return k ? sizes[k].source_url : (fm.source_url || '');
}
function toItem(p) {
  return { id: p.id, d: (p.date || '').slice(0, 10).replace(/-/g, '.'), c: catOf(p), t: strip((p.title || {}).rendered), img: imageOf(p) || undefined, u: ARTICLE(p.id) };
}
async function fetchPage(n) {
  const r = await fetch(`${API}&page=${n}`);
  if (!r.ok) throw new Error(r.status);
  return { json: await r.json(), pages: Number(r.headers.get('X-WP-TotalPages') || 1) };
}
async function fetchCms() {
  try {
    const c = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
    if (CACHE_MIN > 0 && c && Date.now() - c.t < CACHE_MIN * 60000) return c.items;
  } catch { /* 保存できない環境 */ }
  const first = await fetchPage(1);
  let posts = first.json;
  const rest = [];
  for (let n = 2; n <= first.pages; n++) rest.push(fetchPage(n).then((x) => x.json));
  (await Promise.all(rest)).forEach((m) => { posts = posts.concat(m); });
  const items = posts.map(toItem);
  try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), items })); } catch { /* 保存できない環境 */ }
  return items;
}

// data.js の過去分のうち、旧ブランドサイト(timsun-japan.com)の記事は、新サイトの中に移した記事(news-archive.js)へリンクする
const OLD_SITE = /^https:\/\/www\.timsun-japan\.com\/(?:news|media)\/(\d+)\.html$/;
export const localize = (list) => list.map((n) => {
  const m = OLD_SITE.exec(n.u || '');
  return m ? { ...n, id: `tj${m[1]}`, u: ARTICLE(`tj${m[1]}`) } : n;
});

// CMSの記事 + data.js の過去分を、新しい順に。CMSが取れなければ過去分だけ
let pending = null;
export function newsList() {
  pending ??= fetchCms().then((items) => {
    const ids = new Set(items.map((x) => String(x.id)));
    const hide = new Set(Object.entries(SAME_AS_CMS).filter(([id]) => ids.has(id)).map(([, u]) => u));
    return [...items, ...localize(NEWS.filter((n) => !hide.has(n.u)))].sort((a, b) => b.d.localeCompare(a.d));
  }).catch(() => localize(NEWS));
  return pending;
}

// ── 記事1件(ニュースページの /news?id=<記事ID>) ──
// 本文はCMSのHTML。表示の前に、スクリプトや埋め込みなど記事に要らないものを取り除く
const DROP = 'script,style,link,meta,base,noscript,object,embed,form,input,button,select,textarea,frame,frameset';
const CJ_ORIGIN = 'https://www.customjapan.net';
const IFRAME_OK = /^https:\/\/(www\.youtube(-nocookie)?\.com\/embed\/|player\.vimeo\.com\/video\/|www\.instagram\.com\/)/;
function clean(html, { cjLinks = true } = {}) {
  const doc = new DOMParser().parseFromString(`<div>${html || ''}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  root.querySelectorAll(DROP).forEach((el) => el.remove());
  root.querySelectorAll('iframe').forEach((el) => { if (!IFRAME_OK.test(el.getAttribute('src') || '')) el.remove(); });
  root.querySelectorAll('*').forEach((el) => {
    [...el.attributes].forEach((a) => {
      const n = a.name.toLowerCase();
      if (n.startsWith('on') || n === 'srcdoc' || n === 'formaction') el.removeAttribute(a.name);
      else if (['href', 'src', 'srcset', 'action', 'xlink:href'].includes(n) && /^\s*(javascript|data|vbscript):/i.test(a.value)) el.removeAttribute(a.name);
    });
    // CJサイト内向けの相対リンク(/search?… など)は、CJサイトのURLにする
    if (cjLinks) ['href', 'src'].forEach((n) => { const v = el.getAttribute(n); if (v && /^\/(?!\/)/.test(v)) el.setAttribute(n, CJ_ORIGIN + v); });
    // 記事中の外部リンクは新しいタブで開く
    if (el.tagName === 'A' && /^https?:\/\//.test(el.getAttribute('href') || '')) { el.target = '_blank'; el.rel = 'noopener'; }
  });
  return root.innerHTML;
}
const baseName = (u) => String(u || '').split('/').pop().replace(/(-\d+x\d+)?(-scaled)?\.\w+$/, '');

// 記事を取る。90_TIMSUN カテゴリでない記事・取れない記事は null(呼び出し側で「見つかりません」を出す)
// tj<番号> は旧ブランドサイトから移した過去の記事(news-archive.js。サイト内リンクのまま出す)
export async function fetchArticle(id) {
  const tj = /^tj(\d{1,6})$/.exec(String(id));
  if (tj) {
    const { ARCHIVE } = await import('./news-archive.js');
    const a = ARCHIVE[tj[1]];
    if (!a) return null;
    const n = localize(NEWS).find((x) => x.id === String(id));
    return { id: String(id), d: a.d, c: n?.c || 'news', t: a.t, desc: strip(a.h).slice(0, 120), img: '', html: clean(a.h, { cjLinks: false }) };
  }
  if (!/^\d{1,9}$/.test(String(id))) return null;
  const r = await fetch(CMS_POST(id));
  if (r.status === 404 || r.status === 401 || r.status === 403) return null;
  if (!r.ok) throw new Error(r.status);
  const p = await r.json();
  if (!(p.categories || []).includes(CAT_ID)) return null;
  const html = (p.content || {}).rendered || '';
  const img = imageOf(p);
  return {
    id: p.id, d: (p.date || '').slice(0, 10).replace(/-/g, '.'), c: catOf(p),
    t: strip((p.title || {}).rendered), desc: strip((p.excerpt || {}).rendered).slice(0, 120),
    // アイキャッチ画像は、本文に同じ画像が無いときだけ記事の頭に出す
    img: img && !html.includes(baseName(img)) ? img : '',
    html: clean(html),
  };
}
