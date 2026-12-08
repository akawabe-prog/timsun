// TIMSUN ニュース: CJのCMS(WordPress)で「90_TIMSUN」カテゴリを付けた記事を、表示のたびにAPIから取って一覧に加える。
// SHADブランディングサイトの news_live.js と同じ仕組み。APIが取れないときは data.js の NEWS(過去分)だけを出す。
//   API : https://cms.customjapan.net/wp-json/custom/v1/posts?categories=481(90_TIMSUN = site_timsun)
//   記事: https://www.customjapan.net/a/moto/<記事ID>
import { NEWS, NEWS_CAT } from './data.js';

const API = 'https://cms.customjapan.net/wp-json/custom/v1/posts?categories=481&per_page=24&_embed'
  + '&_fields=id,date,title.rendered,excerpt.rendered,link,_embedded';
const ARTICLE = (id) => `https://www.customjapan.net/a/moto/${id}`;
// 記事のタグ → ニュースの種類(上から順に見る。どれも無ければ「お知らせ」)
const TAG_TO_CAT = [['#出展', 'event'], ['#イベント', 'event'], ['#メディア', 'media'], ['#新製品', 'product'], ['#製品', 'product']];
export const CATS = { ...NEWS_CAT, news: 'お知らせ' };
// data.js の過去分のうち、CMSにも同じ記事があるもの(CMSの記事ID → 過去分のURL)。CMS側が取れたときは過去分を出さない
const SAME_AS_CMS = {
  7865: 'https://prtimes.jp/main/html/rd/p/000000058.000070755.html',   // 第52回東京モーターサイクルショー出展
  2883: 'https://www.timsun-japan.com/media/2113.html',                  // 『カブonly』掲載
};
const CACHE_KEY = 'timsun-news-live-v1';
const CACHE_MIN = 5;   // 分。0にすると表示のたびにCMSから取る

const strip = (s) => { const d = document.createElement('div'); d.innerHTML = s || ''; return (d.textContent || '').replace(/\s+/g, ' ').trim(); };
const tagsOf = (p) => ((p._embedded || {}).tags || []).map((t) => (t && t.name) || '');
function imageOf(p) {
  let fm = (p._embedded || {}).featured_media;
  if (Array.isArray(fm)) fm = fm[0];
  if (!fm || typeof fm !== 'object') return '';
  const sizes = (fm.media_details || {}).sizes || {};
  const k = ['medium_large', 'large', 'full'].find((x) => sizes[x] && sizes[x].source_url);
  return k ? sizes[k].source_url : (fm.source_url || '');
}
function toItem(p) {
  const tags = tagsOf(p);
  const c = (TAG_TO_CAT.find(([tag]) => tags.includes(tag)) || [null, 'news'])[1];
  return { id: p.id, d: (p.date || '').slice(0, 10).replace(/-/g, '.'), c, t: strip((p.title || {}).rendered), img: imageOf(p) || undefined, u: ARTICLE(p.id) };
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

// CMSの記事 + data.js の過去分を、新しい順に。CMSが取れなければ過去分だけ
let pending = null;
export function newsList() {
  pending ??= fetchCms().then((items) => {
    const ids = new Set(items.map((x) => String(x.id)));
    const hide = new Set(Object.entries(SAME_AS_CMS).filter(([id]) => ids.has(id)).map(([, u]) => u));
    return [...items, ...NEWS.filter((n) => !hide.has(n.u))].sort((a, b) => b.d.localeCompare(a.d));
  }).catch(() => NEWS);
  return pending;
}
