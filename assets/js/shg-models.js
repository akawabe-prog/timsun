// ストリートハイグリップの型番ごとの特長。商品マスターの説明画像(4枚目以降)を、文字・グラフで組み直したもの。
// ここに型番があると、製品ページの「製品の特長」の画像の代わりにこの内容を出す(shg.js 経由)。
// 出典: 商品マスターの説明画像と、総合カタログ2026の各型番のページ。数値はそこに書かれているもの。

const IMG = 'https://img.customjapan.net/items/';

// 画像の一部だけを見せる(元の画像は500×500)。x・y・w・h は元の画像での位置と大きさ。names は図の下に文字で出す名前
const cropFig = (file, [x, y, w, h], alt, names = [], cap = '') => `
  <figure class="shm-crop">
    <span class="shm-crop-in" role="img" aria-label="${alt}" style="aspect-ratio:${w}/${h};background-image:url(${IMG}${file});background-size:${((500 / w) * 100).toFixed(2)}% auto;background-position:${((x / (500 - w)) * 100).toFixed(2)}% ${((y / (500 - h)) * 100).toFixed(2)}%"></span>
    ${names.length ? `<span class="shm-crop-n" style="grid-template-columns:repeat(${names.length},1fr)">${names.map((n) => `<b class="en">${n}</b>`).join('')}</span>` : ''}
    ${cap ? `<figcaption>${cap}</figcaption>` : ''}
  </figure>`;

// 横棒の比較グラフ。rows: [名前, [値, ...]]、series: 凡例
const bars = (title, unit, groups, series, max) => `
  <figure class="shm-bars">
    <figcaption>${title}<small>${unit}</small></figcaption>
    ${groups.map(([name, vals]) => `
      <div class="shm-bars-g"><p class="shm-bars-n">${name}</p>
        ${vals.map((v, i) => `<div class="shm-bars-r s${i}"><span class="k">${series[i]}</span><span class="bar"><i style="--v:${(v / max).toFixed(3)}"></i></span><b class="en">${v}</b></div>`).join('')}
      </div>`).join('')}
  </figure>`;

// 適用範囲の比較(路面の状況ごとに、どこまで使えるか)。range: [細い帯の始まり, 終わり, 太い帯の始まり, 終わり](0〜1)
const ranges = (title, cols, rows) => `
  <figure class="shm-range">
    <figcaption>${title}</figcaption>
    <div class="shm-range-h">${cols.map((c, i) => `<span class="c${i}">${c}</span>`).join('')}</div>
    <div class="shm-range-b">${rows.map(([name, [a, b, c, d], cls]) => `
      <div class="shm-range-r ${cls}" role="img" aria-label="${name}: ${cols[Math.min(cols.length - 1, Math.floor(c * cols.length))]}から${cols[Math.min(cols.length - 1, Math.floor((d - 0.001) * cols.length))]}まで">
        <span class="thin" style="left:${(a * 100).toFixed(1)}%;width:${((b - a) * 100).toFixed(1)}%"></span>
        <span class="thick" style="left:${(c * 100).toFixed(1)}%;width:${((d - c) * 100).toFixed(1)}%">${name}</span>
      </div>`).join('')}</div>
  </figure>`;

const stat = (label, value, unit, text) => `<div class="shm-stat"><p class="shm-stat-k">${label}</p><p class="shm-stat-v"><b class="en">${value}</b>${unit}</p><p class="shm-stat-t">${text}</p></div>`;

export const MODELS = {
  // TS720 GECKO: 商品画像 29090860_4(接地面積)・_5(適用範囲)、カタログ p.13
  // 接地面積の棒グラフ: TS720の中央(23.9)は画像の文字が粗く読めないため、TS660の14.6と「64%増加」から計算した値
  TS720: () => `
    <div class="wrap shm">
      <p class="shm-eyebrow">ハイグリップスクーター・晴雨兼用タイヤ</p>
      <h3 class="shm-h">あらゆる天候で安定したグリップと、耐久性を両立する高性能タイヤ</h3>
      <p class="shm-lead">溝設計とサイド形状を最適化し、天候を問わず安定したグリップを発揮。低温から高温まで対応するコンパウンドを採用し、約20,000kmのロングライフを実現。</p>
      <div class="shm-stats">
        ${stat('トレッド中央の接地面積', '+64', '%', '濡れた路面での直進走行がより安定。')}
        ${stat('タイヤ側部(ショルダー)の接地面積', '+374', '%', '濡れたカーブでも優れたグリップ性能を実現。')}
      </div>
      <p class="shm-note">※TS660との比較</p>
      <div class="shm-grid">
        <div>
          <h4 class="shm-h4">トレッド接地面積の比較</h4>
          ${cropFig('29090860_4.jpg', [2, 298, 150, 150], 'TS660とTS720 GECKOのトレッドの比較図。緑がタイヤ側部、黄色がタイヤ中央部の接地面', ['TS660', 'TS720 GECKO'], '<span class="lg side"></span>タイヤ側部 <span class="lg center"></span>タイヤ中央部')}
        </div>
        <div>
          ${bars('接地面積の比較', '面積比(%)', [['中央接地面積', [23.9, 14.6]], ['側部接地面積', [25.6, 5.4]]], ['TS720 GECKO', 'TS660'], 30)}
        </div>
      </div>
      ${ranges('スクーター製品の適用範囲', ['雨の多い路面', '滑りやすい路面', 'ドライ路面'], [['TS720 GECKO', [0.12, 0.92, 0.3, 0.64], 'is-new'], ['TS660', [0.25, 0.99, 0.38, 0.82], '']])}
    </div>`,
};

export const shgModel = (id) => (MODELS[id] ? `<section class="shm-sec" aria-label="${id}の特長">${MODELS[id]()}</section>` : '');
