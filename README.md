# グランドバトル用戦力分析

[公開版を開く](https://neo48478-collab.github.io/grand-battle-analysis/) ／ 使い方・注意事項は画面下の「？ ヘルプ」を参照してください。非公式の日本ワールド向けツールです。

## データと運用

- [MM Tools](https://yassy0413.github.io/mm-tools/) の参照する全地域の戦力上位1万位表から日本分を抽出します。各ワールド上位50人に限定せず、グループ内総戦力48位までのギルドに照合できた人数を表示します。日本だけの上位1万名ではありません。
- [Maintenance Mori](https://mentemori.icu/) のグループ・ギルド・プレイヤーの公開情報を利用。名前とワールドで一意に照合できる場合に所属・戦力を更新します。レジェンドはグループ別の編成をIDで照合し、代替のバトル編成とは区別します。順位表の基準日、戦力と編成の更新日時は別です。
- GitHub Actions の Update upstream data が日本時間 00:15、06:15、12:15、18:15 に実行予定。実行や公開に遅れが生じることがあります。欠落や時刻の逆行などを検知した場合は更新を中止します。成功後に Deploy to GitHub Pages で再公開します。提供元の更新頻度とは別です。
- ブラウザーからホーム画面に追加したAndroid版はWeb版と共通です。iPhoneはWeb版を使用してください。テスト用APKは画面を内蔵し、起動時に公開データを確認します。画面の変更には新しいAPKが必要です。

## 開発

Node.js 24 で `npm ci` → `npm test` → `npm run dev`。全件取得は `npm run collect`、公開用は `npm run build`。Androidは `npm run android:sync` の後、Android SDKとJava 21でビルドします。

## 変更履歴

- 2027-01-02 v2.0.0：配色とギルド別人数、上位1万位表、編成の区別、更新日時・1日4回の収集、Android追加案内を改訂。
