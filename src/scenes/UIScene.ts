/**
 * UIScene — 画面上のすべてのUI。
 *
 * 実装対象(Log Spec v1.0 §9 MVP必須★★★):
 * - 7型データ構造(プロトタイプでは4型: 発見/失敗/実験中/達成)
 * - 時系列ビュー
 * - ★ふしぎビュー(まだの問い / ほどけたもの / ためしてること)
 * - 個別エントリー表示
 * - Log+ 通知
 *
 * テキストは全てひらがな主体(年齢別3モードは将来対応、READMEに記載)
 */

import Phaser from 'phaser';
import { G, bus, LogEntry, TYPE_ICON } from '../state';

const W = 960;
const H = 640;
const FONT = '"Hiragino Maru Gothic ProN", "BIZ UDGothic", "Yu Gothic", sans-serif';

export interface ChoiceOption {
  label: string;
  disabled?: boolean;
}

export class UIScene extends Phaser.Scene {
  private textboxBg!: Phaser.GameObjects.Rectangle;
  private textboxText!: Phaser.GameObjects.Text;
  private advanceHint!: Phaser.GameObjects.Text;
  private clockText!: Phaser.GameObjects.Text;
  private logBtn!: Phaser.GameObjects.Container;
  private logPlus!: Phaser.GameObjects.Text;
  private speedBtn!: Phaser.GameObjects.Text;
  private notifyText!: Phaser.GameObjects.Text;

  private logOverlay?: Phaser.GameObjects.Container;
  private logTab: 'time' | 'fushigi' = 'time';

  /** モーダルUIが開いているか(ワールド側は移動停止) */
  busy = false;

  constructor() {
    super('ui');
  }

  create() {
    // ── 時計
    this.clockText = this.add
      .text(W - 16, 14, G.clockText, {
        fontFamily: FONT,
        fontSize: '17px',
        color: '#4a3f2e',
        backgroundColor: '#f5ecd8',
        padding: { x: 10, y: 5 }
      })
      .setOrigin(1, 0)
      .setDepth(50);

    // ── 時間速度(プロトタイプ検証用、製品には出さない)
    this.speedBtn = this.add
      .text(W - 16, 48, '⏩ x1', {
        fontFamily: FONT,
        fontSize: '13px',
        color: '#6b6152',
        backgroundColor: '#f5ecd8',
        padding: { x: 8, y: 4 }
      })
      .setOrigin(1, 0)
      .setDepth(50)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        G.speed = G.speed === 2 ? 8 : 2;
        this.speedBtn.setText(G.speed === 2 ? '⏩ x1' : '⏩ x4');
      });

    // ── Log ボタン
    const logBg = this.add
      .rectangle(0, 0, 92, 36, 0xf5ecd8)
      .setStrokeStyle(2, 0xc9b98f)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.toggleLog());
    const logLabel = this.add
      .text(0, 0, '📖 Log', { fontFamily: FONT, fontSize: '17px', color: '#4a3f2e' })
      .setOrigin(0.5);
    this.logBtn = this.add.container(66, 32, [logBg, logLabel]).setDepth(50);

    // ── Log+ 通知(控えめな光)
    this.logPlus = this.add
      .text(120, 22, 'Log+', {
        fontFamily: FONT,
        fontSize: '15px',
        color: '#b8860b'
      })
      .setDepth(50)
      .setAlpha(0);

    // ── 画面中央上の通知
    this.notifyText = this.add
      .text(W / 2, 70, '', {
        fontFamily: FONT,
        fontSize: '16px',
        color: '#4a3f2e',
        backgroundColor: '#f5ecd8ee',
        padding: { x: 14, y: 8 }
      })
      .setOrigin(0.5)
      .setDepth(55)
      .setAlpha(0);

    // ── 地の文テキストボックス(下部)
    this.textboxBg = this.add
      .rectangle(W / 2, H - 78, W - 60, 120, 0xfaf5e6, 0.96)
      .setStrokeStyle(2, 0xc9b98f)
      .setDepth(60)
      .setVisible(false);
    this.textboxText = this.add
      .text(60, H - 128, '', {
        fontFamily: FONT,
        fontSize: '20px',
        color: '#3d3428',
        lineSpacing: 10,
        wordWrap: { width: W - 140 }
      })
      .setDepth(61)
      .setVisible(false);
    this.advanceHint = this.add
      .text(W - 52, H - 34, '▼', { fontFamily: FONT, fontSize: '16px', color: '#a3906a' })
      .setDepth(61)
      .setVisible(false);
    this.tweens.add({
      targets: this.advanceHint,
      y: H - 30,
      duration: 500,
      yoyo: true,
      repeat: -1
    });

    bus.on('clock', () => this.clockText.setText(G.clockText));
    bus.on('log-added', () => this.flashLogPlus());
  }

  // ─────────────────────────────────────────
  // 地の文(クリック/スペースで送る)
  // ─────────────────────────────────────────
  say(lines: string[]): Promise<void> {
    this.busy = true;
    return new Promise((resolve) => {
      let i = 0;
      const show = () => {
        this.textboxBg.setVisible(true);
        this.textboxText.setVisible(true).setText(lines[i]);
        this.advanceHint.setVisible(true);
      };
      const advance = () => {
        i++;
        if (i < lines.length) {
          show();
        } else {
          cleanup();
          this.textboxBg.setVisible(false);
          this.textboxText.setVisible(false);
          this.advanceHint.setVisible(false);
          this.busy = false;
          resolve();
        }
      };
      const onPointer = () => advance();
      const onKey = (e: KeyboardEvent) => {
        if (e.code === 'Space' || e.code === 'Enter') advance();
      };
      const cleanup = () => {
        this.input.off('pointerdown', onPointer);
        this.input.keyboard?.off('keydown', onKey as any);
      };
      // 少し遅らせて登録(直前のクリックを拾わないため)
      this.time.delayedCall(120, () => {
        this.input.on('pointerdown', onPointer);
        this.input.keyboard?.on('keydown', onKey as any);
      });
      show();
    });
  }

  // ─────────────────────────────────────────
  // 選択肢パネル(Bundle 2 選択肢5原則: 常に「はなれる」等、2〜5個、動詞)
  // ─────────────────────────────────────────
  choose(options: ChoiceOption[]): Promise<number> {
    this.busy = true;
    return new Promise((resolve) => {
      const items: Phaser.GameObjects.GameObject[] = [];
      const panelH = options.length * 46 + 24;
      const panelY = H - 90 - panelH / 2 - 60;
      const bg = this.add
        .rectangle(W / 2, panelY, 420, panelH, 0xfaf5e6, 0.97)
        .setStrokeStyle(2, 0xc9b98f)
        .setDepth(70);
      items.push(bg);

      let selected = options.findIndex((o) => !o.disabled);
      const labels: Phaser.GameObjects.Text[] = [];

      const render = () => {
        labels.forEach((t, i) => {
          const o = options[i];
          if (o.disabled) {
            t.setColor('#b8ab8f');
            t.setText(`   ${o.label}`);
          } else if (i === selected) {
            t.setColor('#3d3428');
            t.setText(`▷ ${o.label}`);
          } else {
            t.setColor('#6b6152');
            t.setText(`   ${o.label}`);
          }
        });
      };

      options.forEach((o, i) => {
        const t = this.add
          .text(W / 2 - 180, panelY - panelH / 2 + 22 + i * 46, '', {
            fontFamily: FONT,
            fontSize: '20px',
            color: '#3d3428'
          })
          .setDepth(71);
        if (!o.disabled) {
          t.setInteractive({ useHandCursor: true })
            .on('pointerover', () => {
              selected = i;
              render();
            })
            .on('pointerdown', () => finish(i));
        }
        labels.push(t);
        items.push(t);
      });
      render();

      const onKey = (e: KeyboardEvent) => {
        if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
          const dir = e.code === 'ArrowUp' ? -1 : 1;
          let next = selected;
          for (let step = 0; step < options.length; step++) {
            next = (next + dir + options.length) % options.length;
            if (!options[next].disabled) break;
          }
          selected = next;
          render();
        } else if (e.code === 'Space' || e.code === 'Enter') {
          finish(selected);
        }
      };
      this.input.keyboard?.on('keydown', onKey as any);

      const finish = (i: number) => {
        this.input.keyboard?.off('keydown', onKey as any);
        items.forEach((it) => it.destroy());
        this.busy = false;
        resolve(i);
      };
    });
  }

  // ─────────────────────────────────────────
  // Log+ 通知(控えめ)
  // ─────────────────────────────────────────
  flashLogPlus() {
    this.logPlus.setAlpha(1);
    this.tweens.add({
      targets: this.logPlus,
      alpha: 0,
      delay: 1800,
      duration: 800
    });
    this.tweens.add({
      targets: this.logBtn,
      scale: { from: 1, to: 1.12 },
      duration: 180,
      yoyo: true,
      repeat: 1
    });
  }

  notify(text: string) {
    this.notifyText.setText(text).setAlpha(0);
    this.tweens.add({ targets: this.notifyText, alpha: 1, duration: 300 });
    this.tweens.add({
      targets: this.notifyText,
      alpha: 0,
      delay: 3200,
      duration: 600
    });
  }

  /** ★ふしぎ「ほどけた!」演出 */
  hodoketa(entry: LogEntry): Promise<void> {
    return new Promise((resolve) => {
      const c = this.add.container(W / 2, H / 2 - 40).setDepth(90);
      const bg = this.add
        .rectangle(0, 0, 520, 170, 0xfff8e0, 0.98)
        .setStrokeStyle(3, 0xd9b850);
      const star = this.add
        .text(0, -50, '★ ほどけた!', {
          fontFamily: FONT,
          fontSize: '28px',
          color: '#b8860b'
        })
        .setOrigin(0.5);
      const q = this.add
        .text(0, 0, `「${entry.pending}」`, {
          fontFamily: FONT,
          fontSize: '19px',
          color: '#6b6152'
        })
        .setOrigin(0.5);
      const a = this.add
        .text(0, 40, `→ ${entry.resolvedBy ? G.find(entry.resolvedBy)?.title ?? '' : ''}`, {
          fontFamily: FONT,
          fontSize: '20px',
          color: '#3d3428'
        })
        .setOrigin(0.5);
      c.add([bg, star, q, a]);
      c.setScale(0.6).setAlpha(0);
      this.tweens.add({
        targets: c,
        scale: 1,
        alpha: 1,
        duration: 350,
        ease: 'Back.Out'
      });
      this.time.delayedCall(2600, () => {
        this.tweens.add({
          targets: c,
          alpha: 0,
          duration: 400,
          onComplete: () => {
            c.destroy();
            resolve();
          }
        });
      });
    });
  }

  // ─────────────────────────────────────────
  // Log オーバーレイ(時系列ビュー / ★ふしぎビュー)
  // ─────────────────────────────────────────
  toggleLog() {
    if (this.logOverlay) {
      this.logOverlay.destroy();
      this.logOverlay = undefined;
      this.busy = false;
      return;
    }
    if (this.busy) return;
    this.busy = true;
    this.buildLog();
  }

  private buildLog() {
    const c = this.add.container(0, 0).setDepth(80);
    const dim = this.add
      .rectangle(W / 2, H / 2, W, H, 0x2a2418, 0.45)
      .setInteractive();
    const panel = this.add
      .rectangle(W / 2, H / 2, 640, 520, 0xfaf3df, 0.99)
      .setStrokeStyle(3, 0xc9b98f);
    const title = this.add
      .text(W / 2, H / 2 - 234, '📖 Log', {
        fontFamily: FONT,
        fontSize: '22px',
        color: '#4a3f2e'
      })
      .setOrigin(0.5);

    const tabTime = this.add
      .text(W / 2 - 140, H / 2 - 196, 'じかん', {
        fontFamily: FONT,
        fontSize: '18px',
        color: this.logTab === 'time' ? '#3d3428' : '#a3906a',
        backgroundColor: this.logTab === 'time' ? '#f0e2bb' : undefined,
        padding: { x: 12, y: 5 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        this.logTab = 'time';
        this.rebuildLog();
      });
    const tabFushigi = this.add
      .text(W / 2 + 10, H / 2 - 196, '★ ふしぎ', {
        fontFamily: FONT,
        fontSize: '18px',
        color: this.logTab === 'fushigi' ? '#3d3428' : '#a3906a',
        backgroundColor: this.logTab === 'fushigi' ? '#f0e2bb' : undefined,
        padding: { x: 12, y: 5 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        this.logTab = 'fushigi';
        this.rebuildLog();
      });

    const close = this.add
      .text(W / 2 + 290, H / 2 - 234, '✕', {
        fontFamily: FONT,
        fontSize: '22px',
        color: '#a3906a'
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.toggleLog());

    const body = this.add
      .text(W / 2 - 290, H / 2 - 168, '', {
        fontFamily: FONT,
        fontSize: '16px',
        color: '#3d3428',
        lineSpacing: 8,
        wordWrap: { width: 580 }
      })
      .setName('logbody');

    c.add([dim, panel, title, tabTime, tabFushigi, close, body]);
    this.logOverlay = c;
    this.populateLogBody(body);
  }

  /** タブ切替時に作り直す */
  private rebuildLog() {
    if (this.logOverlay) {
      this.logOverlay.destroy();
      this.logOverlay = undefined;
    }
    this.buildLog();
  }

  private populateLogBody(body: Phaser.GameObjects.Text) {
    if (this.logTab === 'time') {
      if (G.entries.length === 0) {
        body.setText('まだ なにも かいていない。');
        return;
      }
      const lines = G.entries
        .slice(-9)
        .map((e) => {
          const icon = e.experimenting ? '🧪' : TYPE_ICON[e.type];
          const pend =
            e.pending && !e.resolved && !e.experimenting
              ? `\n   ★ ${e.pending} … いつか わかるかも`
              : '';
          const solved = e.resolved ? '\n   ★ ほどけた!' : '';
          return `${icon} ${e.title}  (${e.stamp})\n   ${e.body.replace(/\n/g, '\n   ')}${pend}${solved}`;
        })
        .join('\n\n');
      body.setText(lines);
    } else {
      const pend = G.pendingList;
      const exp = G.experimentList;
      const res = G.resolvedList;
      let t = `★ まだの といかけ: ${pend.length}こ\n`;
      pend.forEach((e) => (t += `   ・${e.pending}\n`));
      if (exp.length) {
        t += `\n🧪 ためしてる こと: ${exp.length}こ\n`;
        exp.forEach((e) => (t += `   ・${e.body.split('\n')[0]}\n`));
      }
      t += `\n✨ ほどけた もの: ${res.length}こ\n`;
      res.forEach(
        (e) =>
          (t += `   ・${e.pending} → ${e.resolvedBy ? G.find(e.resolvedBy)?.title : ''}\n`)
      );
      body.setText(t);
    }
  }
}
