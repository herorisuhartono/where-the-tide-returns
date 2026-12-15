// Interface symbols, not inventory illustrations. They inherit text color and scale crisply.
const strokes = {
  play: 'M8 5v14l11-7z',
  flag: 'M5 21V4m0 1c5-4 9 4 14 0v10c-5 4-9-4-14 0',
  help: 'M3 5a9 9 0 0 1 9 2 9 9 0 0 1 9-2v14a9 9 0 0 0-9 2 9 9 0 0 0-9-2zM12 7v14',
  settings: 'M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-6 2v4',
  save: 'M4 3h13l3 3v15H4zm4 0v6h8V3m-8 18v-7h8v7',
  quit: 'M10 4H4v16h6m5-13 5 5-5 5m5-5H8',
  back: 'm10 5-7 7 7 7m-7-7h17',
  close: 'm6 6 12 12M18 6 6 18',
  health: 'M20.9 5.9c2 2 1.5 5-.5 7.2L12 21l-8.4-7.9c-2-2.3-2.5-5.2-.5-7.2 2.3-2.3 6.2-2 8.9 1 2.7-3 6.6-3.3 8.9-1Z',
  hunger: 'M5 3v5a3 3 0 0 0 6 0V3M8 3v18m11-18c-3 2-4 6-4 10h4m0-10v18',
  thirst: 'M12 2c2 4 7 9 7 13a7 7 0 0 1-14 0c0-4 5-9 7-13Zm-4 13a4 4 0 0 0 2 3.5',
  warmth: 'M12 2c1 5 7 8 7 13a7 7 0 1 1-14 0c0-2 1-4 3-6 0 3 1 4 2 4 2-2 3-5 2-11Zm0 13c-1 1-2 2-2 3a2 2 0 1 0 4 0c0-1-1-2-2-3Z',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M20.5 15.4A9 9 0 0 1 8.6 3.5 9 9 0 1 0 20.5 15.4Z',
  wave: 'M2 7c3-4 7 4 10 0s7 4 10 0M2 12c3-4 7 4 10 0s7 4 10 0M2 17c3-4 7 4 10 0s7 4 10 0',
  pack: 'M9 6V5a3 3 0 0 1 6 0v1M8 6h8a4 4 0 0 1 4 4v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V10a4 4 0 0 1 4-4Zm-4 8h16M8 14v2m8-2v2',
  chart: 'm3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Zm6-3v15m6-12v15',
  lamp: 'm3 9 9-4v14l-9-4zM12 12h9M16 8l4-2m-4 10 4 2',
} as const

export type Icon = keyof typeof strokes
export function icon(id: Icon, asArt = false) {
  return `<svg class="gui${asArt ? ' art' : ''}" data-icon="${id}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${strokes[id]}"/></svg>`
}

export const actionIcons: Partial<Record<string, Icon>> = {
  begin: 'play', load: 'play', new: 'flag', help: 'help', settings: 'settings',
  save: 'save', menu: 'quit', eat: 'hunger', drink: 'thirst',
}
