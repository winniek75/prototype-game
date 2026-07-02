/**
 * アイテム定義 — 世界で拾えて、インベントリから使える。
 * アイコンは絵文字プレースホルダー(最終アートで差し替え)。
 */

export interface ItemDef {
  name: string;
  icon: string;
  desc: string;
  /** インベントリから直接つかえるアクション */
  action?: string;
}

export const ITEMS: Record<string, ItemDef> = {
  やしのみ: {
    name: 'やしの み',
    icon: '🥥',
    desc: 'なかで みずの おとが する。',
    action: 'わって のむ'
  },
  からのうつわ: {
    name: 'からの うつわ',
    icon: '🥣',
    desc: 'やしの からの うつわ。なにか いれられそう。'
  },
  うみみずのうつわ: {
    name: 'うみみずの うつわ',
    icon: '💧',
    desc: 'うみの みずが はいって いる。',
    action: 'なめて みる'
  },
  かいがら: {
    name: 'かいがら',
    icon: '🐚',
    desc: 'ちいさな うつわに なりそう。'
  },
  えだ: {
    name: 'えだ',
    icon: '🪵',
    desc: 'ながくて じょうぶ。たたいたり、もやしたり。'
  },
  かわいたくさ: {
    name: 'かわいた くさ',
    icon: '🌾',
    desc: 'かるくて パリパリ。よく もえそうだ。'
  },
  ひうちいし: {
    name: 'ひうちいし',
    icon: '🪨',
    desc: 'うちつけると ひばなが とぶ。'
  },
  きのみ: {
    name: 'きのみ',
    icon: '🫐',
    desc: 'あかるい いろの きのみ。',
    action: 'たべる'
  },
  おおきなはっぱ: {
    name: 'おおきな はっぱ',
    icon: '🍃',
    desc: 'てのひらより おおきい。みずを うけられそう。'
  }
};
