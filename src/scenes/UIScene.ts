/**
 * UIScene — 「チル&ポップ」方向の丸いUI (v0.2)
 *
 * デザイントークン:
 *   ベース   : クリーム 0xfff8ec
 *   ふち     : やわらかい茶 0xe0cba4(太め 3px、角丸 16〜22)
 *   アクセント: ミント 0xa8dcc8 / コーラル 0xf2a68c / はちみつ 0xf0c96a
 *   文字     : #4a3f2e
 *   動き     : ぽこっと弾む(Back.Out のスケールイン、控えめなバウンス)
 *
 * 機能は v0.1 と同じ(say / choose / notify / hodoketa / Log 時系列+★ふしぎ)。
 */

import Phaser from 'phaser';
import { G, bus, LogEntry, TYPE_ICON } from '../state';
import { ITEMS } from '../items';

const W = 960;
const H = 640;
const FONT = '"Hiragino Maru Gothic ProN", "BIZ UDGothic", "Yu Gothic", sans-serif';

const COL = {
  cream: 0xfff8ec,
  edge: 0xe0cba4,
  mint: 0xa8dcc8,
  mintDeep: 0x7cc0a4,
  coral: 0xf2a68c,
  honey: 0xf0c96a,
  ink: '#4a3f2e',
  inkSoft: '#7a6c52',
  disabled: '#c2b394'
};

export interface ChoiceOption {
  label: string;
  disabled?: boolean;
}

/** 角丸パネルを Graphics で描く */
function roundedPanel(
  scene: Phaser.Scene,
  w: number,
  h: number,
  radius: number,
  fill: number,
  edge?: number,
  edgeWidth = 3
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  if (edge !== undefined) {
    g.fillStyle(edge, 1).fillRoundedRect(-w / 2, -h / 2, w, h, radius);
    g.fillStyle(fill, 1).fillRoundedRect(
      -w / 2 + edgeWidth,
      -h / 2 + edgeWidth,
      w - edgeWidth * 2,
      h - edgeWidth * 2,
      Math.max(4, radius - edgeWidth)
    );
  } else {
    g.fillStyle(fill, 1).fillRoundedRect(-w / 2, -h / 2, w, h, radius);
  }
  return g;
}

/** ぽこっと出す */
function popIn(
  scene: Phaser.Scene,
  target: Phaser.GameObjects.Container,
  delay = 0
) {
  target.setScale(0.7).setAlpha(0);
  scene.tweens.add({
    targets: target,
    scale: 1,
    alpha: 1,
    delay,
    duration: 260,
    ease: 'Back.Out'
  });
}

export class UIScene extends Phaser.Scene {
  private textboxC?: Phaser.GameObjects.Container;
  private textboxText!: Phaser.GameObjects.Text;
  private advanceHint!: Phaser.GameObjects.Text;
  private clockText!: Phaser.GameObjects.Text;
  private clockC!: Phaser.GameObjects.Container;
  private logBtn!: Phaser.GameObjects.Container;
  private logPlus!: Phaser.GameObjects.Container;
  private speedLabel!: Phaser.GameObjects.Text;
  private notifyC?: Phaser.GameObjects.Container;

  private logOverlay?: Phaser.GameObjects.Container;
  private logTab: 'time' | 'fushigi' = 'time';
  private invBar?: Phaser.GameObjects.Container;
  private itemMenu?: Phaser.GameObjects.Container;

  busy = false;

  constructor() {
    super('ui');
  }

  create() {
    // ── 時計(丸ピルバッジ)
    this.clockText = this.add
      .text(0, 0, G.clockText, { fontFamily: FONT, fontSize: '16px', color: COL.ink })
      .setOrigin(0.5);
    const clockBg = roundedPanel(this, 230, 38, 19, COL.cream, COL.edge);
    this.clockC = this.add
      .container(W - 135, 32, [clockBg, this.clockText])
      .setDepth(50);

    // ── 時間速度ピル(検証用)
    this.speedLabel = this.add
      .text(0, 0, '⏩ x1', { fontFamily: FONT, fontSize: '14px', color: COL.inkSoft })
      .setOrigin(0.5);
    const spBg = roundedPanel(this, 84, 32, 16, COL.cream, COL.edge);
    const spC = this.add
      .container(W - 62, 76, [spBg, this.speedLabel])
      .setDepth(50)
      .setSize(84, 32)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        G.speed = G.speed === 2 ? 8 : 2;
        this.speedLabel.setText(G.speed === 2 ? '⏩ x1' : '⏩ x4');
        this.tweens.add({ targets: spC, scale: 1.1, duration: 100, yoyo: true });
      });

    // ── Log ボタン(まる)
    const logCircle = this.add.graphics();
    logCircle.fillStyle(COL.edge, 1).fillCircle(0, 0, 30);
    logCircle.fillStyle(COL.cream, 1).fillCircle(0, 0, 26);
    const logIcon = this.add
      .text(0, -2, '📖', { fontSize: '24px' })
      .setOrigin(0.5);
    const logWord = this.add
      .text(0, 18, 'Log', { fontFamily: FONT, fontSize: '11px', color: COL.inkSoft })
      .setOrigin(0.5);
    this.logBtn = this.add
      .container(48, 46, [logCircle, logIcon, logWord])
      .setDepth(50)
      .setSize(60, 60)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.toggleLog());
    // ゆったり呼吸
    this.tweens.add({
      targets: this.logBtn,
      scale: { from: 1, to: 1.03 },
      duration: 1600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.InOut'
    });

    // ── Log+ 通知バッジ
    const plusBg = roundedPanel(this, 68, 28, 14, COL.honey, COL.edge, 2);
    const plusT = this.add
      .text(0, 0, 'Log+', { fontFamily: FONT, fontSize: '14px', color: '#5a4a22' })
      .setOrigin(0.5);
    this.logPlus = this.add
      .container(112, 32, [plusBg, plusT])
      .setDepth(51)
      .setAlpha(0);

    bus.on('clock', () => this.clockText.setText(G.clockText));
    bus.on('log-added', () => this.flashLogPlus());
    bus.on('inventory', () => this.refreshInvBar());
    this.refreshInvBar();
  }

  // ─────────────────────────────────────────
  // インベントリバー(左下、丸スロット、クリックで つかう)
  // ─────────────────────────────────────────
  private refreshInvBar() {
    if (this.invBar) this.invBar.destroy();
    if (this.itemMenu) {
      this.itemMenu.destroy();
      this.itemMenu = undefined;
    }
    const items = Array.from(G.inventory.entries()).slice(0, 9);
    const slot = 58;
    const gap = 8;
    const children: Phaser.GameObjects.GameObject[] = [];

    items.forEach(([id, count], i) => {
      const def = ITEMS[id];
      if (!def) return;
      const x = i * (slot + gap);
      const g = this.add.graphics();
      g.fillStyle(COL.edge, 1).fillRoundedRect(x - slot / 2, -slot / 2, slot, slot, 16);
      g.fillStyle(COL.cream, 1).fillRoundedRect(
        x - slot / 2 + 3,
        -slot / 2 + 3,
        slot - 6,
        slot - 6,
        13
      );
      const icon = this.add
        .text(x, -4, def.icon, { fontSize: '26px' })
        .setOrigin(0.5);
      children.push(g, icon);
      if (count > 1) {
        const cg = this.add.graphics();
        cg.fillStyle(COL.coral, 1).fillCircle(x + 19, 18, 11);
        const ct = this.add
          .text(x + 19, 17, `${count}`, {
            fontFamily: FONT,
            fontSize: '13px',
            color: '#fff'
          })
          .setOrigin(0.5);
        children.push(cg, ct);
      }
      const hit = this.add
        .rectangle(x, 0, slot, slot, 0xffffff, 0.001)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', (p: Phaser.Input.Pointer, lx: number, ly: number, ev: Phaser.Types.Input.EventData) => {
          ev.stopPropagation();
          this.openItemMenu(id, 34 + x, H - 92);
        });
      children.push(hit);
    });

    this.invBar = this.add
      .container(34, H - 44, children)
      .setDepth(52);
  }

  /** アイテムメニュー: なまえ+説明+アクション */
  private openItemMenu(id: string, x: number, y: number) {
    if (this.busy) return;
    if (this.itemMenu) {
      this.itemMenu.destroy();
      this.itemMenu = undefined;
    }
    const def = ITEMS[id];
    if (!def) return;

    const name = this.add
      .text(0, -52, `${def.icon} ${def.name}`, {
        fontFamily: FONT,
        fontSize: '17px',
        color: COL.ink
      })
      .setOrigin(0.5);
    const desc = this.add
      .text(0, -24, def.desc, {
        fontFamily: FONT,
        fontSize: '14px',
        color: COL.inkSoft,
        wordWrap: { width: 230 },
        align: 'center'
      })
      .setOrigin(0.5, 0.5);

    const parts: Phaser.GameObjects.GameObject[] = [];
    const panelH = def.action ? 140 : 96;
    const bg = roundedPanel(this, 270, panelH, 22, COL.cream, COL.edge, 3);
    parts.push(bg, name, desc);

    if (def.action) {
      const ag = this.add.graphics();
      ag.fillStyle(COL.mintDeep, 1).fillRoundedRect(-95, 16, 190, 40, 20);
      ag.fillStyle(COL.mint, 1).fillRoundedRect(-92, 19, 184, 34, 17);
      const at = this.add
        .text(0, 36, def.action, {
          fontFamily: FONT,
          fontSize: '16px',
          color: COL.ink
        })
        .setOrigin(0.5);
      const ahit = this.add
        .rectangle(0, 36, 190, 40, 0xffffff, 0.001)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', (p: Phaser.Input.Pointer, lx: number, ly: number, ev: Phaser.Types.Input.EventData) => {
          ev.stopPropagation();
          this.closeItemMenu();
          bus.emit('use-item', id);
        });
      parts.push(ag, at, ahit);
    }

    const c = this.add
      .container(Math.max(150, Math.min(x, W - 150)), y - panelH / 2, parts)
      .setDepth(75);
    this.itemMenu = c;
    popIn(this, c);

    // メニューの外をクリックで閉じる
    this.time.delayedCall(100, () => {
      this.input.once('pointerdown', () => this.closeItemMenu());
    });
  }

  private closeItemMenu() {
    if (this.itemMenu) {
      const m = this.itemMenu;
      this.itemMenu = undefined;
      this.tweens.add({
        targets: m,
        alpha: 0,
        scale: 0.85,
        duration: 120,
        onComplete: () => m.destroy()
      });
    }
  }

  // ─────────────────────────────────────────
  // 地の文(角丸ふきだし)
  // ─────────────────────────────────────────
  say(lines: string[]): Promise<void> {
    this.busy = true;
    return new Promise((resolve) => {
      const bg = roundedPanel(this, W - 80, 128, 26, COL.cream, COL.edge, 4);
      this.textboxText = this.add
        .text(-(W - 80) / 2 + 34, -36, '', {
          fontFamily: FONT,
          fontSize: '21px',
          color: COL.ink,
          lineSpacing: 11,
          wordWrap: { width: W - 170 }
        });
      this.advanceHint = this.add
        .text((W - 80) / 2 - 36, 40, '▼', {
          fontFamily: FONT,
          fontSize: '15px',
          color: '#c9a86a'
        })
        .setOrigin(0.5);
      this.tweens.add({
        targets: this.advanceHint,
        y: 45,
        duration: 480,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.InOut'
      });
      this.textboxC = this.add
        .container(W / 2, H - 86, [bg, this.textboxText, this.advanceHint])
        .setDepth(60);
      popIn(this, this.textboxC);

      let i = 0;
      const show = () => {
        this.textboxText.setText(lines[i]);
        // 小さくぽこっ
        this.tweens.add({
          targets: this.textboxC,
          scale: { from: 0.985, to: 1 },
          duration: 130,
          ease: 'Back.Out'
        });
      };
      const advance = () => {
        i++;
        if (i < lines.length) {
          show();
        } else {
          cleanup();
          const c = this.textboxC!;
          this.tweens.add({
            targets: c,
            scale: 0.85,
            alpha: 0,
            duration: 150,
            onComplete: () => c.destroy()
          });
          this.textboxC = undefined;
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
      this.time.delayedCall(120, () => {
        this.input.on('pointerdown', onPointer);
        this.input.keyboard?.on('keydown', onKey as any);
      });
      show();
    });
  }

  // ─────────────────────────────────────────
  // 選択肢(丸ピルボタン、ぽこぽこ順に出る)
  // ─────────────────────────────────────────
  choose(options: ChoiceOption[]): Promise<number> {
    this.busy = true;
    return new Promise((resolve) => {
      const pills: Phaser.GameObjects.Container[] = [];
      const pillW = 470;
      const pillH = 52;
      const gap = 12;
      const totalH = options.length * (pillH + gap);
      const baseY = H - 170 - totalH;

      let selected = options.findIndex((o) => !o.disabled);

      const paint = () => {
        pills.forEach((c, i) => {
          const o = options[i];
          const g = c.getByName('bg') as Phaser.GameObjects.Graphics;
          const t = c.getByName('label') as Phaser.GameObjects.Text;
          g.clear();
          const isSel = i === selected && !o.disabled;
          const fill = o.disabled ? 0xf3ead6 : isSel ? COL.mint : COL.cream;
          const edge = isSel ? COL.mintDeep : COL.edge;
          g.fillStyle(edge, 1).fillRoundedRect(-pillW / 2, -pillH / 2, pillW, pillH, pillH / 2);
          g.fillStyle(fill, 1).fillRoundedRect(
            -pillW / 2 + 3,
            -pillH / 2 + 3,
            pillW - 6,
            pillH - 6,
            pillH / 2 - 3
          );
          t.setColor(o.disabled ? COL.disabled : COL.ink);
          t.setText(isSel ? `▶ ${o.label}` : o.label);
          c.setScale(isSel ? 1.04 : 1);
        });
      };

      options.forEach((o, i) => {
        const g = this.add.graphics().setName('bg');
        const t = this.add
          .text(0, 0, o.label, { fontFamily: FONT, fontSize: '19px', color: COL.ink })
          .setOrigin(0.5)
          .setName('label');
        const c = this.add
          .container(W / 2, baseY + i * (pillH + gap), [g, t])
          .setDepth(70)
          .setSize(pillW, pillH);
        if (!o.disabled) {
          c.setInteractive({ useHandCursor: true })
            .on('pointerover', () => {
              selected = i;
              paint();
            })
            .on('pointerdown', () => finish(i));
        }
        pills.push(c);
        popIn(this, c, i * 70); // ぽこ、ぽこ、と順に
      });
      this.time.delayedCall(options.length * 70 + 100, paint);

      const onKey = (e: KeyboardEvent) => {
        if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
          const dir = e.code === 'ArrowUp' ? -1 : 1;
          let next = selected;
          for (let s = 0; s < options.length; s++) {
            next = (next + dir + options.length) % options.length;
            if (!options[next].disabled) break;
          }
          selected = next;
          paint();
        } else if (e.code === 'Space' || e.code === 'Enter') {
          finish(selected);
        }
      };
      this.input.keyboard?.on('keydown', onKey as any);

      const finish = (i: number) => {
        this.input.keyboard?.off('keydown', onKey as any);
        // 選んだピルがひと弾みしてから消える
        const chosen = pills[i];
        this.tweens.add({
          targets: chosen,
          scale: 1.12,
          duration: 110,
          yoyo: true
        });
        pills.forEach((c, j) => {
          this.tweens.add({
            targets: c,
            alpha: 0,
            scale: 0.8,
            delay: j === i ? 200 : 60,
            duration: 140,
            onComplete: () => c.destroy()
          });
        });
        this.time.delayedCall(360, () => {
          this.busy = false;
          resolve(i);
        });
      };
    });
  }

  // ─────────────────────────────────────────
  // Log+ 通知
  // ─────────────────────────────────────────
  flashLogPlus() {
    this.logPlus.setAlpha(0).setScale(0.6);
    this.tweens.add({
      targets: this.logPlus,
      alpha: 1,
      scale: 1,
      duration: 260,
      ease: 'Back.Out'
    });
    this.tweens.add({
      targets: this.logPlus,
      alpha: 0,
      delay: 2000,
      duration: 600
    });
    this.tweens.add({
      targets: this.logBtn,
      angle: { from: -6, to: 6 },
      duration: 90,
      yoyo: true,
      repeat: 3,
      onComplete: () => this.logBtn.setAngle(0)
    });
  }

  notify(text: string) {
    if (this.notifyC) this.notifyC.destroy();
    const t = this.add
      .text(0, 0, text, { fontFamily: FONT, fontSize: '16px', color: COL.ink })
      .setOrigin(0.5);
    const w = Math.min(t.width + 48, 860);
    const bg = roundedPanel(this, w, 40, 20, COL.cream, COL.edge);
    const c = this.add.container(W / 2, 76, [bg, t]).setDepth(55);
    this.notifyC = c;
    popIn(this, c);
    this.tweens.add({
      targets: c,
      alpha: 0,
      y: 60,
      delay: 3200,
      duration: 500,
      onComplete: () => {
        if (this.notifyC === c) this.notifyC = undefined;
        c.destroy();
      }
    });
  }

  /** ★ふしぎ「ほどけた!」— ぽこっと弾んで星が散る */
  hodoketa(entry: LogEntry): Promise<void> {
    return new Promise((resolve) => {
      const bg = roundedPanel(this, 540, 190, 30, 0xfffbe8, COL.honey, 5);
      const star = this.add
        .text(0, -56, '★ ほどけた!', {
          fontFamily: FONT,
          fontSize: '30px',
          color: '#c08a1e'
        })
        .setOrigin(0.5);
      const q = this.add
        .text(0, -6, `「${entry.pending}」`, {
          fontFamily: FONT,
          fontSize: '19px',
          color: COL.inkSoft
        })
        .setOrigin(0.5);
      const a = this.add
        .text(0, 42, `→ ${entry.resolvedBy ? G.find(entry.resolvedBy)?.title ?? '' : ''}`, {
          fontFamily: FONT,
          fontSize: '21px',
          color: COL.ink
        })
        .setOrigin(0.5);
      const c = this.add
        .container(W / 2, H / 2 - 40, [bg, star, q, a])
        .setDepth(90);
      c.setScale(0.5).setAlpha(0);
      this.tweens.add({
        targets: c,
        scale: 1,
        alpha: 1,
        duration: 420,
        ease: 'Back.Out'
      });
      // 星がぽんっと散る
      const p = this.add.particles(W / 2, H / 2 - 100, 'dot', {
        speed: { min: 80, max: 200 },
        scale: { start: 1, end: 0 },
        lifespan: 800,
        quantity: 18,
        emitting: false,
        tint: [0xf0c96a, 0xa8dcc8, 0xf2a68c]
      });
      p.setDepth(91).explode(18);
      this.time.delayedCall(2700, () => {
        this.tweens.add({
          targets: c,
          alpha: 0,
          scale: 0.85,
          duration: 350,
          onComplete: () => {
            c.destroy();
            p.destroy();
            resolve();
          }
        });
      });
    });
  }

  // ─────────────────────────────────────────
  // Log オーバーレイ(角丸カード+タブピル)
  // ─────────────────────────────────────────
  toggleLog() {
    if (this.logOverlay) {
      const o = this.logOverlay;
      this.logOverlay = undefined;
      this.tweens.add({
        targets: o,
        alpha: 0,
        scale: 0.92,
        duration: 140,
        onComplete: () => o.destroy()
      });
      this.busy = false;
      return;
    }
    if (this.busy) return;
    this.busy = true;
    this.buildLog();
  }

  private rebuildLog() {
    if (this.logOverlay) {
      this.logOverlay.destroy();
      this.logOverlay = undefined;
    }
    this.buildLog();
  }

  private buildLog() {
    const dim = this.add
      .rectangle(0, 0, W, H, 0x4a3f2e, 0.35)
      .setInteractive();
    const panel = roundedPanel(this, 660, 540, 32, 0xfffaf0, COL.edge, 5);
    const title = this.add
      .text(0, -240, '📖 Log', { fontFamily: FONT, fontSize: '23px', color: COL.ink })
      .setOrigin(0.5);

    const mkTab = (x: number, label: string, key: 'time' | 'fushigi') => {
      const on = this.logTab === key;
      const g = this.add.graphics();
      g.fillStyle(on ? COL.mintDeep : COL.edge, 1).fillRoundedRect(-64, -17, 128, 34, 17);
      g.fillStyle(on ? COL.mint : COL.cream, 1).fillRoundedRect(-61, -14, 122, 28, 14);
      const t = this.add
        .text(0, 0, label, {
          fontFamily: FONT,
          fontSize: '16px',
          color: on ? COL.ink : COL.inkSoft
        })
        .setOrigin(0.5);
      return this.add
        .container(x, -196, [g, t])
        .setSize(128, 34)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => {
          this.logTab = key;
          this.rebuildLog();
        });
    };
    const tabTime = mkTab(-80, 'じかん', 'time');
    const tabFushigi = mkTab(72, '★ ふしぎ', 'fushigi');

    const closeG = this.add.graphics();
    closeG.fillStyle(COL.coral, 1).fillCircle(0, 0, 17);
    const closeT = this.add
      .text(0, -1, '✕', { fontFamily: FONT, fontSize: '17px', color: '#fff' })
      .setOrigin(0.5);
    const close = this.add
      .container(298, -240, [closeG, closeT])
      .setSize(34, 34)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.toggleLog());

    const body = this.add.text(-296, -164, '', {
      fontFamily: FONT,
      fontSize: '16px',
      color: COL.ink,
      lineSpacing: 8,
      wordWrap: { width: 592 }
    });

    const c = this.add
      .container(W / 2, H / 2, [dim, panel, title, tabTime, tabFushigi, close, body])
      .setDepth(80);
    this.logOverlay = c;
    popIn(this, c);
    this.populateLogBody(body);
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
