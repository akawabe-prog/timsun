// TIMSUN 共通: スマホメニュー・スクロール表示
const menu = document.querySelector('.menu');
const gnav = document.getElementById('gnav');
if (menu && gnav) {
  const set = (open) => { menu.setAttribute('aria-expanded', String(open)); gnav.classList.toggle('open', open); };
  menu.addEventListener('click', () => set(menu.getAttribute('aria-expanded') !== 'true'));
  gnav.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
}

// ヘッダー: 最初のセクションを過ぎたら白背景に(スマホのメニューを開いているときも白)
const hd = document.querySelector('.hd');
const first = document.querySelector('main > *:not(.sr)');
if (hd) {
  const sync = () => {
    const limit = first ? first.offsetTop + first.offsetHeight - hd.offsetHeight : 0;
    hd.classList.toggle('solid', scrollY > limit - 1);
  };
  addEventListener('scroll', sync, { passive: true });
  addEventListener('resize', sync);
  sync();
}

// ページ内アンカーメニュー: 見えているセクションに印を付ける(あとから作ったメニューにも使えるよう関数に)
export function spyAnchors(root = document) {
  const alinks = [...root.querySelectorAll('.anav a[href^="#"]')];
  if (!alinks.length || !('IntersectionObserver' in window)) return;
  const map = new Map(alinks.map((a) => [document.querySelector(a.getAttribute('href')), a]).filter(([el]) => el));
  const spy = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    alinks.forEach((a) => a.classList.toggle('on', a === map.get(e.target)));
    const on = map.get(e.target); const ul = on?.closest('ul');
    if (ul && ul.scrollWidth > ul.clientWidth) ul.scrollTo({ left: on.offsetLeft - ul.clientWidth / 2 + on.offsetWidth / 2, behavior: 'smooth' });
  }), { rootMargin: '-140px 0px -55% 0px' });
  map.forEach((_, el) => spy.observe(el));
}
spyAnchors();

// 総合カタログ: メニューのバナーを2026年版にする。全ページのHTMLを作り直すまでの間、表示のときに置き換える
// (全ページを2026年版のメニューで書き出し直したら、ここは消してよい)
document.querySelectorAll('a[href*="490_timsun_catalog_2025.pdf"]').forEach((a) => {
  a.href = a.href.replace('490_timsun_catalog_2025.pdf', '490_timsun_catalog_2026.pdf');
  a.querySelectorAll('.mb-t').forEach((t) => { t.textContent = t.textContent.replace('2025', '2026'); });
});

// フッター: ご購入の入口(日本総代理店カスタムジャパンのTIMSUNページ)を足す。全ページのHTMLを作り直すまでの間、表示のときに差し込む
// (dev/build.py のフッターには同じものを入れてある。全ページを書き出し直したら、ここは消してよい)
{
  const fb = document.querySelector('.ft-brand');
  if (fb && !fb.querySelector('.ft-buy')) fb.insertAdjacentHTML('beforeend', '<a class="ft-buy" href="https://www.customjapan.net/b/timsun" target="_blank" rel="noopener">ご購入はこちら</a><p class="ft-buy-note">※ご購入は日本総代理店の株式会社カスタムジャパンにて承ります。</p>');
  // フッター右下: プライバシーポリシーへのリンクを足し、本国サイト(timsun.cn)へのリンクは外す(同じく、全ページを書き出し直すまでの差し込み)
  const gl = document.querySelector('.ft-bottom a[href*="timsun.cn"]');
  if (gl) {
    if (!document.querySelector('.ft-bottom a[href$="/privacy"]')) gl.insertAdjacentHTML('beforebegin', '<a href="/privacy">プライバシーポリシー</a>');
    gl.remove();
  }
  document.querySelectorAll('.ft-bottom a[href$="/privacy"]').forEach((a) => { a.style.marginRight = ''; });
}

// タイヤの基礎知識は独立したページ(/basics)になった。メニューなどに残っている古いリンク(/support#basics)を差し替える
// (全ページを書き出し直したら、ここは消してよい)
document.querySelectorAll('a[href$="/support#basics"]').forEach((a) => { a.setAttribute('href', '/basics'); });
// サポートページの基礎知識の欄から、新しいページへの入口(ページ側にまだ無いときだけ足す)
{
  const bs = document.querySelector('#basics .reasons');
  if (bs && !document.querySelector('#basics a[href$="/basics"]')) bs.insertAdjacentHTML('afterend', '<p class="mt-m"><a class="link" href="/basics">タイヤの基礎知識を詳しく見る</a></p>');
}

// Googleタグマネージャー(GTM-M4XMB289。この中でGA4を読み込む)。本番ドメインでだけ動かす(テストサイトの閲覧を計測に混ぜない)
// 本来は各ページの<head>に書くもの。全ページのHTMLを作り直すときに dev/build.py の HEAD へ移し、ここは消す
if (/(^|\.)timsun-japan\.com$/.test(location.hostname) && !window.google_tag_manager) {
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
  const gtm = document.createElement('script');
  gtm.async = true;
  gtm.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-M4XMB289';
  document.head.appendChild(gtm);
}

// 商品詳細の写真を、スマホで左右にスワイプして切り替える(pd-swipe.js)
if (location.pathname.includes('/products')) import('./pd-swipe.js');

// ストリートハイグリップのロゴ画像(shg-logo.webp)があるページでは、文字のロゴに置き換える(shg.js)
if (document.querySelector('img[src*="shg-logo.webp"]')) import('./shg.js');

// スクロールで表示(IntersectionObserver が無い環境でも必ず表示される)
const io = 'IntersectionObserver' in window
  ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' })
  : null;
export function reveal(nodes) { nodes.forEach((n) => (io ? io.observe(n) : n.classList.add('in'))); }
reveal(document.querySelectorAll('.rv'));
setTimeout(() => document.querySelectorAll('.rv:not(.in)').forEach((n) => { if (n.getBoundingClientRect().top < innerHeight) n.classList.add('in'); }), 1200);

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const yen = (n) => (n == null ? '' : `¥${Number(n).toLocaleString('ja-JP')}`);
export const IMG = 'https://img.customjapan.net';
export const ITEM_URL = (id) => `https://moto.customjapan.net/i/${id}`;
// ページに埋め込んだ商品データ(dev/build.py が必要な項目だけを入れる。まとめてダウンロードできるファイルは置かない)
export const siteData = () => { try { return JSON.parse(document.getElementById('site-data')?.textContent || 'null'); } catch { return null; } };
// 型番ごとの商品詳細ページのURL(/products/ts689)
export const productURL = (id, itemId) => `/products/${String(id).toLowerCase()}${itemId ? `?i=${encodeURIComponent(itemId)}` : ''}`;
export const STORE_URL = 'https://www.customjapan.net/search?filter-maker=490&maker=490';

// 外部サイトへのリンクだけ新しいタブで開く(サイト内の記事 /news?id=… は同じタブ)
export const extAttr = (u) => (/^https?:\/\//.test(String(u || '')) ? ' target="_blank" rel="noopener"' : '');
// イベントのサムネイルカード(TOPとニュースページで共通)。写真がないイベントは英語名の文字サムネイル
export const eventCard = (n) => `
  <a class="ev-card" href="${esc(n.u)}"${extAttr(n.u)}>
    <span class="ev-ph${n.img ? '' : ' ev-type'}">${n.img
      ? `<img src="${esc(n.img)}" alt="" width="960" height="540" loading="lazy" decoding="async">`
      : `<span class="ev-type-in"><span class="ev-type-k">TIMSUN EVENT</span><b>${esc(n.d.slice(0, 4))}</b></span>`}</span>
    <b class="ev-t">${esc(n.en || n.t)}</b>
    <time class="ev-d">${esc(n.d)}</time>
    <span class="ev-x">${esc(n.t)}</span>
    <span class="ev-go">詳しく見る</span>
  </a>`;
