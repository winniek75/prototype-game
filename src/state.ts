/**
 * Questverse プロトタイプ — グローバル状態
 *
 * Bundle 2 準拠:
 * - ゲージなし(体力・空腹・喉の渇きの数値は存在しない)
 * - 時間はアクション駆動+ゆるい環境時計
 * - 失敗は学び、Log に刻まれる
 */

import Phaser from 'phaser';

/** シーン間イベントバス */
export const bus = new Phaser.Events.EventEmitter();

// ─────────────────────────────────────────────
// Log(Log Spec v1.0 準拠・プロトタイプ簡易版)
// ─────────────────────────────────────────────

export type LogType = 'discovery' | 'failure' | 'experiment' | 'achievement';

export interface LogEntry {
  id: string;
  type: LogType;
  title: string;
  body: string;
  /** ★いつかわかるかも(未回収の問い) */
  pending?: string;
  /** 回収済みか */
  resolved?: boolean;
  /** どのエントリーが回収したか */
  resolvedBy?: string;
  /** 実験中か */
  experimenting?: boolean;
  /** 記録時のゲーム内時刻表示 */
  stamp: string;
}

export const TYPE_ICON: Record<LogType, string> = {
  discovery: '🔖',
  failure: '⚠️',
  experiment: '🧪',
  achievement: '⭐'
};

// ─────────────────────────────────────────────
// ゲーム状態
// ─────────────────────────────────────────────

class GameState {
  /** ゲーム内分(0〜1439) */
  minutes = 7 * 60;
  day = 1;
  /** 時間速度(実1秒あたりのゲーム内分) */
  speed = 2;

  entries: LogEntry[] = [];
  inventory = new Map<string, number>();
  flags = new Set<string>();

  reset() {
    this.minutes = 7 * 60;
    this.day = 1;
    this.speed = 2;
    this.entries = [];
    this.inventory = new Map();
    this.flags = new Set();
  }

  has(flag: string) {
    return this.flags.has(flag);
  }
  set(flag: string) {
    this.flags.add(flag);
    bus.emit('flag', flag);
  }

  hasItem(item: string) {
    return (this.inventory.get(item) ?? 0) > 0;
  }
  count(item: string) {
    return this.inventory.get(item) ?? 0;
  }
  gain(item: string, n = 1) {
    this.inventory.set(item, this.count(item) + n);
    bus.emit('inventory');
    bus.emit('item-gained', item);
  }
  remove(item: string, n = 1) {
    const c = this.count(item) - n;
    if (c > 0) this.inventory.set(item, c);
    else this.inventory.delete(item);
    bus.emit('inventory');
  }

  /** 時刻表示文字列 */
  get clockText(): string {
    const h = Math.floor(this.minutes / 60);
    const m = this.minutes % 60;
    let band = 'あさ';
    if (h >= 10 && h < 16) band = 'ひる';
    else if (h >= 16 && h < 19) band = 'ゆうがた';
    else if (h >= 19 || h < 5) band = 'よる';
    return `${this.day}にちめ ${band} ${h}:${m.toString().padStart(2, '0')}`;
  }

  get phase(): 'morning' | 'day' | 'evening' | 'night' {
    const h = this.minutes / 60;
    if (h >= 19 || h < 5) return 'night';
    if (h >= 16) return 'evening';
    if (h >= 10) return 'day';
    return 'morning';
  }

  addMinutes(min: number) {
    this.minutes += min;
    if (this.minutes >= 1440) {
      this.minutes -= 1440;
      this.day += 1;
    }
    bus.emit('clock');
  }

  setTime(day: number, h: number, m = 0) {
    this.day = day;
    this.minutes = h * 60 + m;
    bus.emit('clock');
  }

  addLog(e: Omit<LogEntry, 'stamp'>): LogEntry {
    const entry: LogEntry = { ...e, stamp: this.clockText };
    this.entries.push(entry);
    bus.emit('log-added', entry);
    return entry;
  }

  find(id: string) {
    return this.entries.find((e) => e.id === id);
  }

  /**
   * ★ふしぎ 回収処理 — 「ほどけた!」
   * Log Spec v1.0 §4 ★いつかわかるかも メカニクス
   */
  resolvePending(targetId: string, byId: string) {
    const t = this.find(targetId);
    if (t && t.pending && !t.resolved) {
      t.resolved = true;
      t.resolvedBy = byId;
      bus.emit('pending-resolved', t);
    }
  }

  get pendingList() {
    return this.entries.filter((e) => e.pending && !e.resolved && !e.experimenting);
  }
  get resolvedList() {
    return this.entries.filter((e) => e.pending && e.resolved);
  }
  get experimentList() {
    return this.entries.filter((e) => e.experimenting);
  }
}

export const G = new GameState();
