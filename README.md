# NIGHT STREET  /  LAST TRAIN

v0.8.0　冷却プラントの上層ルート　／　2026-12-13　公開版

[PC・通常ブラウザで遊ぶ](https://wedgew00d.github.io/night-street-last-train/)　／　[LINE で共有する](https://wedgew00d.github.io/night-street-last-train/?openExternalBrowser=1)

雨の七番街から高架線を経由し、終着ゲートの番人を倒して EXIT へ。1ステージの横スクロールアクションです。画面左上の数字は通過区画とタイム。途中4か所の青い矢印で再開地点を更新し、体力が全回復します。

![冷却ファンの前を加速する搬送台](comparison/frames/b2.webp)

## v0.8.0 の新しいルートを試す

1. 上のリンクからゲームを開きます。オフラインで遊ぶ場合は、ソース版の `index.html` またはビルドした単体版の `Night-Street-Last-Train-v080.html` を WebGL 2 対応のブラウザで開きます。
2. Esc または右上の一時停止から「冷却プラントから練習」を選ぶと、第2チェックポイントから始まります。最初から走る場合は、高架線を抜けた先です。
3. D を2度押しして2回目を保持。黄色い矢印で右クリックして段差を上がり、青緑の UPPER ↗ の下でもう一度ダッシュジャンプ。左クリックで巡回機を斬りながら、次の矢印で搬送台に乗ります。タッチでは DASH をタップしてすぐ JUMP、攻撃は「斬」です。
4. 搬送台の先端から次の足場へ跳ぶか、乗ったまま接続を待ちます。最後の矢印で4つ目の足場に着地するとチャイムが鳴り、出口で「上層突破」と区間タイムが出ます。落ちても下段からそのまま先へ進めます。

[冷却プラントから練習する](https://wedgew00d.github.io/night-street-last-train/?practice=plant)　／　[練習用リンクを LINE で共有する](https://wedgew00d.github.io/night-street-last-train/?practice=plant&openExternalBrowser=1)

練習中は本編のベストを更新しません。ポーズの「プラント練習をやり直す」で再挑戦、「最初から」で本編に戻ります。練習を始めると、それまでの走行は終了します。

## 主人公と演出を見比べる

| 変更するもの | PC | ポーズ画面 | 選択肢 |
|---|---|---|---|
| キャラの描画 | B | キャラ描画 | 精細 v0.7 ／ ドット v0.6 |
| 残像の間隔と数 | T | 残像 | 密着 8体 ／ 短め 4体 ／ 前回 4体 |
| ダッシュの表現 | G | ダッシュ | 残像 ／ 光跡 |
| アクションの演出 | V | アクション演出 | 精細 v0.6+ ／ ドット v0.5 |
| 斬撃の外周、飛沫、命中の光片など | N | 追加エフェクト | ON ／ OFF |
| 操作するキャラ | H | 操作キャラ | 主人公 ／ フードの男 |

初めて遊ぶときは女性が旧ドット版、フードの男が精細版です。ダッシュは「密着 8体」が標準です。女性で B を押すと目元を髪で隠した精細版になります。H でキャラを切り替えても、2人の描画設定は別々に保たれます。

B はキャラ別、T・G・V・N と演出の個別4項目は共通で保存します。保存済みの設定を優先し、以前の共通設定も読み込みます。端末、URL、ファイルの場所を変えると設定が引き継がれないことがあります。操作キャラそのものは保存しません。

## 残像の近さを試す

右にダッシュしながら T を押すと、先頭が本体と重なる「密着 8体」と「短め 4体」、v0.7.2 の間隔の「前回 4体」を順に試せます。右上のポーズ画面でも「残像」を押して切り替えられます。設定が無効になっているときは、演出全体とダッシュ演出を有効にし、V で精細、G で残像を選びます。キャラの描画はドットと精細のどちらでも構いません。

## 試し方

1. 最初は右にダッシュして、少し走ったらジャンプ。ポニーテールと踏み切った脚の形まで残ります。着地後は右へダッシュしながら斬ってください。振り終わりが路面に届くと光の弧が曲がり、そこから水が跳ねます。敵に当たると、ヒットストップ中にも火花と破片が飛びます。
2. 左クリックか「斬」を約0.75秒押し、輪が集まったら離すと溜め斬りです。ジャンプ中に斬ると縦に大きく振ります。H キーかポーズ画面でフードの男に替えると、ダッシュ斬りが直線の突きになります。
3. 最初のチェックポイントを越えて高架に入ると、後方から4両編成の最終列車が接近します。高架内のポーズ画面で「列車をもう一度」を選ぶと、プレイヤーや敵の状態を保って列車を再通過させられます。

音は最初の操作で有効になります。音楽は初期状態でオフです。

### 演出を見比べる

- G かポーズ画面の「ダッシュ」で残像と v0.7.1 の光跡を切り替えます。斬撃はそのままです。V で旧ドット演出を選んでいる間や「ダッシュ演出・水しぶき」を切っている間は G の選択は休止します。
- N か「追加エフェクト」で斬撃の外周、光片、命中の火花などを切り替えます。光跡モードではダッシュ後方の帯も対象です。残像の数や色は N では変化しません。
- PC は V、タッチは右上の一時停止から「アクション演出」で精細と旧ドットの演出を切り替えます。P は演出全体の切り替えです。
- 精細演出では「セイバーの軌跡・溜め」「ダッシュ演出・水しぶき」「命中・撃破の火花」「衝撃波の屈折」を個別に設定できます。V で旧版を選んでもこれらの選択は記憶されます。
- 描画解像度は PC が精細 3×、タッチが標準 2×です。重いときは「描画」ボタンで軽量 1× を選べます。この解像度は再読み込みで初期値に戻ります。
- `Night-Street-Compare-v080.html` で冷却プラントの6地点を比較できます。右は上層、左は下段。左上の「下段」を押すと v0.7.3 の同じ地点に切り替わります。境界をドラッグして確認できます。

## バージョンと資料

[前回の公開版 v0.7.3](https://github.com/wedgew00d/night-street-last-train/tree/release/v0.7.3) から操作とキャラの初期設定を引き継ぎました。各版の経緯は以下の制作記録と、[ブランチ一覧](https://github.com/wedgew00d/night-street-last-train/branches) から参照できます。

| 版 | 確認できる内容 |
|---|---|
| [元の NIGHT STREET v0.2.9](https://github.com/wedgew00d/night-street/tree/df745b13765fd9dc901e15be440e760b1daa3654) | 操作、キャラクター、判定の基準 |
| [LAST TRAIN v0.3.0](history/v030.md) | 連続ダッシュとセイバーを軸に再構成したコース |
| [LAST TRAIN v0.4.0](history/v040.md) | ネオン、雨、観覧車、冷却塔の描画改訂と画質設定 |
| [LAST TRAIN v0.5.0](history/v050.md) | 最終列車、橋脚の影、動く光と反射、走行音、検証方法 |
| [LAST TRAIN v0.6.0](history/v060.md) | 斬撃と溜め、ダッシュの後流、火花、局所的な屈折、描画負荷の検証 |
| [LAST TRAIN v0.7.0](history/v070.md) | キャラの材質、髪と裾、手元の描写、旧版との比較 |
| [LAST TRAIN v0.7.1](history/v071.md) | 女性の横顔と上着、攻撃とダッシュの周辺描写、キャラ別の設定保存 |
| [LAST TRAIN v0.7.2](history/v072.md) | 旧ドットの初期設定、前髪と目元、ポーズを残すダッシュ |
| [LAST TRAIN v0.7.3](history/v073.md) | 最初の残像を本体に重ねる調整と間隔の切り替え |
| [LAST TRAIN v0.8.0](NOTES.md) | 冷却プラントの上層、搬送台、冷却ファンの連動、練習と区間計測 |

## 起動と操作

同梱の index.html または配布用の単体 HTML を WebGL 2 が使えるブラウザで開きます。通信、サーバー、インストールは不要です。スマホは横持ちを推奨します。アプリのファイルプレビューで HTML ソースが出る場合、ファイルをダウンロードしてブラウザで開いてください。Android のファイル管理アプリによってはローカル HTML を直接ブラウザに渡せないことがあります。

| 操作 | PC | タッチ | 標準パッド |
|---|---|---|---|
| 移動 | A / D または左右 | 左側でスライド | 左スティック、十字キー |
| 連続ダッシュ | 同方向を2度押しして2回目を保持 | DASH を押し続ける | ダッシュを繰り返し入力 |
| ダッシュ | Shift / C / L | DASH を1回 | ○ / R1 / R2 |
| ジャンプ・壁蹴り | 右クリック / Space / K / X | JUMP | × |
| 空中ダッシュ | 空中で右クリック、またはダッシュ | 空中で DASH | 空中でダッシュ |
| セイバー | 左クリック / J / Z | 斬 | □ |
| 調べる | E / W / ↑ / F | 調、または案内を直接タップ | △ / 十字キー上 |
| 設定・ポーズ | Esc または右上の一時停止 | 右上の一時停止 | 画面の一時停止ボタンを使用 |

- 段差の手前にある黄色い矢印を目印に、ダッシュ中にジャンプ。タッチでは DASH を離してすぐ JUMP を押せます。跳ぶ高さは押し時間で変化します。
- 地上で斬撃を連続入力すると三段。ダッシュ中に斬ると前進しながら攻撃。溜めは45ステップで完了し、離すと発動します。敵弾もセイバーで消せます。
- 小型機はダッシュ斬りで一掃。重装機には溜め斬りが有効です。番人の突進は予告を見て跳び越えるか、発動前にひるませてください。
- 2.5秒以内の連続撃破でチェインが伸びます。敵へのヒットと弾の切断で猶予が戻り、被弾するとリセットされます。タイムは操作開始からゴールまでのゲーム内経過で、ヒットストップと死亡待ちを含みます。ポーズと端末閲覧中は進みません。
- H で主人公とフードの男を切替。判定は共通です。M で音楽、P で演出、U で撮影用に HUD を切り替えます。U はキーボード用です。音楽の初期設定はオフです。
- ベストタイムと音量は保存できる場合のみブラウザ内に記録します。ローカルファイルの場所や開くアプリを変えると記録が分かれる場合があります。

## 元版から v0.3.0 までの変更

基準は [wedgew00d/night-street v0.2.9](https://github.com/wedgew00d/night-street/tree/df745b13765fd9dc901e15be440e760b1daa3654) です。元版を変更せず別フォルダに作成しました。元版へのコミットや Pages の設定変更は行っていません。描画ライブラリ three.js r128 と通信ポートレート4枚は元版の同梱物を継承しています。

- v0.3.0 では元版から js/sim.js と js/hero.js をそのまま使用。v0.7.0 では hero.js の描画部分に精細版の呼び出しを追加。js/main.js 内の入力処理も同一です。初期位置、BAR 前の制御盤、補給機、張り紙を引き継ぎ、その先をアクション用に再設計しました。元版の自由散策用の全オブジェクトや台詞は引き継いでいません。
- 変更対象は舞台、敵の構成と耐久、光、蒸気、UI、演出、ステージ進行。操作の体感は端末のフレーム時間にも依存します。
- バランスと描画の検証方法は [制作ノート](NOTES.md) にあります。

## ビルドとテスト

リポジトリのルートで実行します。単体版の作成は Python 3 の標準ライブラリだけで完結します。比較用の画像も同梱済みです。

```sh
python3 tools/build.py
python3 tools/build_compare.py
node test/play.cjs
node test/skyway.cjs
python3 test/plant.py Night-Street-Last-Train-v080.html
node test/rail.cjs
node test/action.cjs
node test/echo.cjs
node test/costume.cjs
python3 test/modes.py Night-Street-Last-Train-v080.html
python3 test/preferences.py Night-Street-Last-Train-v080.html
python3 test/action.py Night-Street-Last-Train-v080.html
python3 test/browser.py Night-Street-Last-Train-v080.html
python3 test/render.py Night-Street-Last-Train-v080.html
python3 test/passage.py Night-Street-Last-Train-v080.html
python3 test/compare.py Night-Street-Compare-v080.html
```

ブラウザ試験には Python の Playwright と Chromium を使います。自動検出できない場合は環境変数 BROWSER に Chromium の絶対パスを設定してください。ゲームを遊ぶときに Python や Node.js は不要です。

比較画像を再撮影する場合は、[v0.7.3](https://github.com/wedgew00d/night-street-last-train/tree/release/v0.7.3) の単体 HTML も用意してください。任意の互換性テストには、[v0.7.1](https://github.com/wedgew00d/night-street-last-train/tree/1fed0fd59b2a2e20b0b95d8faa0365dbf79f8740) と [v0.7.2](https://github.com/wedgew00d/night-street-last-train/tree/8ca38673e17bb421de2e79fa9d69b006404b0990) および [v0.6.0](https://github.com/wedgew00d/night-street-last-train/tree/3b28673a1ce7c2da9786b3b499e5e9397bdc5f8c) の単体 HTML を使います。

```sh
python3 test/modes.py Night-Street-Last-Train-v080.html ../Night-Street-Last-Train-v060.html ../Night-Street-Last-Train-v071.html ../Night-Street-Last-Train-v072.html
python3 tools/capture.py Night-Street-Last-Train-v080.html ../Night-Street-Last-Train-v073.html
python3 tools/build_compare.py
```
