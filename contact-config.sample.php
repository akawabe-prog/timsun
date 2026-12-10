<?php
/*
 * お問い合わせフォーム(contact.php)の設定の見本。
 * 使い方: このファイルを contact-config.php という名前でコピーし、本番サーバーの contact.php と同じ場所に置く。
 * contact-config.php は公開リポジトリに入れない(.gitignore 済み)。受信先のアドレスを外に出さないため。
 */
return [
    // 問い合わせの受信先
    'to' => 'inquiry@example.jp',
    // 差出人(From)。サイトのドメインのアドレスにし、そのドメインの DNS に SPF を入れておく
    'from' => 'noreply@example.jp',
    // エンベロープ送信者(Return-Path)。サーバーに実在するアドレス。from と同じでよければこの行は消してよい
    'envelope' => 'noreply@example.jp',
];
