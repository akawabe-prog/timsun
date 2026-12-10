// 商品詳細の写真: スマホで左右にスワイプすると、前後の写真に切り替わる(下のサムネイルを押すのと同じ動き)。
// 縦に動かしたときは、これまでどおりページがスクロールする。写真の切り替え自体は products.js のサムネイルの処理を使う
document.head.insertAdjacentHTML('beforeend', '<style>.pd-main{touch-action:pan-y}.pd-main img{will-change:transform}</style>');

const thumbs = () => [...document.querySelectorAll('.pd-th')];
let x0 = null, y0 = 0, dx = 0, img = null, dragging = false;

document.addEventListener('touchstart', (e) => {
  const main = e.target.closest?.('.pd-main');
  if (!main || e.touches.length !== 1 || thumbs().length < 2) return;
  img = main.querySelector('img');
  x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; dragging = false;
  img.style.transition = 'none';
}, { passive: true });

document.addEventListener('touchmove', (e) => {
  if (x0 == null) return;
  dx = e.touches[0].clientX - x0;
  const dy = e.touches[0].clientY - y0;
  if (!dragging && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) dragging = true;
  if (dragging) img.style.transform = `translateX(${dx}px)`;   // 指に合わせて写真を動かす
}, { passive: true });

function end() {
  if (x0 == null) return;
  const el = img; const go = dragging && Math.abs(dx) > 48 ? (dx < 0 ? 1 : -1) : 0;
  x0 = null;
  if (!go) { el.style.transition = 'transform .2s'; el.style.transform = ''; return; }
  const list = thumbs();
  const cur = Math.max(0, list.findIndex((b) => b.classList.contains('on')));
  const next = list[(cur + go + list.length) % list.length];
  // いまの写真を指の方向へ送り出してから、次の写真を反対側から入れる
  el.style.transition = 'transform .16s ease-in, opacity .16s';
  el.style.transform = `translateX(${go > 0 ? -60 : 60}%)`; el.style.opacity = '0';
  setTimeout(() => {
    next.click();
    const rail = next.parentElement;   // サムネイルの列だけを横に送る(ページは動かさない)
    rail.scrollTo({ left: next.offsetLeft - rail.clientWidth / 2 + next.offsetWidth / 2, behavior: 'smooth' });
    el.style.transition = 'none'; el.style.transform = `translateX(${go > 0 ? 30 : -30}%)`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      el.style.transition = 'transform .22s ease-out, opacity .22s'; el.style.transform = ''; el.style.opacity = '';
    }));
  }, 160);
}
document.addEventListener('touchend', end);
document.addEventListener('touchcancel', end);
