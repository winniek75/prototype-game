# Questverse — Stage 1 プロトタイプ

**クエストバース 第一幕「水の物語」プレイアブルプロトタイプ v0.1**

みつけて、そだてて、ひろげよう! / 君の島から、はじまる。

Act 1 Storyboard v1.0(S1〜S15、最初の60分)を Phaser3 + TypeScript で実装したもの。
紙の画コンテで検証できなかった「操作の手触り」「時間感覚」「選択肢の出方」を実機で確かめるためのプロトタイプ。

---

## 動かし方

```bash
npm install
npm run dev
```

→ ブラウザで http://localhost:5173 を開く

本番ビルド:

```bash
npm run build   # dist/ に出力
npm run preview
```

Vercel にそのままデプロイ可(フレームワーク: Vite を自動検出)。

## 操作

| 操作 | キー |
|---|---|
| あるく | 矢印キー / WASD |
| しらべる | E(近づくと「E: ○○」が出る) |
| テキストを送る | クリック / Space / Enter |
| 選択肢 | ↑↓ + Enter、またはクリック |
| Log を開く | 左上の 📖 Log ボタン |
| 時間速度 | 右上の ⏩ ボタン(x1 / x4、検証用) |

## プレイの流れ(ネタバレ)

1. 浜辺で目覚める(のどが からから)
2. 潮だまりの水を飲む → **失敗A**(海水)→ Log に ★ の問い
3. 椰子の実 → 水を得る、殻=うつわ
4. 貝がら、流木(棒)
5. **殻に海水を入れて平岩に置く**(実験の種蒔き)
6. 岩場で乾草・火打ち石 → 岩陰で火起こし(3回失敗してから着火)
7. 夜、火のそばで「ねむる」→ **夜越え達成** ⭐
8. 2日目朝 → 殻に白い結晶 → **塩の発見** → ★「ほどけた!」演出
9. 空が暗くなる → **雨**(4択の優先順位判断)→ 焚き火が消え「はい(灰)」が残る
10. つづく ―― Stage 2「あおいの しま」

火なしで深夜(23:00)を迎えると失敗B(寒い夜)ルート。死なない、最大ペナルティは「つかれた朝」。

## このプロトタイプで検証すること

- [ ] 60分の感情曲線(失敗→学び→成功→山場→報酬)が実機で成立するか
- [ ] ゲージなし・チュートリアルなしで迷わず遊べるか
- [ ] 選択肢パネルの出方・テンポ
- [ ] Log(時系列 / ★ふしぎ)を開きたくなるか
- [ ] 「ほどけた!」演出の気持ちよさ
- [ ] 1日=実25分(x1速度)の時間感覚

## 意図的にやっていないこと

- 最終アート(全テクスチャはコード生成のプレースホルダー。最終は「あつ森的テイスト+寓話絵本」方針)
- サウンド・BGM(PlayerCharacter Spec v1.1 §7.3 の通り、声・効果音は保留中)
- 年齢別3モード(ひらがなモードのみ実装。ふりがな/漢字は `age_mode_text` 構造で将来対応)
- おぼえぎ(Stage 1 では未植樹。Log Spec v1.0 準拠)
- セーブ(ローカル保存は次イテレーション)

## 構成

```
src/
  main.ts              Phaser 設定
  state.ts             ゲーム状態・Log データ構造・イベントバス
  scenes/
    BootScene.ts       プレースホルダーテクスチャ生成
    WorldScene.ts      島・移動・IP・S1〜S15 フロー
    UIScene.ts         地の文・選択肢・Log UI・通知
DESIGN_MAPPING.md      画コンテ⇔実装の対応表
```

## GitHub へ上げる(winniek75)

このフォルダは git 初期化・コミット済み。GitHub 上で空リポジトリ `questverse-prototype` を作成してから:

```bash
git remote add origin https://github.com/winniek75/questverse-prototype.git
git branch -M main
git push -u origin main
```

(または `gh repo create winniek75/questverse-prototype --private --source=. --push` 一発でも可)

---

合同会社LEAPxWISE / Questverse Project
