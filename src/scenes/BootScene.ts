/**
 * BootScene — 外部アセットなしで全テクスチャをコード生成する。
 * プロトタイプ段階のプレースホルダー。
 * 最終アートは「あつ森的テイスト+ヨーロッパ寓話絵本」方針(Storyboard v1.0 §6)。
 * パレットは手描き水彩系の柔らかいパステルを意識。
 */

import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  create() {
    const g = this.add.graphics();

    // ── 砂(浜辺タイル)
    g.fillStyle(0xf0dfb8).fillRect(0, 0, 64, 64);
    g.fillStyle(0xe8d4a6);
    for (let i = 0; i < 14; i++) {
      g.fillCircle(Math.random() * 64, Math.random() * 64, 1.5);
    }
    g.generateTexture('sand', 64, 64);
    g.clear();

    // ── 海タイル
    g.fillStyle(0x8fcbd8).fillRect(0, 0, 64, 64);
    g.lineStyle(2, 0xb8e2ea, 0.7);
    g.beginPath();
    g.moveTo(0, 20).lineTo(20, 16).lineTo(40, 22).lineTo(64, 18);
    g.moveTo(0, 48).lineTo(24, 44).lineTo(44, 50).lineTo(64, 46);
    g.strokePath();
    g.generateTexture('sea', 64, 64);
    g.clear();

    // ── 草地(森の縁)
    g.fillStyle(0x9dc78a).fillRect(0, 0, 64, 64);
    g.fillStyle(0x8bb877);
    for (let i = 0; i < 10; i++) {
      g.fillCircle(Math.random() * 64, Math.random() * 64, 2);
    }
    g.generateTexture('grassland', 64, 64);
    g.clear();

    // ── 深い森タイル(進入不可・気配ゾーン)
    g.fillStyle(0x5c8a5e).fillRect(0, 0, 64, 64);
    g.fillStyle(0x4d7850);
    for (let i = 0; i < 8; i++) {
      g.fillCircle(Math.random() * 64, Math.random() * 64, 6);
    }
    g.generateTexture('forest', 64, 64);
    g.clear();

    // ── プレイヤー(後ろ姿・顔最小化 = PlayerCharacter Spec v1.1 準拠)
    // 中性寄り・ベスト+パンツの冒険者風
    g.fillStyle(0x6b5844).fillCircle(16, 8, 7); // 髪(短め)
    g.fillStyle(0xf2cfa8).fillRect(12, 12, 8, 4); // 首
    g.fillStyle(0x7d9e78).fillRoundedRect(8, 15, 16, 14, 3); // ベスト
    g.fillStyle(0xa8875f).fillRect(10, 29, 5, 9); // 脚
    g.fillStyle(0xa8875f).fillRect(17, 29, 5, 9);
    g.generateTexture('player', 32, 40);
    g.clear();

    // ── 椰子の木
    g.fillStyle(0xa8875f).fillRoundedRect(26, 40, 12, 60, 4); // 幹
    g.fillStyle(0x7fae6a);
    g.fillEllipse(32, 30, 60, 22);
    g.fillEllipse(14, 22, 40, 16);
    g.fillEllipse(50, 22, 40, 16);
    g.fillStyle(0x8a6b3f).fillCircle(28, 40, 6).fillCircle(38, 42, 6); // 実
    g.generateTexture('palm', 64, 100);
    g.clear();

    // ── 椰子の実(落下・アイテム)
    g.fillStyle(0x8a6b3f).fillCircle(12, 12, 11);
    g.fillStyle(0x9d7c4c).fillCircle(9, 9, 4);
    g.generateTexture('coconut', 24, 24);
    g.clear();

    // ── 潮だまり(海水)
    g.fillStyle(0x9e9583).fillEllipse(40, 26, 78, 46); // 岩のくぼみ
    g.fillStyle(0xa7d8e2).fillEllipse(40, 26, 58, 30); // 水
    g.fillStyle(0xd9f1f6, 0.8).fillEllipse(32, 20, 16, 8); // きらめき
    g.generateTexture('tidepool', 80, 52);
    g.clear();

    // ── 貝とカニ
    g.fillStyle(0xead9c8).fillEllipse(14, 16, 22, 16);
    g.lineStyle(1, 0xc9b39c);
    g.beginPath();
    g.moveTo(14, 8).lineTo(6, 20);
    g.moveTo(14, 8).lineTo(14, 22);
    g.moveTo(14, 8).lineTo(22, 20);
    g.strokePath();
    g.fillStyle(0xe08a6d).fillCircle(34, 18, 7); // カニ
    g.fillCircle(28, 12, 2).fillCircle(40, 12, 2);
    g.generateTexture('shells', 48, 28);
    g.clear();

    // ── 流木
    g.fillStyle(0xb59a74).fillRoundedRect(0, 8, 60, 10, 5);
    g.fillStyle(0xa5895f).fillRoundedRect(38, 4, 20, 8, 4);
    g.generateTexture('driftwood', 60, 24);
    g.clear();

    // ── 乾いた草
    g.lineStyle(2, 0xd8c274);
    for (let i = 0; i < 7; i++) {
      const x = 4 + i * 4;
      g.beginPath();
      g.moveTo(x, 26).lineTo(x + (i % 2 === 0 ? -3 : 3), 6);
      g.strokePath();
    }
    g.generateTexture('drygrass', 36, 28);
    g.clear();

    // ── 火打ち石
    g.fillStyle(0x8d93a1).fillTriangle(4, 20, 14, 4, 24, 20);
    g.fillStyle(0xc7ccd6).fillTriangle(10, 16, 14, 8, 18, 16);
    g.generateTexture('flint', 28, 24);
    g.clear();

    // ── 岩陰(寝床)
    g.fillStyle(0x9e9583);
    g.fillEllipse(50, 44, 96, 44);
    g.fillEllipse(24, 30, 44, 40);
    g.fillEllipse(76, 32, 48, 44);
    g.fillStyle(0x877e6d).fillEllipse(50, 50, 60, 20); // 影=くぼみ
    g.generateTexture('rockshelter', 100, 64);
    g.clear();

    // ── 焚き火
    g.fillStyle(0x8a6b3f).fillRect(6, 26, 24, 5);
    g.fillStyle(0x9d7c4c).fillRect(10, 22, 20, 5);
    g.fillStyle(0xf2a65a).fillTriangle(18, 2, 8, 24, 28, 24);
    g.fillStyle(0xf6c453).fillTriangle(18, 8, 12, 24, 24, 24);
    g.generateTexture('campfire', 36, 32);
    g.clear();

    // ── 消えた焚き火(灰)
    g.fillStyle(0x8a6b3f).fillRect(6, 26, 24, 5);
    g.fillStyle(0xb9b4ab).fillEllipse(18, 24, 22, 10); // 灰
    g.generateTexture('campfire-out', 36, 32);
    g.clear();

    // ── 足跡(砂の上・IP-06)
    g.fillStyle(0xd6c295);
    for (let i = 0; i < 4; i++) {
      g.fillEllipse(8 + i * 14, 24 - i * 6, 8, 12);
    }
    g.generateTexture('footprints', 64, 32);
    g.clear();

    // ── 見晴台(小さな高台・IP-17)
    g.fillStyle(0xb0a68f).fillTriangle(0, 60, 40, 0, 80, 60);
    g.fillStyle(0x9dc78a).fillTriangle(14, 60, 40, 16, 66, 60);
    g.generateTexture('lookout', 80, 60);
    g.clear();

    // ── 大葉(雨水受け・IP-20)
    g.fillStyle(0x6fae7c).fillEllipse(20, 16, 36, 24);
    g.lineStyle(1, 0x5c9a68);
    g.beginPath();
    g.moveTo(4, 16).lineTo(36, 16);
    g.strokePath();
    g.generateTexture('bigleaf', 40, 32);
    g.clear();

    // ── 白い点(塩・パーティクル用)
    g.fillStyle(0xffffff).fillCircle(3, 3, 3);
    g.generateTexture('dot', 6, 6);
    g.destroy();

    this.scene.start('world');
    this.scene.launch('ui');
  }
}
