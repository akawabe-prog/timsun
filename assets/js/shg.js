// ストリートハイグリップ(SHG)の紹介。画像だった内容を、文字・グラフ(SVG)で組み直したもの。
//   ・ロゴ: ヤモリは shg-logo.webp の左端だけを見せ、「STREET HIGH GRIP」は文字で出す
//   ・紹介ブロック: 総合カタログ2026のストリートハイグリップの見開きと、商品マスターのシリーズ共通画像2枚の内容
// 数値はカタログ・商品画像に書かれているもの。グラフの線はカタログの図をなぞった概形。
// CSS(shg.css)はこのモジュールが読み込む。products.js が import し、ロゴ画像があるページでは site.js が読み込む。

import { MODELS, shgModel } from './shg-models.js';

const css = document.createElement('link');
css.rel = 'stylesheet';
css.href = new URL('../css/shg.css', import.meta.url).href;
document.head.appendChild(css);

// 商品マスターの4枚目以降のうち、ストリートハイグリップ共通の2枚(「耐久性と地球環境」と「プレミアムなおもてなし」)。
// SHGの全商品で、4枚目以降の最後の2枚(1枚しか無い商品はその1枚)がこの共通画像になっている(2026年12月に全商品の画像を照合)。
// 製品ページの「製品の特長」ではこの分を出さず、文字とグラフの紹介ブロックに置き換える
// 型番ごとの特長を文字とグラフで組み直してある型番(shg-models.js)は、残りの説明画像も出さない(紹介ブロックの前にその内容を出す)
const PAGE_PATTERN = (() => { try { return JSON.parse(document.getElementById('site-data')?.textContent || 'null')?.pattern || null; } catch { return null; } })();
export const withoutShgCommon = (list) => (MODELS[PAGE_PATTERN] ? [] : list.slice(0, Math.max(0, list.length - 2)));

// ロゴ(ヤモリ + STREET HIGH GRIP の文字)
export const shgMark = (cls = '') => `<span class="shg-mk ${cls}" role="img" aria-label="STREET HIGH GRIP ストリートハイグリップ"><span class="shg-mk-g" aria-hidden="true"></span><span class="shg-mk-t" aria-hidden="true">STREET HIGH GRIP</span></span>`;

// ページにある画像のロゴ(shg-logo.webp)を、文字のロゴに置き換える。置き換え先は元の画像のクラスを引き継ぐ
export function mountMarks(root = document) {
  root.querySelectorAll('img[src*="shg-logo.webp"]').forEach((img) => {
    const tmp = document.createElement('span');
    tmp.innerHTML = shgMark(img.className);
    img.replaceWith(tmp.firstElementChild);
  });
}

// プレミアムモデルの丸いバッジ
const badge = '<span class="shg-badge" aria-hidden="true"><small>PREMIUM</small><b>プレミアム<br>モデル</b><i>★★★</i></span>';

// tanδ(粘弾性)のグラフ。横軸の目盛はカタログの表記どおり。線はカタログの図の概形
function tanDelta() {
  const W = 360, H = 220, L = 34, R = 10, T = 14, B = 34;
  const x = (v) => L + (v / 60) * (W - L - R);
  const y = (v) => T + (1 - (v - 0.05) / 0.5) * (H - T - B);
  const path = (pts) => pts.map(([a, b], i) => `${i ? 'L' : 'M'}${x(a).toFixed(1)},${y(b).toFixed(1)}`).join('');
  const shg = [[0, 0.52], [2, 0.47], [4, 0.42], [7, 0.36], [10, 0.32], [14, 0.29], [19, 0.268], [26, 0.255], [36.5, 0.252], [48.9, 0.256], [60, 0.258]];
  const std = [[0, 0.15], [12.2, 0.162], [24.4, 0.175], [36.5, 0.187], [48.9, 0.196], [60, 0.2]];
  const grid = [0.1, 0.3, 0.5].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('');
  const ticks = [0, 12.2, 24.4, 36.5, 48.9].map((v) => `<text x="${x(v)}" y="${H - B + 18}" text-anchor="middle">${v}</text>`).join('');
  return `<figure class="shg-chart">
    <figcaption>tanδ(粘弾性)</figcaption>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="tanδのグラフ。ストリートハイグリップは低い領域で0.5前後と高く、その後0.25前後で安定。スタンダードは0.15から0.2へゆるやかに上がる">
      <g class="grid">${grid}</g><g class="ticks">${ticks}</g>
      <path class="std" d="${path(std)}"/><path class="shg" d="${path(shg)}"/>
    </svg>
    <p class="shg-legend"><span class="k std"></span>スタンダード<span class="k shg"></span>ストリートハイグリップ</p>
  </figure>`;
}

// 走行距離の比較(カタログの「10,000km未満」「20,000km以上」の表記をそのまま棒の長さにする)
function mileage() {
  return `<figure class="shg-mile">
    <figcaption>走行距離の比較<small>Mileage Performance Comparison</small></figcaption>
    <div class="shg-mile-row"><span class="nm">他社製品</span><span class="bar"><i style="--v:.4"></i></span><b>10,000<small>km未満</small></b></div>
    <div class="shg-mile-row is-shg"><span class="nm">ストリートハイグリップ</span><span class="bar"><i style="--v:.8"></i><em aria-hidden="true">→</em></span><b>20,000<small>km以上</small></b></div>
  </figure>`;
}

const STATS = [['摩耗時ウェット制動', '18', '短縮'], ['抗張力', '8.8', '増加'], ['硬度', '8.1', '削減'], ['破断伸び率', '13.2', '増加']];
const VS = [
  ['濡れた路面や横断歩道でも滑りにくい', '水に濡れると滑りやすく、ハンドリングを失いやすい'],
  ['寒い日も暖機なしで、すぐに本来の性能を発揮', '低温では使えず、冷えるとひび割れしやすい'],
  ['走行距離20,000km以上。1本で2本分', '10,000km未満'],
  ['通勤・通学から、レジャー・ツーリングまで', 'サーキット・競技向け'],
];
const GOLD = ['濡れた路面や横断歩道上でも、安定したグリップ性能を発揮', '寒い日でも安定した性能で、スムーズな走行をサポート', '長寿命設計(走行距離目安:20,000km以上)'];

// 紹介ブロック。compact=true は製品ページ用(見出しを小さく、ロゴを省く)。製品ページでは、その型番の特長(shg-models.js)を先に出す
export function shgStory({ compact = false } = {}) {
  return `${compact && PAGE_PATTERN ? shgModel(PAGE_PATTERN) : ''}
  <section class="shg-story${compact ? ' is-compact' : ''}" aria-labelledby="shgStoryH">
    <div class="wrap">
      <header class="shg-s-head">
        ${badge}
        <div>
          <h2 class="shg-s-title" id="shgStoryH">ストリートハイグリップ</h2>
          ${compact ? '<p class="shg-s-en en">STREET HIGH GRIP</p>' : shgMark('shg-s-mark')}
        </div>
      </header>
      <p class="shg-s-lead">TIMSUNのプレミアムタイヤ、それがストリートハイグリップ。優れた高粘性コンパウンドと独自の補強・構造技術により、プレミアムな耐久性とグリップ性能で究極の安心・安全を提供します。</p>

      <div class="shg-s-block">
        <h3 class="shg-s-h3">耐久性と地球環境を考えたタイヤ。<br>長持ちでコストも環境も守ります。</h3>
        <div class="shg-s-grid">
          <div class="shg-s-text">
            <p>SSBRによる低転がり抵抗とNd-BRの耐摩耗性の向上により、タイヤのエネルギー効率が向上し、燃費が改善されます。これは燃料コストの節約とCO2排出量の削減につながり、また、タイヤの寿命の延長と交換頻度の減少により、長期的なメンテナンスコストが削減されます。さらに、タイヤ交換の減少は使用済みタイヤの廃棄量を減らし、低転がり抵抗による燃費改善は化石燃料の消費と温室効果ガスの排出を削減し、地球温暖化の防止に寄与します。</p>
            <p class="shg-s-quote">ティムソンタイヤに受け継がれる耐摩耗性能を維持させながら、更なる高いウェット制動を実現</p>
          </div>
          <div class="shg-s-data">
            ${tanDelta()}
            <dl class="shg-stats">${STATS.map(([k, v, u]) => `<div><dt>${k}</dt><dd><b class="en">${v}</b><small>%</small>${u}</dd></div>`).join('')}</dl>
            <p class="shg-note">※スタンダードTS600との比較による</p>
          </div>
        </div>
      </div>

      <div class="shg-s-block">
        <h3 class="shg-s-h3 is-gold">日常使用にも、ツーリングにも適した<br>「プレミアムなストリートハイグリップ」</h3>
        <p class="shg-s-p">TIMSUNは、最新鋭の製造設備、熟練の作業員が製造し、最新鋭の試験機器でしっかりと品質検査を行ったプレミアムタイヤを世界中に供給しています。</p>
        <div class="shg-s-grid">
          <div>
            <table class="shg-vs">
              <thead><tr><th scope="col" class="is-shg">TIMSUN<br><small>ストリートハイグリップ</small></th><th scope="col">一般的な<br>ハイグリップタイヤ<small>(ホットメルト)</small></th></tr></thead>
              <tbody>${VS.map(([a, b]) => `<tr><td class="is-shg"><span class="ok" aria-label="○">✓</span>${a}</td><td><span class="ng" aria-label="×">×</span>${b}</td></tr>`).join('')}</tbody>
            </table>
          </div>
          <div>
            <p class="shg-gold-h">TIMSUNストリートハイグリップは、一般的なハイグリップタイヤと違って</p>
            <ul class="shg-gold">${GOLD.map((t) => `<li>${t}</li>`).join('')}</ul>
            ${mileage()}
          </div>
        </div>
      </div>

      <div class="shg-s-block shg-s-wrap">
        <div>
          <h3 class="shg-s-h3">プレミアムな「おもてなし」</h3>
          <p class="shg-s-sub">乾燥と紫外線を徹底ガード、全品ラッピングの徹底。</p>
          <p class="shg-s-p">プレミアムタイヤであるストリートハイグリップは、タイヤを1本1本、丁寧にラッピングしてお届けしています。紫外線や乾燥を防ぎ、お客様にご利用いただくまで最適な状態を保ちます。ラッピングにもTIMSUNのプレミアムな想いを込めています。</p>
        </div>
        <img class="shg-s-gecko" src="/assets/img/mr-timsun.webp" alt="" width="360" height="446" loading="lazy">
      </div>
    </div>
  </section>`;
}

mountMarks();
