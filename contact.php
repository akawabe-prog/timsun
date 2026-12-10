<?php
declare(strict_types=1);

/*
 * TIMSUN JAPAN お問い合わせ受付
 * 参照: SHAD JAPAN (shad-japan.com) の contact.php と同じ方式
 *   - POST を検証し、設定ファイルの受信先へメール送信
 *   - 成功: contact.html?sent=1 / 失敗・不備: contact.html?error=… へリダイレクト(表示は assets/js/contact.js)
 *
 * 受信先・差出人は contact-config.php に書く(このファイルと同じ場所に置く。リポジトリには入れない)。
 * 書き方は contact-config.sample.php を参照。
 */

const FORM_PAGE = 'contact.html';

function back(string $query = ''): void
{
    header('Location: ' . FORM_PAGE . ($query !== '' ? '?' . $query : ''));
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    back();
}

mb_internal_encoding('UTF-8');

// 1行の項目: 前後の空白と改行を取り除き、長さを切りそろえる(フォームの maxlength と同じ)
function posted(string $key, int $max): string
{
    $v = $_POST[$key] ?? '';
    $v = is_string($v) ? $v : '';
    $v = trim(str_replace(["\r", "\n", "\0"], ' ', $v));
    return mb_substr($v, 0, $max);
}

// --- スパム対策(ハニーポット): 人間には非表示の website に入力があれば無視 ---
if (posted('website', 200) !== '') {
    back('done=1');
}

$topicCodes = [
    'product' => '製品について(サイズ・仕様・使い方)',
    'fit'     => '適合について(車種に合うタイヤ)',
    'buy'     => 'ご購入・取扱店について',
    'trouble' => 'ご購入済み商品の不具合・返品交換について',
    'dealer'  => '販売店として取り扱いたい',
    'other'   => '取材・その他',
];

$topic   = posted('topic', 20);
$name    = posted('name', 60);
$company = posted('company', 80);
$email   = posted('email', 120);
$tel     = posted('tel', 20);
$bike    = posted('bike', 80);
$product = posted('product', 80);
$agree   = posted('agree', 5);
// 本文は改行を残す
$message = $_POST['message'] ?? '';
$message = is_string($message) ? $message : '';
$message = mb_substr(trim(str_replace(["\r\n", "\r", "\0"], ["\n", "\n", ''], $message)), 0, 2000);

$errors = [];
if (!isset($topicCodes[$topic])) {
    $errors[] = 'topic';
}
if ($name === '') {
    $errors[] = 'name';
}
if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    $errors[] = 'email';
}
if (mb_strlen($message) < 10) {
    $errors[] = 'message';
}
if ($agree !== 'on' && $agree !== '1') {
    $errors[] = 'agree';
}
// 適合の相談は車種必須
if ($topic === 'fit' && $bike === '') {
    $errors[] = 'bike';
}

if (!empty($errors)) {
    back('error=input');
}

// --- 設定(受信先・差出人)。無い・不備のときは送らずにエラーを返す ---
$configFile = __DIR__ . '/contact-config.php';
$config = is_file($configFile) ? require $configFile : null;
$to       = is_array($config) ? (string)($config['to'] ?? '') : '';
$from     = is_array($config) ? (string)($config['from'] ?? '') : '';
$envelope = is_array($config) ? (string)($config['envelope'] ?? $from) : '';
if (!filter_var($to, FILTER_VALIDATE_EMAIL) || !filter_var($from, FILTER_VALIDATE_EMAIL) || !filter_var($envelope, FILTER_VALIDATE_EMAIL)) {
    error_log('TIMSUN contact.php: contact-config.php が無いか、to / from / envelope が正しくありません');
    back('error=send');
}

$topicLabel = $topicCodes[$topic];

$subject = '【TIMSUN JAPAN】お問い合わせ(' . $topicLabel . ')';
$body = implode("\n", [
    'TIMSUN JAPAN サイトのお問い合わせフォームより送信されました。',
    '',
    'お問い合わせ種別: ' . $topicLabel,
    'お名前: ' . $name,
    '会社名・店舗名: ' . ($company !== '' ? $company : '-'),
    'メールアドレス: ' . $email,
    '電話番号: ' . ($tel !== '' ? $tel : '-'),
    '車種: ' . ($bike !== '' ? $bike : '-'),
    '製品名・サイズ: ' . ($product !== '' ? $product : '-'),
    '',
    '── お問い合わせ内容 ──',
    $message,
    '',
    '---',
    '送信日時: ' . date('Y-m-d H:i:s'),
    '送信元IP: ' . ($_SERVER['REMOTE_ADDR'] ?? '-'),
    'UA: ' . mb_substr((string)($_SERVER['HTTP_USER_AGENT'] ?? '-'), 0, 300),
]);

/*
 * 差出人(From)とエンベロープ送信者(Return-Path)は設定ファイルの from / envelope。
 * 差出人のドメインには SPF を入れ、エンベロープ送信者はサーバーに存在するアドレスにすること
 * (SHAD JAPAN の contact.php と同じ注意。手順は SHAD の導入手順書を参照)。
 */
$headers = [
    'From: TIMSUN JAPAN <' . $from . '>',
    'Reply-To: ' . $email,
    'Content-Type: text/plain; charset=UTF-8',
];

$sent = false;
if (function_exists('mb_send_mail')) {
    $sent = mb_send_mail($to, $subject, $body, implode("\r\n", $headers), '-f' . $envelope);
} else {
    $sent = mail($to, $subject, $body, implode("\r\n", $headers), '-f' . $envelope);
}

// 送信記録(公開領域の外 /home/<アカウント>/timsun_contact.log)。届かないときの切り分け用:
// ここに OK が残っていれば PHP からサーバーのメール送信には渡っている(=その先の迷惑判定・DNS の問題)
if (preg_match('#^(/home/[^/]+)/#', __DIR__, $m)) {
    $maskedEmail = preg_replace('/^(.).*(@.*)$/u', '$1***$2', $email);
    @file_put_contents(
        $m[1] . '/timsun_contact.log',
        date('Y-m-d H:i:s') . "\t" . ($sent ? 'OK' : 'NG') . "\t" . $topic . "\t" . $maskedEmail . "\n",
        FILE_APPEND | LOCK_EX
    );
}

// 送信成功時だけ目印を付ける(アクセス解析のキーイベント判定用。sent=1 はメール送信成功、topic は種別コードのみ=個人情報は含めない)
// ※ハニーポットで弾いたスパムは done=1 に送るので、計測には入らない
back($sent ? 'sent=1&topic=' . rawurlencode($topic) : 'error=send');
