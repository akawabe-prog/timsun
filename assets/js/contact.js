// TIMSUN お問い合わせフォーム: 入力の確認と送信。
// 送信は同じサーバーの contact.php が受け取り、終わったら contact.html?sent=1 に戻す(SHAD JAPAN のフォームと同じ仕組み)。
// PHPが動かないテストサイト(GitHub Pages)では送信しない。個人情報を外のサーバーへ送らないため
const form = document.getElementById('cform');
const done = document.getElementById('cfDone');

const q = new URLSearchParams(location.search);
// 送信が終わって戻ってきたとき(sent=1: 送信できた / done=1: 自動投稿よけで受け流した): フォームを隠してお礼を出す
if ((q.get('sent') === '1' || q.get('done') === '1') && done) {
  done.hidden = false;
  if (form) form.hidden = true;
  done.scrollIntoView({ block: 'center' });
}
// 送信できずに戻ってきたとき(error=input: 入力の不備 / error=send: メールを送れなかった): フォームの上に知らせる
if (q.get('error') && form) {
  const text = q.get('error') === 'input'
    ? '入力内容に不備があったため、送信できませんでした。お手数ですが、もう一度ご入力ください。'
    : '送信できませんでした。お手数ですが、時間をおいてもう一度お試しください。';
  const p = document.createElement('p');
  p.className = 'cf-test'; p.setAttribute('role', 'alert'); p.textContent = text;
  form.prepend(p);
  p.scrollIntoView({ block: 'center' });
}

if (form && !form.hidden) {
  const $ = (id) => document.getElementById(id);
  // 同意の文にプライバシーポリシーへのリンクを付ける(ページ側の文はリンクなし。次にページを作り直すときにページ側へ移す)
  const agreeText = form.querySelector('.cf-chk span');
  if (agreeText && !agreeText.querySelector('a')) agreeText.innerHTML = '<a href="/privacy" target="_blank" rel="noopener" style="font-weight:700;text-decoration:underline;text-underline-offset:3px">個人情報の取り扱い</a>に同意のうえ送信します。';
  const topic = $('topic'), bike = $('bike'), msg = $('message'), ctx = $('ctxbox');

  // 種別ごとの案内(先に確認できるページへ)
  const CTX = {
    product: 'サイズの読み方や交換の目安は <a href="/support#faq">よくあるご質問</a> にまとめています。',
    fit: 'まず <a href="/fitment">適合タイヤ検索</a> で、お乗りの車種に合うタイヤをご確認ください。',
    buy: 'お近くの取扱店は <a href="/shops">取扱店を探す</a> からお探しいただけます。',
    trouble: 'ご購入済み商品の不具合・返品交換は、まずご購入店舗にお問い合わせください。',
    dealer: '販売店さま向けのご案内は <a href="/dealers">販売店の方へ</a> をご覧ください。会社名・店舗名もあわせてご記入ください。',
  };
  topic.addEventListener('change', () => {
    const t = CTX[topic.value];
    ctx.hidden = !t; ctx.innerHTML = t || '';
    // 適合のご相談では車種を必須にする
    const need = topic.value === 'fit';
    bike.required = need;
    const mark = $('bikeMark'); mark.textContent = need ? '必須' : '任意'; mark.className = need ? 'cf-req' : 'cf-opt';
    if (!need) fieldOf(bike).classList.remove('invalid');
  });

  // 文字数
  msg.addEventListener('input', () => { $('count').textContent = msg.value.length; });

  // 入力の確認
  const fieldOf = (el) => el.closest('[data-field]');
  const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  const validate = (el) => {
    const v = el.value.trim();
    let ok = true;
    if (el.required) ok = el.type === 'checkbox' ? el.checked : v !== '';
    if (ok && el.type === 'email' && v) ok = isEmail(v);
    if (ok && el === msg && v) ok = v.length >= 10;
    fieldOf(el).classList.toggle('invalid', !ok);
    return ok;
  };
  form.querySelectorAll('.cf-in, .cf-chk input').forEach((el) => {
    el.addEventListener('blur', () => validate(el));
    el.addEventListener(el.type === 'checkbox' ? 'change' : 'input', () => { if (fieldOf(el).classList.contains('invalid')) validate(el); });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const targets = [topic, $('name'), $('email'), bike, msg, $('agree')];
    const bad = targets.filter((el) => !validate(el))[0];
    if (bad) { bad.focus(); fieldOf(bad).scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    // テストサイトでは送らない
    if (/\.github\.io$/.test(location.hostname)) { $('cfTest').hidden = false; return; }
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true; btn.textContent = '送信しています…';
    form.submit();
  });
}
