/**
 * WorldScene v0.3 — 中央の島(第一幕)
 *
 * v0.3 の変更:
 *  - 背景を「チル&ポップ」に統一: 丸い島、やわらかい海、さざなみ、木・花・小石のデコレーション
 *  - 世界に散らばるアイテムを自由に拾える(えだ・くさ・かいがら・きのみ・はっぱ・いし など)
 *  - インベントリバー(UIScene)からアイテムを「つかう」→ 物語が進む
 *      やしのみ → わって のむ(うつわ入手)
 *      からのうつわ → 潮だまりで くむ → うみみずのうつわ
 *      うみみずのうつわ → たいらな いわに おく(実験の種蒔き)
 *      くさ+ひうちいし → 岩陰で ひを おこす(くさ消費)
 *
 * 物語フロー(S1〜S15)・Log・★ふしぎは v0.1〜0.2 と同じ。
 */

import Phaser from 'phaser';
import { G, bus } from '../state';
import { ITEMS } from '../items';
import { UIScene, ChoiceOption } from './UIScene';

const WORLD_W = 1800;
const WORLD_H = 1240;
const CX = 900; // 島の中心
const CY = 620;
const RX = 620; // 島の半径
const RY = 460;
const FONT = '"Hiragino Maru Gothic ProN", "BIZ UDGothic", "Yu Gothic", sans-serif';

interface Poi {
  id: string;
  x: number;
  y: number;
  label: string;
  radius: number;
  active: () => boolean;
  onInteract: () => Promise<void>;
}

/** 拾えるアイテムの配置定義 */
interface PickupDef {
  item: string;
  x: number;
  y: number;
  texture: string;
  scale?: number;
}

export class WorldScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<string, Phaser.Input.Keyboard.Key>;
  private pois: Poi[] = [];
  private promptC!: Phaser.GameObjects.Container;
  private promptText!: Phaser.GameObjects.Text;
  private promptBg!: Phaser.GameObjects.Graphics;
  private promptLabel = '';
  private nearPoi: Poi | null = null;
  private tint!: Phaser.GameObjects.Rectangle;
  private rainGroup?: Phaser.GameObjects.Group;
  private campfireSprite?: Phaser.GameObjects.Image;
  private shellSparkle?: Phaser.GameObjects.Particles.ParticleEmitter;
  private experimentSprite?: Phaser.GameObjects.Image;

  private get ui(): UIScene {
    return this.scene.get('ui') as UIScene;
  }

  constructor() {
    super('world');
  }

  create() {
    G.reset();
    this.buildTerrain();
    this.buildPlayer();
    this.buildPois();
    this.buildPickups();
    this.buildOverlays();
    this.startClock();
    bus.removeAllListeners('use-item');
    bus.on('use-item', (id: string) => this.useItem(id));
    this.runOpening();
  }

  // ─────────────────────────────────────────
  // 地形: 丸い島(チル&ポップ)
  // ─────────────────────────────────────────
  private buildTerrain() {
    // 海(全面タイル)
    for (let y = 0; y < WORLD_H; y += 64) {
      for (let x = 0; x < WORLD_W; x += 64) {
        this.add.image(x + 32, y + 32, 'sea');
      }
    }

    const g = this.add.graphics().setDepth(1);
    // 浅瀬(島のまわりの明るい輪)
    g.fillStyle(0xb8e2ea, 0.9).fillEllipse(CX, CY, RX * 2 + 90, RY * 2 + 90);
    // 濡れた砂の縁
    g.fillStyle(0xe4cf9e, 1).fillEllipse(CX, CY, RX * 2 + 26, RY * 2 + 26);
    // 砂浜
    g.fillStyle(0xf3e2b8, 1).fillEllipse(CX, CY, RX * 2, RY * 2);
    // 内側の草地(まるく、少し東寄り)
    g.fillStyle(0xa9d494, 1).fillEllipse(CX + 130, CY - 10, 760, 580);
    g.fillStyle(0xb6dda2, 1).fillEllipse(CX + 60, CY - 60, 420, 320);

    // 草地の斑(濃淡でふかふか感)
    g.fillStyle(0x9cc986, 0.7);
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random();
      const x = CX + 130 + Math.cos(a) * 360 * r;
      const y = CY - 10 + Math.sin(a) * 270 * r;
      g.fillCircle(x, y, 6 + Math.random() * 10);
    }
    // 砂浜の貝がら模様
    g.fillStyle(0xe8d5a4, 0.8);
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2;
      const x = CX + Math.cos(a) * (RX - 90) * (0.75 + Math.random() * 0.25);
      const y = CY + Math.sin(a) * (RY - 90) * (0.75 + Math.random() * 0.25);
      g.fillCircle(x, y, 3 + Math.random() * 4);
    }

    // 小道(拠点をつなぐ砂の点々 — ぽこポケの道イメージ)
    const path: Array<[number, number]> = [
      [600, 620], [700, 380], [860, 460], [1000, 540],
      [1060, 700], [980, 860], [940, 980]
    ];
    const path2: Array<[number, number]> = [
      [600, 620], [500, 560], [470, 590]
    ];
    const drawPath = (pts: Array<[number, number]>) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[i + 1];
        const steps = Math.ceil(Phaser.Math.Distance.Between(x1, y1, x2, y2) / 26);
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const jx = (Math.random() - 0.5) * 8;
          const jy = (Math.random() - 0.5) * 8;
          g.fillStyle(0xecd9a8, 0.95).fillEllipse(
            x1 + (x2 - x1) * t + jx,
            y1 + (y2 - y1) * t + jy,
            22,
            14
          );
        }
      }
    };
    drawPath(path);
    drawPath(path2);

    // さざなみ(浜の縁で明滅する輪)
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.4;
      const wx = CX + Math.cos(a) * (RX + 55);
      const wy = CY + Math.sin(a) * (RY + 55);
      const w = this.add
        .image(wx, wy, 'wave')
        .setDepth(1)
        .setAlpha(0)
        .setScale(0.8)
        .setRotation(a + Math.PI / 2);
      this.tweens.add({
        targets: w,
        alpha: { from: 0, to: 0.8 },
        scale: 1.05,
        duration: 1500,
        delay: i * 420,
        yoyo: true,
        repeat: -1,
        hold: 300
      });
    }

    // 東側の森+島のあちこちに まるい木
    const forest: Array<[number, number]> = [
      [1370, 480], [1440, 560], [1350, 620], [1430, 700],
      [1330, 760], [1400, 830], [1280, 540], [1300, 850],
      // 草地の中にもぽつぽつ
      [880, 560], [1150, 440], [1060, 820], [790, 760], [1220, 640]
    ];
    forest.forEach(([x, y]) => {
      this.add.image(x, y + 30, 'shadow').setDepth(2);
      const t = this.add.image(x, y, 'tree').setDepth(y / 100 + 3);
      this.tweens.add({
        targets: t,
        angle: { from: -1.2, to: 1.2 },
        duration: 2400 + Math.random() * 1200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.InOut'
      });
    });

    // 柵つきの ちいさな畑(1枚目の菜園イメージ・眺めるだけの背景)
    const gx = 1100;
    const gy = 580;
    for (let i = 0; i < 3; i++) {
      this.add.image(gx - 48 + i * 48, gy - 44, 'fence').setDepth(3);
      this.add.image(gx - 48 + i * 48, gy + 44, 'fence').setDepth(4);
    }
    for (let r = 0; r < 2; r++) {
      this.add.image(gx, gy - 16 + r * 34, 'soil').setDepth(3).setScale(1.6, 1);
      for (let i = 0; i < 3; i++) {
        this.add.image(gx - 34 + i * 34, gy - 22 + r * 34, 'veggie').setDepth(4);
      }
    }

    // デコレーション: 花・小石・茂み(増量)
    const deco: Array<[string, number, number]> = [
      ['flower1', 980, 520], ['flower2', 1040, 560], ['flower1', 880, 480],
      ['flower2', 1120, 620], ['flower1', 1180, 700], ['flower2', 960, 700],
      ['flower1', 820, 640], ['flower2', 1080, 460],
      ['flower1', 920, 620], ['flower2', 860, 700], ['flower1', 1010, 760],
      ['flower2', 1140, 780], ['flower1', 1250, 700], ['flower2', 940, 440],
      ['flower1', 760, 560], ['flower2', 1200, 500], ['flower1', 1090, 720],
      ['pebble', 560, 620], ['pebble', 700, 880], ['pebble', 1220, 880],
      ['pebble', 480, 720], ['pebble', 640, 420], ['pebble', 560, 440],
      ['pebble', 760, 1000], ['pebble', 1120, 300],
      ['bush', 1160, 480], ['bush', 860, 760], ['bush', 1240, 760],
      ['bush', 940, 500], ['bush', 1050, 400], ['bush', 800, 460]
    ];
    deco.forEach(([key, x, y]) => this.add.image(x, y, key).setDepth(2));

    // ちょうちょ(草地をふわふわ)
    for (let i = 0; i < 3; i++) {
      const b = this.add
        .image(900 + Math.random() * 300, 500 + Math.random() * 250, 'butterfly')
        .setDepth(20);
      this.tweens.add({
        targets: b,
        scaleX: { from: 1, to: 0.3 },
        duration: 180,
        yoyo: true,
        repeat: -1
      });
      const flutter = () => {
        this.tweens.add({
          targets: b,
          x: 820 + Math.random() * 420,
          y: 440 + Math.random() * 340,
          duration: 2600 + Math.random() * 2000,
          ease: 'Sine.InOut',
          onComplete: flutter
        });
      };
      flutter();
    }

    // カニ(浜辺をのんびり横歩き)
    for (let i = 0; i < 2; i++) {
      const c = this.add
        .image(480 + Math.random() * 200, 760 + Math.random() * 140, 'crab')
        .setDepth(5);
      const scuttle = () => {
        this.tweens.add({
          targets: c,
          x: 420 + Math.random() * 320,
          y: 700 + Math.random() * 220,
          duration: 3000 + Math.random() * 2500,
          ease: 'Sine.InOut',
          delay: 800 + Math.random() * 1500,
          onComplete: scuttle
        });
      };
      scuttle();
    }

    this.physics.world.setBounds(CX - RX + 60, CY - RY + 60, RX * 2 - 120, RY * 2 - 120);
    this.cameras.main.setBounds(0, 0, WORLD_W, WORLD_H);
    // カメラを寄せて密度を上げる(ぽこポケ的な近さ)
    this.cameras.main.setZoom(1.45);
  }

  private buildPlayer() {
    this.player = this.physics.add.sprite(600, 620, 'player');
    this.player.setCollideWorldBounds(true).setDepth(10);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.wasd = this.input.keyboard!.addKeys('W,A,S,D,E') as any;

    this.promptBg = this.add.graphics();
    this.promptText = this.add
      .text(0, 0, '', { fontFamily: FONT, fontSize: '15px', color: '#4a3f2e' })
      .setOrigin(0.5);
    this.promptC = this.add
      .container(0, 0, [this.promptBg, this.promptText])
      .setDepth(40)
      .setVisible(false);
  }

  private showPrompt(label: string, x: number, y: number) {
    if (label !== this.promptLabel) {
      this.promptLabel = label;
      this.promptText.setText(label);
      const w = this.promptText.width + 30;
      this.promptBg
        .clear()
        .fillStyle(0xe0cba4, 1)
        .fillRoundedRect(-w / 2, -16, w, 32, 16)
        .fillStyle(0xfff8ec, 1)
        .fillRoundedRect(-w / 2 + 2, -14, w - 4, 28, 14);
    }
    this.promptC.setVisible(true).setPosition(x, y);
  }

  private buildOverlays() {
    this.tint = this.add
      .rectangle(480, 320, 960, 640, 0x1a2440, 0)
      .setScrollFactor(0)
      .setDepth(30);
  }

  // ─────────────────────────────────────────
  // 拾えるアイテム(自由取得)
  // ─────────────────────────────────────────
  private buildPickups() {
    const defs: PickupDef[] = [
      { item: 'えだ', x: 660, y: 950, texture: 'stick' },
      { item: 'えだ', x: 840, y: 400, texture: 'stick' },
      { item: 'かいがら', x: 520, y: 800, texture: 'shells', scale: 0.7 },
      { item: 'かいがら', x: 610, y: 500, texture: 'shells', scale: 0.6 },
      { item: 'かわいたくさ', x: 1050, y: 980, texture: 'drygrass' },
      { item: 'かわいたくさ', x: 970, y: 890, texture: 'drygrass' },
      { item: 'かわいたくさ', x: 1130, y: 920, texture: 'drygrass' },
      { item: 'ひうちいし', x: 1140, y: 970, texture: 'flint' },
      { item: 'おおきなはっぱ', x: 780, y: 560, texture: 'leafplant' },
      { item: 'おおきなはっぱ', x: 1010, y: 660, texture: 'leafplant' }
    ];
    defs.forEach((d) => this.spawnPickup(d));

    // きのみの茂み(3回まで摘める)
    this.spawnBerryBush(1160, 540);
    this.spawnBerryBush(900, 790);
  }

  private spawnPickup(d: PickupDef) {
    this.add.image(d.x, d.y + 14, 'shadow').setDepth(2).setScale((d.scale ?? 1) * 0.8);
    const s = this.add.image(d.x, d.y, d.texture).setDepth(5).setScale(d.scale ?? 1);
    // ゆらゆら
    this.tweens.add({
      targets: s,
      y: d.y - 3,
      duration: 1100 + Math.random() * 600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.InOut'
    });
    let taken = false;
    this.addPoi({
      id: `pickup-${d.item}-${d.x}`,
      x: d.x,
      y: d.y,
      radius: 60,
      label: `${ITEMS[d.item].icon} ひろう`,
      active: () => !taken,
      onInteract: async () => {
        taken = true;
        this.popToInventory(s, d.item);
        // 拾い物系の初回メッセージ
        this.firstPickupNote(d.item);
      }
    });
  }

  private spawnBerryBush(x: number, y: number) {
    this.add.image(x, y + 16, 'shadow').setDepth(2);
    const s = this.add.image(x, y, 'berrybush').setDepth(5);
    let left = 3;
    this.addPoi({
      id: `berry-${x}`,
      x,
      y,
      radius: 62,
      label: '🫐 つむ',
      active: () => left > 0,
      onInteract: async () => {
        left--;
        G.gain('きのみ');
        this.ui.notify(`🫐 きのみ を つんだ(のこり ${left})`);
        this.tweens.add({ targets: s, scale: 1.1, duration: 110, yoyo: true });
        if (left === 0) s.setTexture('bush');
        if (!G.has('berryNoted')) {
          G.set('berryNoted');
          await this.ui.say(['ちいさな きのみが なっている。', 'あかるい むらさきいろ。']);
        }
        G.addMinutes(10);
      }
    });
  }

  /** アイテムがぽこっと浮いてインベントリへ飛ぶ */
  private popToInventory(s: Phaser.GameObjects.Image, item: string) {
    this.tweens.add({
      targets: s,
      y: s.y - 34,
      scale: s.scale * 1.15,
      duration: 200,
      ease: 'Back.Out',
      onComplete: () => {
        this.tweens.add({
          targets: s,
          alpha: 0,
          scale: 0.3,
          duration: 220,
          onComplete: () => s.destroy()
        });
      }
    });
    G.gain(item);
    this.ui.notify(`${ITEMS[item].icon} ${ITEMS[item].name} を てにいれた`);
    G.addMinutes(10);
  }

  private async firstPickupNote(item: string) {
    const notes: Record<string, string[]> = {
      えだ: ['ちょうど よさそうな ながさだ。', 'たたいたり、もやしたり できそう。'],
      かいがら: ['てのひらに、ちょうど おさまる。'],
      かわいたくさ: ['カサカサと、かわいた おと。'],
      ひうちいし: ['かたくて、つめたい いし。', 'うちつけたら、ひばなが とぶかも。'],
      おおきなはっぱ: ['てのひらより おおきい はっぱだ。']
    };
    const flag = `note-${item}`;
    if (notes[item] && !G.has(flag)) {
      G.set(flag);
      await this.ui.say(notes[item]);
      if (item === 'かいがら') {
        G.addLog({
          id: 'LE-00004',
          type: 'discovery',
          title: 'かいがら',
          body: 'かいの からは うつわに なる。',
          pending: 'やしの からと にている?'
        });
      }
    }
  }

  // ─────────────────────────────────────────
  // インベントリからの「つかう」
  // ─────────────────────────────────────────
  private async useItem(id: string) {
    if (this.ui.busy || G.has('ended')) return;
    switch (id) {
      case 'やしのみ': {
        G.remove('やしのみ');
        G.gain('からのうつわ');
        await this.ui.say(['からを わると、なかに みず。', 'あまい。つめたい。', '……いきかえる。']);
        if (!G.find('LE-00003')) {
          G.addLog({
            id: 'LE-00003',
            type: 'discovery',
            title: 'やしの み',
            body: 'なかに みず。あまい、つめたい。\nからは じょうぶ。うつわに なりそう。',
            pending: 'からは なにに つかえる?'
          });
        }
        G.addMinutes(20);
        break;
      }
      case 'きのみ': {
        G.remove('きのみ');
        await this.ui.say(['きのみを たべた。', 'すこし すっぱい。でも、おいしい。']);
        G.addMinutes(10);
        break;
      }
      case 'うみみずのうつわ': {
        await this.ui.say(['ちょっとだけ、なめてみた。', '……やっぱり しょっぱい。', 'ひあたりの いい、たいらな いわにでも おいてみようか。']);
        break;
      }
      default: {
        const def = ITEMS[id];
        if (def) await this.ui.say([def.desc]);
      }
    }
  }

  // ─────────────────────────────────────────
  // インタラクションポイント
  // ─────────────────────────────────────────
  private buildPois() {
    const img = (x: number, y: number, key: string, depth = 5) => {
      this.add.image(x, y + 20, 'shadow').setDepth(2);
      return this.add.image(x, y, key).setDepth(depth);
    };

    // IP-04 潮だまり(海水)
    this.add.image(420, 500, 'tidepool').setDepth(3);
    this.addPoi({
      id: 'tidepool',
      x: 420,
      y: 500,
      radius: 80,
      label: 'みず?',
      active: () => true,
      onInteract: () => this.ipTidepool()
    });

    // IP-01 椰子の木
    const palm = img(700, 300, 'palm', 6);
    this.tweens.add({
      targets: palm,
      angle: { from: -1.5, to: 1.5 },
      duration: 2600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.InOut'
    });
    this.addPoi({
      id: 'palm',
      x: 700,
      y: 330,
      radius: 80,
      label: 'やしの き',
      active: () => true,
      onInteract: () => this.ipPalm()
    });

    // S9 実験ポイント(たいらな いわ)
    this.add.image(470, 596, 'pebble').setDepth(3).setScale(2.6);
    this.addPoi({
      id: 'flatrock',
      x: 470,
      y: 590,
      radius: 66,
      label: 'たいらな いわ',
      active: () => !G.has('experimentPlaced'),
      onInteract: () => this.ipFlatRock()
    });

    // IP-06 砂の足跡(あおいの気配 その1)
    this.add.image(1000, 420, 'footprints').setDepth(3);
    this.addPoi({
      id: 'footprints',
      x: 1000,
      y: 420,
      radius: 70,
      label: 'あしあと?',
      active: () => !G.has('footprintsSeen'),
      onInteract: () => this.ipFootprints()
    });

    // IP-17 見晴台(あおいの気配 その2)
    img(1250, 330, 'lookout', 5);
    this.addPoi({
      id: 'lookout',
      x: 1250,
      y: 340,
      radius: 90,
      label: 'たかい ばしょ',
      active: () => !G.has('lookoutSeen'),
      onInteract: () => this.ipLookout()
    });

    // 森の縁(あおいの気配 その3)
    this.addPoi({
      id: 'forestedge',
      x: 1310,
      y: 700,
      radius: 80,
      label: 'もりの いりぐち',
      active: () => G.has('coconutDone') && !G.has('forestRustle'),
      onInteract: () => this.ipForestEdge()
    });

    // IP-18 岩陰(寝床・火起こし・夜越え)
    img(940, 1000, 'rockshelter', 5);
    this.addPoi({
      id: 'shelter',
      x: 940,
      y: 990,
      radius: 100,
      label: 'いわかげ',
      active: () => true,
      onInteract: () => this.ipShelter()
    });
  }

  private addPoi(p: Poi) {
    this.pois.push(p);
  }

  // ─────────────────────────────────────────
  // 時計・昼夜
  // ─────────────────────────────────────────
  private startClock() {
    this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => {
        if (this.ui.busy || G.has('ended')) return;
        G.addMinutes(G.speed);
        this.applyPhaseTint();
        this.checkColdNight();
      }
    });
  }

  private applyPhaseTint() {
    const p = G.phase;
    let alpha = 0;
    let color = 0x1a2440;
    if (p === 'evening') {
      alpha = 0.18;
      color = 0xd97a3d;
    } else if (p === 'night') {
      alpha = 0.5;
      color = 0x1a2440;
    } else if (p === 'morning') {
      alpha = 0.08;
      color = 0xffd9a0;
    }
    this.tint.setFillStyle(color, alpha);
  }

  private async checkColdNight() {
    const h = G.minutes / 60;
    if (
      G.day === 1 &&
      h >= 23 &&
      !G.has('fireLit') &&
      !G.has('slept') &&
      !G.has('coldNightDone')
    ) {
      G.set('coldNightDone');
      await this.ui.say([
        'よるが、ふかくなった。',
        'ひが ない。とても さむい。',
        'いわかげで ちいさく なって、ねむった。'
      ]);
      G.addLog({
        id: 'LE-COLD',
        type: 'failure',
        title: 'さむい よる',
        body: 'ひが なかった。あまり ねむれなかった。\n(つぎは、ひを つけよう)'
      });
      G.set('slept');
      this.wakeUpDay2(true);
    }
  }

  // ─────────────────────────────────────────
  // S1〜S2 オープニング
  // ─────────────────────────────────────────
  private async runOpening() {
    const cam = this.cameras.main;
    cam.fadeIn(1600, 250, 240, 220);
    this.ui.busy = true;

    const title = this.add
      .text(480, 250, 'Questverse', {
        fontFamily: FONT,
        fontSize: '46px',
        color: '#fff8ec',
        stroke: '#c9a86a',
        strokeThickness: 5
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(100)
      .setAlpha(0);
    const sub = this.add
      .text(480, 305, 'みつけて、そだてて、ひろげよう!', {
        fontFamily: FONT,
        fontSize: '18px',
        color: '#fff8ec',
        stroke: '#c9a86a',
        strokeThickness: 3
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(100)
      .setAlpha(0);

    this.tweens.add({ targets: [title, sub], alpha: 1, duration: 1400 });
    await this.wait(3200);
    this.tweens.add({ targets: [title, sub], alpha: 0, duration: 1000 });
    await this.wait(1100);
    title.destroy();
    sub.destroy();

    this.ui.busy = false;
    await this.ui.say(['なみが、あしもとに うちよせている。']);
    await this.ui.say(['のどが、からからだ。', 'おきあがって みよう。']);
    this.ui.notify('やじるしキー / WASD で あるく ・ ちかづいて E ・ したの もちものは クリックで つかえる');
  }

  // ─────────────────────────────────────────
  // S3〜S4 海水(IP-04)
  // ─────────────────────────────────────────
  private async ipTidepool() {
    if (!G.has('seawaterDone')) {
      await this.ui.say(['いわの くぼみに、みずが たまっている。', 'すきとおって いる。']);
      const c = await this.ui.choose([
        { label: 'のんで みる' },
        { label: 'かおを あらう' },
        { label: 'はなれる' }
      ]);
      if (c === 0) {
        await this.ui.say(['……', 'しょっぱい。', 'これは、のめる みずじゃない。']);
        G.set('seawaterDone');
        G.addLog({
          id: 'LE-00002',
          type: 'failure',
          title: 'うみの みず',
          body: 'しょっぱい。のめない。',
          pending: 'どうして しょっぱい?'
        });
        G.addMinutes(30);
      } else if (c === 1) {
        await this.ui.say(['つめたい。すこし、めが さめた。', 'くちに はいった しずくが……しょっぱい。']);
        G.set('seawaterDone');
        G.addLog({
          id: 'LE-00002',
          type: 'discovery',
          title: 'うみの みず',
          body: 'しょっぱい。のむのは やめておこう。',
          pending: 'どうして しょっぱい?'
        });
        G.addMinutes(20);
      }
      return;
    }

    // 再訪: うつわがあれば汲める(アイテム活用)
    const canScoop = G.hasItem('からのうつわ') && !G.has('experimentPlaced');
    const opts: ChoiceOption[] = [
      { label: 'うつわに うみみずを くむ', disabled: !canScoop },
      { label: 'ながめる' },
      { label: 'はなれる' }
    ];
    const c = await this.ui.choose(opts);
    if (c === 0) {
      G.remove('からのうつわ');
      G.gain('うみみずのうつわ');
      await this.ui.say(['うつわに、うみみずを くんだ。', 'すきとおって、ゆれている。']);
      G.addMinutes(15);
    } else if (c === 1) {
      await this.ui.say(['ちいさな さかなが、すっと よこぎった。']);
    }
  }

  // ─────────────────────────────────────────
  // S5〜S7 椰子(IP-01)
  // ─────────────────────────────────────────
  private async ipPalm() {
    if (G.has('coconutDone')) {
      await this.ui.say(['やしの きが、かぜに ゆれている。']);
      return;
    }
    await this.ui.say(['たかい きの うえに、まるい みが なっている。']);
    const opts: ChoiceOption[] = [
      { label: 'ゆすって みる' },
      { label: 'えだで たたく', disabled: !G.hasItem('えだ') },
      { label: 'みまわす' },
      { label: 'はなれる' }
    ];
    const c = await this.ui.choose(opts);
    if (c === 0) {
      if (!G.has('palmShaken')) {
        G.set('palmShaken');
        await this.ui.say(['ゆすった。', '……びくとも しない。', 'もういちど、つよく ゆすれば おちるかも。']);
        return;
      }
      await this.dropCoconuts();
    } else if (c === 1) {
      await this.ui.say(['えだで、みを たたいた。']);
      await this.dropCoconuts();
    } else if (c === 2) {
      await this.ui.say(['ながい えだが あれば、とどきそうだ。', 'はまべに おちて いたような……。']);
    }
  }

  /** 椰子の実が2つ落ちて、拾えるアイテムになる */
  private async dropCoconuts() {
    G.set('coconutDone');
    const spots: Array<[number, number]> = [
      [660, 396],
      [742, 410]
    ];
    for (const [x, y] of spots) {
      const nut = this.add.image(x, 250, 'coconut').setDepth(8);
      this.tweens.add({ targets: nut, y, duration: 480, ease: 'Bounce.Out' });
      this.time.delayedCall(600, () => {
        nut.destroy();
        this.spawnPickup({ item: 'やしのみ', x, y, texture: 'coconut' });
      });
    }
    await this.wait(750);
    await this.ui.say(['ゴト、ゴトッ。', 'まるい みが、ふたつ おちてきた。', 'ひろって、もちものから わって みよう。']);
    G.addMinutes(30);
  }

  // ─────────────────────────────────────────
  // S9 たいらな いわ(実験の種蒔き)⭐
  // ─────────────────────────────────────────
  private async ipFlatRock() {
    await this.ui.say(['たいらな いわ。', 'ひざしが、よく あたっている。']);
    const canPlace = G.hasItem('うみみずのうつわ');
    const c = await this.ui.choose([
      { label: 'うみみずの うつわを おく', disabled: !canPlace },
      { label: 'はなれる' }
    ]);
    if (c === 0) {
      G.remove('うみみずのうつわ');
      G.set('experimentPlaced');
      this.experimentSprite = this.add.image(470, 574, 'shells').setDepth(4).setScale(0.8);
      await this.ui.say([
        'うみみずの はいった うつわを、いわの うえに おいた。',
        'あとは、ここに おいて おこう。',
        '……なにか おきるかな?'
      ]);
      G.addLog({
        id: 'LE-00005',
        type: 'experiment',
        title: 'ためして いること',
        body: 'うつわに うみみずを いれた。\nおひさまの したで どうなる?\n(つづきは また あとで)',
        experimenting: true
      });
      G.addMinutes(20);
    } else if (!canPlace) {
      this.ui.notify('うみみずを くんだ うつわが あれば、なにか できそう…');
    }
  }

  // ─────────────────────────────────────────
  // あおいの気配
  // ─────────────────────────────────────────
  private async ipFootprints() {
    G.set('footprintsSeen');
    await this.ui.say(['すなに、あしあと。', 'じぶんのじゃ ない。', 'もりの ほうへ、つづいている。']);
    G.addLog({
      id: 'LE-FOOT',
      type: 'discovery',
      title: 'すなの あしあと',
      body: 'だれかの あしあと。もりの ほうへ。',
      pending: 'だれの あしあと?'
    });
    G.addMinutes(15);
  }

  private async ipLookout() {
    G.set('lookoutSeen');
    await this.ui.say([
      'たかい ばしょに のぼった。',
      'うみの むこうに、ちいさな しまが みえる。',
      '……いま、なにかが うごいた?'
    ]);
    G.addLog({
      id: 'LE-LOOK',
      type: 'discovery',
      title: 'みはらしだい',
      body: 'となりに しまが ある。なにかが うごいた きがする。',
      pending: 'あの かげは なに?'
    });
    G.addMinutes(20);
  }

  private async ipForestEdge() {
    G.set('forestRustle');
    await this.ui.say(['もりの おくで、はっぱが ゆれた。', 'かぜじゃ ない。', '……しずかに なった。']);
    G.addMinutes(10);
  }

  // ─────────────────────────────────────────
  // S12〜S13 岩陰: 火起こし・夜越え
  // ─────────────────────────────────────────
  private async ipShelter() {
    if (G.has('slept') && !G.has('saltFound') && G.has('experimentPlaced')) {
      await this.ui.say(['あの うつわ、どう なったかな。']);
      return;
    }
    if (G.has('ended')) return;

    if (!G.has('fireLit')) {
      await this.ui.say(['おおきな いわが、かぜを ふせいで いる。', 'ここなら、ねむれそうだ。']);
      const canFire = G.hasItem('かわいたくさ') && G.hasItem('ひうちいし');
      const c = await this.ui.choose([
        { label: 'ひを おこす(くさ+ひうちいし)', disabled: !canFire },
        { label: 'すわって やすむ' },
        { label: 'はなれる' }
      ]);
      if (c === 0) {
        await this.lightFire();
      } else if (c === 1) {
        await this.ui.say(['なみの おとが、とおくに きこえる。']);
        G.addMinutes(30);
      } else if (!canFire && c === 2) {
        this.ui.notify('みなみの いわばに、かわいた くさと ひかる いしが あった…');
      }
      return;
    }

    if (G.phase === 'night' && !G.has('slept')) {
      await this.ui.say([
        'ひが、ぱちぱちと はぜている。',
        'そらに、ほしが ある。',
        'ホタルが、ひとつ とんだ。'
      ]);
      const c = await this.ui.choose([
        { label: 'ねむる' },
        { label: 'もうすこし ひを みている' },
        { label: 'はなれる' }
      ]);
      if (c === 0) {
        await this.nightCrossing();
      } else if (c === 1) {
        this.ui.busy = true;
        await this.wait(2600);
        this.ui.busy = false;
        await this.ui.say(['……', 'ひが、ゆれている。']);
        G.addMinutes(40);
      }
    } else {
      await this.ui.say(['ちいさな ひが、もえて いる。']);
      if (G.phase !== 'night') {
        this.ui.notify('よるに なったら、ここで ねむれそうだ');
      }
    }
  }

  private async lightFire() {
    G.remove('かわいたくさ'); // くさは消費、いしは残る
    await this.ui.say(['かわいた くさを おいて、ひうちいしを かまえた。']);
    this.ui.busy = true;
    const flash = this.add
      .rectangle(480, 320, 960, 640, 0xfff2cc, 0)
      .setScrollFactor(0)
      .setDepth(35);
    for (let i = 0; i < 3; i++) {
      await this.wait(550);
      this.ui.notify('カチッ…');
    }
    await this.wait(700);
    this.tweens.add({
      targets: flash,
      fillAlpha: 0.35,
      duration: 200,
      yoyo: true,
      onComplete: () => flash.destroy()
    });
    this.ui.busy = false;
    await this.ui.say(['もういちど。もういちど。', '……ついた。']);
    G.set('fireLit');
    this.campfireSprite = this.add.image(930, 955, 'campfire').setDepth(6);
    this.tweens.add({
      targets: this.campfireSprite,
      scaleY: { from: 1, to: 1.08 },
      duration: 420,
      yoyo: true,
      repeat: -1
    });
    G.addLog({
      id: 'LE-FIRE',
      type: 'discovery',
      title: 'はじめての ひ',
      body: 'ひうちいし + かわいた くさ。\nなんどか やったら ついた。\n★ あったかい'
    });
    if (G.minutes < 19 * 60) G.setTime(1, 19, 30);
    else G.addMinutes(30);
    this.applyPhaseTint();
  }

  private async nightCrossing() {
    const cam = this.cameras.main;
    this.ui.busy = true;
    cam.fadeOut(1500, 20, 24, 40);
    await this.wait(1700);
    this.ui.busy = false;
    await this.ui.say([
      'ひが、ゆっくり ちいさくなる。',
      'ゆめの なかで、なみの おとが きこえる。'
    ]);
    this.ui.busy = true;
    G.set('slept');
    G.addLog({
      id: 'LE-00006',
      type: 'achievement',
      title: 'はじめての よるを こえた',
      body:
        'みず: やしの み\nたべもの: かいと きのみ\nひ: かわいた くさと ひうちいし\nねどこ: いわかげ\n\n★ できた。'
    });
    this.wakeUpDay2(false);
  }

  // ─────────────────────────────────────────
  // S14 2日目朝: 塩の結晶 ⭐
  // ─────────────────────────────────────────
  private async wakeUpDay2(tired: boolean) {
    G.setTime(2, 7, 0);
    this.applyPhaseTint();
    if (this.campfireSprite) {
      this.campfireSprite.setTexture('campfire-out');
      this.tweens.killTweensOf(this.campfireSprite);
    }
    const cam = this.cameras.main;
    cam.fadeIn(1800, 250, 240, 220);
    await this.wait(1900);
    this.ui.busy = false;

    if (tired) {
      await this.ui.say(['あさの ひかり。', 'からだが、おもい。', 'きょうは、ゆっくり うごこう。']);
    } else {
      await this.ui.say(['あさの ひかり。', 'よく ねむれた。']);
    }

    // あおいの気配 その4
    await this.ui.say(['……とおくの もりに、ひとかげの ような ものが みえた きがした。']);

    if (G.has('experimentPlaced')) {
      this.ui.notify('Log: じっけんちゅうの ことに、へんかが あったみたい');
      this.shellSparkle = this.add.particles(470, 564, 'dot', {
        speed: { min: 10, max: 30 },
        scale: { start: 0.7, end: 0 },
        lifespan: 900,
        frequency: 300,
        alpha: { start: 0.9, end: 0 }
      });
      this.shellSparkle.setDepth(9);
      this.addPoi({
        id: 'salt',
        x: 470,
        y: 580,
        radius: 70,
        label: 'あの うつわ…',
        active: () => !G.has('saltFound'),
        onInteract: () => this.ipSalt()
      });
    } else {
      this.time.delayedCall(30000, () => this.rainEvent());
    }
  }

  private async ipSalt() {
    await this.ui.say([
      'あの うつわ、どう なったかな。',
      '……',
      'なにか、しろい ものが ある。',
      'さわって、なめてみた。',
      'しょっぱい。',
      '……これは?'
    ]);
    G.set('saltFound');
    this.shellSparkle?.destroy();
    const exp = G.find('LE-00005');
    if (exp) exp.experimenting = false;
    G.addLog({
      id: 'LE-00007',
      type: 'discovery',
      title: 'みつけた! しお',
      body:
        'うみみずを ほしたら、しろい つぶつぶ。\nなめると しょっぱい。しお!\n★ うみみずは、しょっぱいものと みずで できていたんだ'
    });
    G.resolvePending('LE-00002', 'LE-00007');
    const solved = G.find('LE-00002');
    if (solved) await this.ui.hodoketa(solved);

    this.time.delayedCall(35000, () => this.rainEvent());
    this.ui.notify('もう すこし、しまを あるいて みよう');
  }

  // ─────────────────────────────────────────
  // S15 雨(IP-20, IP-22 予兆)
  // ─────────────────────────────────────────
  private async rainEvent() {
    if (G.has('ended') || this.ui.busy) {
      this.time.delayedCall(5000, () => this.rainEvent());
      return;
    }
    G.set('rainStarted');
    await this.ui.say([
      'そらが、くらく なってきた。',
      'かぜが、しめっている。',
      'とりが、もりの ほうへ かえっていく。'
    ]);
    G.addLog({
      id: 'LE-SIGN',
      type: 'discovery',
      title: 'あめの まえぶれ',
      body: 'かぜが しめる。とりが かえる。\nそのあと、あめが きた。'
    });
    const hasLeaf = G.hasItem('おおきなはっぱ');
    const c = await this.ui.choose([
      {
        label: hasLeaf
          ? 'おおきな はっぱで あまみずを うける'
          : 'はっぱを さがして あまみずを うける'
      },
      { label: 'たきびを まもる' },
      { label: 'いわかげに にげる' },
      { label: 'なにも しない' }
    ]);

    this.startRain();
    await this.ui.say(['あめが、ふりはじめた。']);

    const fireWasLit = G.has('fireLit');
    let fireSaved = false;

    if (c === 0) {
      await this.ui.say(['はっぱの うえで、みずが ふくらんで いく。', 'すきとおった みず。……のめる みずだ。']);
      G.addLog({
        id: 'LE-00008',
        type: 'discovery',
        title: 'あめ',
        body: 'あまみずは のめる。はっぱで うけられる。\n★ みずは、そらからも くる'
      });
    } else if (c === 1 && fireWasLit) {
      fireSaved = true;
      await this.ui.say(['たきびに、はっぱの やねを かけた。', 'ひは、まもられた。']);
      G.addLog({
        id: 'LE-00008',
        type: 'discovery',
        title: 'あめ',
        body: 'あめでも、ひは まもれる。\n★ みずは、そらからも くる'
      });
    } else if (c === 2) {
      await this.ui.say(['いわかげで、あめの おとを きいていた。']);
      G.addLog({
        id: 'LE-00008',
        type: 'discovery',
        title: 'あめ',
        body: 'あめの ひは、いわかげが たすかる。\n★ みずは、そらからも くる'
      });
    } else {
      await this.ui.say(['あめに、ぬれた。', 'つめたい。……でも、すこし きもちいい。']);
      G.addLog({
        id: 'LE-00008',
        type: 'discovery',
        title: 'あめ',
        body: 'あまみずは のめる らしい。\n★ みずは、そらからも くる'
      });
    }

    // Stage 1 v1.1: 「はい(灰)」の語を必ず残す(Stage 2 への長距離伏線)
    if (fireWasLit && !fireSaved) {
      await this.ui.say(['たきびは、きえて しまった。', 'あとには、しろい はいが のこった。']);
      G.addLog({
        id: 'LE-00009',
        type: 'failure',
        title: 'たきび きえた',
        body: 'あめで きえた。しろい はいが のこった。\n(まあ、また つければ いい)',
        pending: 'はいは、なにかに つかえる?'
      });
      if (this.campfireSprite) this.campfireSprite.setTexture('campfire-out');
    }

    await this.ending();
  }

  private startRain() {
    this.rainGroup = this.add.group();
    for (let i = 0; i < 70; i++) {
      const r = this.add
        .rectangle(Math.random() * 960, Math.random() * 640, 2, 14, 0xa7c8d8, 0.7)
        .setScrollFactor(0)
        .setDepth(45);
      this.rainGroup.add(r);
      this.tweens.add({
        targets: r,
        y: '+=680',
        duration: 700 + Math.random() * 500,
        repeat: -1,
        onRepeat: () => {
          r.y = -20;
          r.x = Math.random() * 960;
        }
      });
    }
    this.tint.setFillStyle(0x30405a, 0.3);
  }

  // ─────────────────────────────────────────
  // つづく(Stage 2 へ)
  // ─────────────────────────────────────────
  private async ending() {
    G.set('ended');
    await this.wait(1200);
    this.ui.busy = true;
    const cam = this.cameras.main;
    cam.fadeOut(2000, 30, 36, 52);
    await this.wait(2200);

    const c = this.add.container(0, 0).setScrollFactor(0).setDepth(200);
    c.add(this.add.rectangle(480, 320, 960, 640, 0x3a4258));
    const card = this.add.graphics();
    card.fillStyle(0xe0cba4, 1).fillRoundedRect(480 - 380, 90, 760, 470, 34);
    card.fillStyle(0xfff8ec, 1).fillRoundedRect(480 - 375, 95, 750, 460, 30);
    c.add(card);
    c.add(
      this.add
        .text(480, 150, 'だいいちまく 「みずの ものがたり」', {
          fontFamily: FONT,
          fontSize: '26px',
          color: '#4a3f2e'
        })
        .setOrigin(0.5)
    );
    const learned = [
      'うみのみずは のめない',
      'やしの みから みずが とれる',
      'からは うつわに なる',
      'ひは かわいたくさと ひうちいし',
      'うみのみずを ほすと しお',
      'あまみずは のめる'
    ];
    c.add(
      this.add
        .text(480, 300, learned.map((s) => `・${s}`).join('\n'), {
          fontFamily: FONT,
          fontSize: '18px',
          color: '#6b5f47',
          lineSpacing: 10,
          align: 'left'
        })
        .setOrigin(0.5)
    );
    c.add(
      this.add
        .text(
          480,
          455,
          `★ まだの といかけ: ${G.pendingList.length}こ   ✨ ほどけた: ${G.resolvedList.length}こ`,
          { fontFamily: FONT, fontSize: '17px', color: '#b8891e' }
        )
        .setOrigin(0.5)
    );
    c.add(
      this.add
        .text(480, 522, 'つづく ―― Stage 2「あおいの しま」', {
          fontFamily: FONT,
          fontSize: '22px',
          color: '#4a3f2e'
        })
        .setOrigin(0.5)
    );
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 1500 });
    cam.fadeIn(10, 30, 36, 52);
  }

  // ─────────────────────────────────────────
  // update
  // ─────────────────────────────────────────
  update() {
    if (!this.player?.body) return;
    const speed = 190;
    let vx = 0;
    let vy = 0;
    if (!this.ui.busy && !G.has('ended')) {
      if (this.cursors.left.isDown || this.wasd.A.isDown) vx = -speed;
      else if (this.cursors.right.isDown || this.wasd.D.isDown) vx = speed;
      if (this.cursors.up.isDown || this.wasd.W.isDown) vy = -speed;
      else if (this.cursors.down.isDown || this.wasd.S.isDown) vy = speed;
    }
    this.player.setVelocity(vx, vy);

    this.nearPoi = null;
    if (!this.ui.busy && !G.has('ended')) {
      let best: Poi | null = null;
      let bestD = Infinity;
      for (const p of this.pois) {
        if (!p.active()) continue;
        const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, p.x, p.y);
        if (d < p.radius && d < bestD) {
          best = p;
          bestD = d;
        }
      }
      this.nearPoi = best;
    }
    if (this.nearPoi) {
      this.showPrompt(`E: ${this.nearPoi.label}`, this.nearPoi.x, this.nearPoi.y - 58);
      if (Phaser.Input.Keyboard.JustDown(this.wasd.E)) {
        const poi = this.nearPoi;
        this.promptC.setVisible(false);
        poi.onInteract();
      }
    } else {
      this.promptC.setVisible(false);
    }
  }

  private wait(ms: number) {
    return new Promise<void>((r) => this.time.delayedCall(ms, () => r()));
  }
}
