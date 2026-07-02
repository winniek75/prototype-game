/**
 * WorldScene — 中央の島(第一幕)。
 *
 * 実装範囲: Act 1 Storyboard v1.0 の S1〜S15(最初の60分)
 *   A. 漂着と渇き   S1〜S4   (海水の失敗)
 *   B. 水の発見     S5〜S9   (椰子・貝・実験の種蒔き)
 *   C. 暮らしの兆し  S10〜S11 (流木・乾草・火打ち石)
 *   D. はじめての夜  S12〜S13 (火起こし・夜越え)
 *   E. ご褒美の朝    S14〜S15 (塩の発見・雨)
 *
 * Stage 1 v1.1 反映済み:
 *   - LE-00009 に「はい(灰)」の語を保存(Stage 2 薬草畑への長距離伏線)
 *   - あおいの気配 4回(足跡・見晴台の影・森のざわめき・朝の人影)
 */

import Phaser from 'phaser';
import { G, bus } from '../state';
import { UIScene, ChoiceOption } from './UIScene';

const WORLD_W = 1600;
const WORLD_H = 1200;
const FONT = '"Hiragino Maru Gothic ProN", "BIZ UDGothic", "Yu Gothic", sans-serif';

interface Poi {
  id: string;
  x: number;
  y: number;
  label: string;
  radius: number;
  active: () => boolean;
  onInteract: () => Promise<void>;
  obj?: Phaser.GameObjects.GameObject;
}

export class WorldScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<string, Phaser.Input.Keyboard.Key>;
  private pois: Poi[] = [];
  private prompt!: Phaser.GameObjects.Text;
  private nearPoi: Poi | null = null;
  private tint!: Phaser.GameObjects.Rectangle;
  private rainGroup?: Phaser.GameObjects.Group;
  private campfireSprite?: Phaser.GameObjects.Image;
  private shellSparkle?: Phaser.GameObjects.Particles.ParticleEmitter;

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
    this.buildOverlays();
    this.startClock();
    this.runOpening();
  }

  // ─────────────────────────────────────────
  // 地形
  // ─────────────────────────────────────────
  private buildTerrain() {
    // 海(全面) → 砂 → 草地 → 森
    for (let y = 0; y < WORLD_H; y += 64) {
      for (let x = 0; x < WORLD_W; x += 64) {
        let key = 'sand';
        if (x < 256) key = 'sea';
        else if (x >= 1216 && x < 1408) key = 'grassland';
        else if (x >= 1408) key = 'forest';
        this.add.image(x + 32, y + 32, key);
      }
    }
    // 波打ち際
    this.add.rectangle(256, WORLD_H / 2, 10, WORLD_H, 0xd9f1f6, 0.55);
    this.physics.world.setBounds(280, 40, WORLD_W - 280 - 200, WORLD_H - 80);
    this.cameras.main.setBounds(0, 0, WORLD_W, WORLD_H);
  }

  private buildPlayer() {
    this.player = this.physics.add.sprite(600, 620, 'player');
    this.player.setCollideWorldBounds(true).setDepth(10);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.wasd = this.input.keyboard!.addKeys('W,A,S,D,E') as any;

    this.prompt = this.add
      .text(0, 0, '', {
        fontFamily: FONT,
        fontSize: '15px',
        color: '#3d3428',
        backgroundColor: '#faf5e6dd',
        padding: { x: 8, y: 4 }
      })
      .setDepth(40)
      .setVisible(false);
  }

  private buildOverlays() {
    // 昼夜の色調オーバーレイ(カメラ固定)
    this.tint = this.add
      .rectangle(480, 320, 960, 640, 0x1a2440, 0)
      .setScrollFactor(0)
      .setDepth(30);
  }

  // ─────────────────────────────────────────
  // インタラクションポイント(IP v1.0 の抜粋実装)
  // ─────────────────────────────────────────
  private buildPois() {
    const img = (x: number, y: number, key: string, depth = 5) =>
      this.add.image(x, y, key).setDepth(depth);

    // IP-04 潮だまり(海水)
    img(420, 500, 'tidepool', 3);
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
    img(700, 300, 'palm', 6);
    this.addPoi({
      id: 'palm',
      x: 700,
      y: 330,
      radius: 80,
      label: 'やしの き',
      active: () => true,
      onInteract: () => this.ipPalm()
    });

    // IP-03 貝とカニ
    img(520, 800, 'shells', 4);
    this.addPoi({
      id: 'shells',
      x: 520,
      y: 800,
      radius: 70,
      label: 'かいがら',
      active: () => !G.has('shellDone'),
      onInteract: () => this.ipShells()
    });

    // IP-02 流木
    img(660, 950, 'driftwood', 4);
    this.addPoi({
      id: 'driftwood',
      x: 660,
      y: 950,
      radius: 70,
      label: 'りゅうぼく',
      active: () => !G.hasItem('棒'),
      onInteract: () => this.ipDriftwood()
    });

    // S9 実験ポイント(殻+海水) — 潮だまりの近くの平岩
    this.addPoi({
      id: 'experiment',
      x: 470,
      y: 580,
      radius: 70,
      label: 'たいらな いわ',
      active: () =>
        G.hasItem('からのうつわ') && !G.has('experimentPlaced'),
      onInteract: () => this.ipExperiment()
    });

    // IP-06 砂の足跡(あおいの気配 その1)
    img(1000, 420, 'footprints', 3);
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
    img(1330, 240, 'lookout', 5);
    this.addPoi({
      id: 'lookout',
      x: 1330,
      y: 250,
      radius: 90,
      label: 'たかい ばしょ',
      active: () => !G.has('lookoutSeen'),
      onInteract: () => this.ipLookout()
    });

    // 森の縁(あおいの気配 その3)
    this.addPoi({
      id: 'forestedge',
      x: 1300,
      y: 700,
      radius: 80,
      label: 'もりの いりぐち',
      active: () => G.has('coconutDone') && !G.has('forestRustle'),
      onInteract: () => this.ipForestEdge()
    });

    // IP-19 乾いた草(岩場・夕方以降に目立つ)
    img(1050, 1000, 'drygrass', 4);
    this.addPoi({
      id: 'drygrass',
      x: 1050,
      y: 1000,
      radius: 70,
      label: 'かわいた くさ',
      active: () => !G.hasItem('かわいたくさ'),
      onInteract: () => this.ipDryGrass()
    });

    // IP-16 火打ち石
    img(1180, 1060, 'flint', 4);
    this.addPoi({
      id: 'flint',
      x: 1180,
      y: 1060,
      radius: 70,
      label: 'ひかる いし',
      active: () => !G.hasItem('ひうちいし'),
      onInteract: () => this.ipFlint()
    });

    // IP-18 岩陰(寝床・火起こし・夜越え)
    img(950, 1100, 'rockshelter', 5);
    this.addPoi({
      id: 'shelter',
      x: 950,
      y: 1080,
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
  // 時計・昼夜・スケジュールイベント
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

  /** 火なしで深夜になった場合(失敗B・身体的失敗) */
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

    // タイトル(静かに表示され、消える)
    const title = this.add
      .text(480, 250, 'Questverse', {
        fontFamily: FONT,
        fontSize: '46px',
        color: '#faf5e6',
        stroke: '#7d6b4a',
        strokeThickness: 4
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(100)
      .setAlpha(0);
    const sub = this.add
      .text(480, 305, 'みつけて、そだてて、ひろげよう!', {
        fontFamily: FONT,
        fontSize: '18px',
        color: '#faf5e6'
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
    this.ui.notify('やじるしキー / WASD で あるく ・ ちかづいて E で しらべる');
  }

  // ─────────────────────────────────────────
  // S3〜S4 海水(IP-04) — 失敗A・学習的失敗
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
    // 再訪(実験の種蒔きへの導線)
    if (G.hasItem('からのうつわ') && !G.has('experimentPlaced')) {
      await this.ui.say(['うみの みず。', 'てのひらの、からの うつわ。', '……ちかくの たいらな いわで、なにか できるかも。']);
    } else {
      await this.ui.say(['うみの みずだ。のめない。']);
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
      { label: 'ぼうで たたく', disabled: !G.hasItem('棒') },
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
      await this.dropCoconut();
    } else if (c === 1) {
      await this.ui.say(['ぼうで、みを たたいた。']);
      await this.dropCoconut();
    } else if (c === 2) {
      await this.ui.say(['ながい ぼうが あれば、とどきそうだ。', 'はまべに、りゅうぼくが あったような……。']);
    }
  }

  private async dropCoconut() {
    // 実が落ちる
    const nut = this.add.image(700, 260, 'coconut').setDepth(8);
    this.tweens.add({
      targets: nut,
      y: 400,
      duration: 500,
      ease: 'Bounce.Out'
    });
    await this.wait(700);
    await this.ui.say(['ゴトッ。', 'まるい みが、おちてきた。']);
    const c = await this.ui.choose([
      { label: 'いしで わって、のんで みる' },
      { label: 'もって かえる' },
      { label: 'はなれる' }
    ]);
    nut.destroy();
    if (c === 0) {
      await this.ui.say(['からを わると、なかに みず。', 'あまい。つめたい。', '……いきかえる。']);
      G.set('coconutDone');
      G.gain('からのうつわ');
      G.addLog({
        id: 'LE-00003',
        type: 'discovery',
        title: 'やしの み',
        body: 'なかに みず。あまい、つめたい。\nからは じょうぶ。うつわに なりそう。',
        pending: 'からは なにに つかえる?'
      });
      G.addMinutes(60);
      this.ui.notify('からの うつわ を てにいれた');
    } else if (c === 1) {
      G.set('coconutDone');
      G.gain('やしのみ');
      G.gain('からのうつわ');
      await this.ui.say(['まるい みを、かかえた。', 'おもい。なかで、みずの おとが する。']);
      G.addLog({
        id: 'LE-00003',
        type: 'discovery',
        title: 'やしの み',
        body: 'なかで みずの おとが する。',
        pending: 'からは なにに つかえる?'
      });
      G.addMinutes(40);
    }
  }

  // ─────────────────────────────────────────
  // S8 貝とカニ(IP-03)
  // ─────────────────────────────────────────
  private async ipShells() {
    await this.ui.say(['しおだまりの そばに、かいがら。', 'ちいさな カニが、よこを はしって いった。']);
    const c = await this.ui.choose([
      { label: 'かいがらを ひろう' },
      { label: 'カニを おいかける' },
      { label: 'はなれる' }
    ]);
    if (c === 0) {
      G.set('shellDone');
      G.gain('かいがら');
      await this.ui.say(['かいがらを ひろった。', 'てのひらに、ちょうど おさまる。']);
      G.addLog({
        id: 'LE-00004',
        type: 'discovery',
        title: 'カニと かい',
        body: 'かいの からは うつわに なる。',
        pending: 'やしの からと にている?'
      });
      G.addMinutes(30);
    } else if (c === 1) {
      await this.ui.say(['カニは、いわの すきまに にげこんだ。', 'はやい。']);
      G.addMinutes(15);
    }
  }

  // ─────────────────────────────────────────
  // S9 実験の種蒔き(IP-04 分岐) ⭐ 第一幕最大の種
  // ─────────────────────────────────────────
  private async ipExperiment() {
    await this.ui.say(['たいらな いわ。', 'ひざしが、よく あたっている。']);
    const c = await this.ui.choose([
      { label: 'からの うつわに、うみの みずを いれて おく' },
      { label: 'はなれる' }
    ]);
    if (c === 0) {
      G.set('experimentPlaced');
      await this.ui.say([
        'うつわに うみの みずを いれて、いわの うえに おいた。',
        'あとは、ここに おいて おこう。',
        '……なにか おきるかな?'
      ]);
      G.addLog({
        id: 'LE-00005',
        type: 'experiment',
        title: 'ためして いること',
        body: 'うつわに うみのみずを いれた。\nおひさまの したで どうなる?\n(つづきは また あとで)',
        experimenting: true
      });
      G.addMinutes(30);
      // 実験用の見た目
      this.add.image(470, 580, 'shells').setDepth(4).setScale(0.8);
    }
  }

  // ─────────────────────────────────────────
  // S10 流木(IP-02)
  // ─────────────────────────────────────────
  private async ipDriftwood() {
    await this.ui.say(['りゅうぼくが、ちょうど よさそうな ながさだ。']);
    const c = await this.ui.choose([
      { label: 'ひろう(たたきぼうに)' },
      { label: 'もやす ように とっておく' },
      { label: 'はなれる' }
    ]);
    if (c === 0 || c === 1) {
      G.gain('棒');
      G.gain('もえるもの');
      await this.ui.say(['りゅうぼくを ひろった。', 'かるくて、じょうぶだ。']);
      G.addLog({
        id: 'LE-WOOD',
        type: 'discovery',
        title: 'りゅうぼく',
        body: 'ぼうにも、もやすのにも、たてるのにも つかえそう。'
      });
      G.addMinutes(30);
      this.ui.notify('ぼう を てにいれた');
    }
  }

  // ─────────────────────────────────────────
  // あおいの気配 その1: 砂の足跡(IP-06)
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

  // ─────────────────────────────────────────
  // あおいの気配 その2: 見晴台(IP-17)
  // ─────────────────────────────────────────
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

  // ─────────────────────────────────────────
  // あおいの気配 その3: 森のざわめき
  // ─────────────────────────────────────────
  private async ipForestEdge() {
    G.set('forestRustle');
    await this.ui.say(['もりの おくで、はっぱが ゆれた。', 'かぜじゃ ない。', '……しずかに なった。']);
    G.addMinutes(10);
  }

  // ─────────────────────────────────────────
  // S11 乾草と火打ち石
  // ─────────────────────────────────────────
  private async ipDryGrass() {
    await this.ui.say(['かわいた くさが、カサカサと おとを たてた。']);
    const c = await this.ui.choose([
      { label: 'あつめる' },
      { label: 'かんさつ する' },
      { label: 'はなれる' }
    ]);
    if (c === 0) {
      G.gain('かわいたくさ');
      await this.ui.say(['かわいた くさを、たばに した。']);
      G.addMinutes(20);
      this.ui.notify('かわいた くさ を てにいれた');
    } else if (c === 1) {
      await this.ui.say(['ほそくて、パリパリして いる。', 'よく もえそうだ。']);
    }
  }

  private async ipFlint() {
    await this.ui.say(['ひかる いしが、いわの あいだに ある。']);
    const c = await this.ui.choose([
      { label: 'ひろう' },
      { label: 'うちつけて みる' },
      { label: 'はなれる' }
    ]);
    if (c === 0 || c === 1) {
      G.gain('ひうちいし');
      if (c === 1) {
        await this.ui.say(['いしと いしを うちつけた。', 'カチッ。ちいさな ひばなが とんだ!']);
      } else {
        await this.ui.say(['かたくて、つめたい いしだ。']);
      }
      G.addMinutes(20);
      this.ui.notify('ひうちいし を てにいれた');
    }
  }

  // ─────────────────────────────────────────
  // S12〜S13 岩陰: 火起こし・夜越え
  // ─────────────────────────────────────────
  private async ipShelter() {
    // 2日目朝: 実験確認への導線のみ
    if (G.has('slept') && !G.has('saltFound')) {
      await this.ui.say(['あの うつわ、どう なったかな。']);
      return;
    }
    if (G.has('ended')) return;

    if (!G.has('fireLit')) {
      await this.ui.say(['おおきな いわが、かぜを ふせいで いる。', 'ここなら、ねむれそうだ。']);
      const canFire =
        G.hasItem('かわいたくさ') && G.hasItem('ひうちいし');
      const c = await this.ui.choose([
        { label: 'ひを おこす', disabled: !canFire },
        { label: 'すわって やすむ' },
        { label: 'はなれる' }
      ]);
      if (c === 0) {
        await this.lightFire();
      } else if (c === 1) {
        await this.ui.say(['なみの おとが、とおくに きこえる。']);
        G.addMinutes(30);
      } else if (!canFire && c === 2) {
        // さりげないヒント
        if (!G.hasItem('かわいたくさ') || !G.hasItem('ひうちいし')) {
          this.ui.notify('いわばの ほうで、なにか カサカサ おとが する…');
        }
      }
      return;
    }

    // 火がついている: 夜なら眠れる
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
        // 静かな瞬間(設計原則)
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
    await this.ui.say(['かわいた くさを おいて、ひうちいしを かまえた。']);
    // 3〜5回失敗してから着火(一発成功させない)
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
    this.campfireSprite = this.add.image(950, 1035, 'campfire').setDepth(6);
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
    // 夜へ向けて時間を進める(アクション駆動)
    if (G.minutes < 19 * 60) G.setTime(1, 19, 30);
    else G.addMinutes(30);
    this.applyPhaseTint();
  }

  /** S13 夜越え(メタ困りごと) — 第一幕の山場 */
  private async nightCrossing() {
    const cam = this.cameras.main;
    this.ui.busy = true;
    cam.fadeOut(1500, 20, 24, 40);
    await this.wait(1700);
    await this.uiSayDuringFade([
      'ひが、ゆっくり ちいさくなる。',
      'ゆめの なかで、なみの おとが きこえる。'
    ]);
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

  private async uiSayDuringFade(lines: string[]) {
    this.ui.busy = false;
    await this.ui.say(lines);
    this.ui.busy = true;
  }

  // ─────────────────────────────────────────
  // S14 2日目朝: 塩の結晶 ⭐ ご褒美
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

    // あおいの気配 その4: 朝の人影
    await this.ui.say(['……とおくの もりに、ひとかげの ような ものが みえた きがした。']);

    if (G.has('experimentPlaced')) {
      this.ui.notify('Log: じっけんちゅうの ことに、へんかが あったみたい');
      // 殻がきらめく
      this.shellSparkle = this.add.particles(470, 570, 'dot', {
        speed: { min: 10, max: 30 },
        scale: { start: 0.7, end: 0 },
        lifespan: 900,
        frequency: 300,
        alpha: { start: 0.9, end: 0 }
      });
      this.shellSparkle.setDepth(9);
      // 実験確認POI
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
      // 実験していなかった場合は雨へ直行(短縮ルート)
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
        'うみのみずを ほしたら、しろい つぶつぶ。\nなめると しょっぱい。しお!\n★ うみのみずは、しょっぱいものと みずで できていたんだ'
    });
    // ★ふしぎ回収: S4の問い「どうして しょっぱい?」
    G.resolvePending('LE-00002', 'LE-00007');
    const solved = G.find('LE-00002');
    if (solved) await this.ui.hodoketa(solved);

    // 雨イベントを予約
    this.time.delayedCall(35000, () => this.rainEvent());
    this.ui.notify('もう すこし、しまを あるいて みよう');
  }

  // ─────────────────────────────────────────
  // S15 雨の到来(IP-20, IP-22 予兆)
  // ─────────────────────────────────────────
  private async rainEvent() {
    if (G.has('ended') || this.ui.busy) {
      // UIが開いていたら少し後に再試行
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
    const c = await this.ui.choose([
      { label: 'おおきな はっぱを あつめる(あまみずを うける)' },
      { label: 'たきびを まもる' },
      { label: 'いわかげに にげる' },
      { label: 'なにも しない' }
    ]);

    // 雨演出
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

    // 焚き火の結末(Stage 1 v1.1: 「はい(灰)」の語を必ず残す → Stage 2 薬草畑への伏線)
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
        .rectangle(
          Math.random() * 960,
          Math.random() * 640,
          2,
          14,
          0xa7c8d8,
          0.7
        )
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
  // 60分後: つづく(Stage 2 へ)
  // ─────────────────────────────────────────
  private async ending() {
    G.set('ended');
    await this.wait(1200);
    this.ui.busy = true;
    const cam = this.cameras.main;
    cam.fadeOut(2000, 30, 36, 52);
    await this.wait(2200);

    const c = this.add.container(0, 0).setScrollFactor(0).setDepth(200);
    c.add(this.add.rectangle(480, 320, 960, 640, 0x2a3348));
    c.add(
      this.add
        .text(480, 150, 'だいいちまく 「みずの ものがたり」', {
          fontFamily: FONT,
          fontSize: '26px',
          color: '#faf5e6'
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
          color: '#d8cfae',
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
          { fontFamily: FONT, fontSize: '17px', color: '#e8c96a' }
        )
        .setOrigin(0.5)
    );
    c.add(
      this.add
        .text(480, 530, 'つづく ―― Stage 2「あおいの しま」', {
          fontFamily: FONT,
          fontSize: '22px',
          color: '#faf5e6'
        })
        .setOrigin(0.5)
    );
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 1500 });
    cam.fadeIn(10, 30, 36, 52);
  }

  // ─────────────────────────────────────────
  // update: 移動と近接判定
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

    // 近接POI
    this.nearPoi = null;
    if (!this.ui.busy && !G.has('ended')) {
      let best: Poi | null = null;
      let bestD = Infinity;
      for (const p of this.pois) {
        if (!p.active()) continue;
        const d = Phaser.Math.Distance.Between(
          this.player.x,
          this.player.y,
          p.x,
          p.y
        );
        if (d < p.radius && d < bestD) {
          best = p;
          bestD = d;
        }
      }
      this.nearPoi = best;
    }
    if (this.nearPoi) {
      this.prompt
        .setVisible(true)
        .setText(`E: ${this.nearPoi.label}`)
        .setPosition(this.nearPoi.x - 30, this.nearPoi.y - 60);
      if (Phaser.Input.Keyboard.JustDown(this.wasd.E)) {
        const poi = this.nearPoi;
        this.prompt.setVisible(false);
        poi.onInteract();
      }
    } else {
      this.prompt.setVisible(false);
    }
  }

  private wait(ms: number) {
    return new Promise<void>((r) => this.time.delayedCall(ms, () => r()));
  }
}
