# PROJECT EARTH RECLAIM v0.1

ブラウザで動作する、スマートフォン・PC対応の3D FPSプロトタイプです。
GitHub Pagesでの公開を想定しています。

## v0.1で実装した内容
- タイトル画面と簡易ストーリー
- 3D訓練施設マップ
- 一人称視点
- PC操作（WASD / マウス / 左クリック / Space / Shift）
- スマートフォン操作（左ジョイスティック / 右側ドラッグ視点 / EMP / ジャンプ）
- EMP波動による前方範囲攻撃
- 機械敵5体（うち1体は耐久力が高い）
- 敵の接近・攻撃AI
- 耐久値・EMPエネルギー
- 敵無効化によるクレジット獲得
- EMP出力・範囲・エネルギー容量のショップ強化
- localStorageによるクレジットと強化状態の保存
- ミッション成功・失敗判定

## 起動方法
1. ZIPを展開する。
2. `index.html` をブラウザで開くか、GitHub Pagesへアップロードする。
3. Three.jsはjsDelivr CDNから読み込みます。初回ロード時はインターネット接続が必要です。

ローカルで直接開いた場合、ブラウザによってES Modulesの制約があるため、VS CodeのLive ServerなどのローカルHTTPサーバーを推奨します。

## GitHub Pagesで公開
1. GitHubで新しいPublicリポジトリを作成。
2. ZIPを展開し、中身（`index.html`, `css`, `js`, `models`, `textures`）をリポジトリ直下へアップロード。
3. Settings → Pages → Deploy from a branch → `main` / `/ (root)` を選択。
4. 保存後、表示されたPages URLへアクセス。

## ファイル構成
```text
PROJECT-EARTH-RECLAIM/
├── index.html
├── README.md
├── css/
│   └── style.css
├── js/
│   ├── main.js
│   └── game.js
├── models/
│   ├── enemies/
│   └── environment/
└── textures/
```

## v0.1の制限・次の開発候補
- 現在の敵と建物はプリミティブ形状による仮モデルです。`models/`からGLBを読み込む仕組みは次段階で追加します。
- ミッションは訓練施設の1ステージです。
- マップの遮蔽物との衝突判定、複数ステージ、ボス、サウンド、詳細なアニメーションは未実装です。
- スマートフォンではブラウザや端末の性能に合わせて描画負荷を抑えます。
