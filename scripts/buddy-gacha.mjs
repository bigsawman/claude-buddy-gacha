#!/usr/bin/env node
/**
 * Buddy Gacha — Claude Code Companion Re-roll Engine
 *
 * Replicates Mulberry32 + FNV-1a from Claude Code's /buddy system.
 * Renders companions in card format matching the official /buddy display.
 */

import { readFileSync, writeFileSync, unlinkSync, openSync, writeSync, closeSync } from 'fs'
import { join } from 'path'
import { randomBytes } from 'crypto'
import { execFileSync } from 'child_process'

// ─── Constants ───────────────────────────────────────────────────────

const SALT = 'friend-2026-401'

const SPECIES = [
  'duck', 'goose', 'blob', 'cat', 'dragon', 'octopus', 'owl', 'penguin',
  'turtle', 'snail', 'ghost', 'axolotl', 'capybara', 'cactus', 'robot',
  'rabbit', 'mushroom', 'chonk',
]

const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary']

const RARITY_WEIGHTS = { common: 60, uncommon: 25, rare: 10, epic: 4, legendary: 1 }

const EYES = ['·', '✦', '×', '◉', '@', '°']
const HATS = ['none', 'crown', 'tophat', 'propeller', 'halo', 'wizard', 'beanie', 'tinyduck']
const STAT_NAMES = ['DEBUGGING', 'PATIENCE', 'CHAOS', 'WISDOM', 'SNARK']

const RARITY_FLOOR = { common: 5, uncommon: 15, rare: 25, epic: 35, legendary: 50 }
const RARITY_STARS = { common: '★', uncommon: '★★', rare: '★★★', epic: '★★★★', legendary: '★★★★★' }

// ─── Sprites (frame 0 from src/buddy/sprites.ts) ─────────────────────

const SPRITES = {
  duck:     ['            ','    __      ','  <({E} )___  ','   (  ._>   ','    `--´    '],
  goose:    ['            ','     ({E}>    ','     ||     ','   _(__)_   ','    ^^^^    '],
  blob:     ['            ','   .----.   ','  ( {E}  {E} )  ','  (      )  ','   `----´   '],
  cat:      ['            ','   /\\_/\\    ','  ( {E}   {E})  ','  (  ω  )   ','  (")_(")   '],
  dragon:   ['            ','  /^\\  /^\\  ',' <  {E}  {E}  > ',' (   ~~   ) ','  `-vvvv-´  '],
  octopus:  ['            ','   .----.   ','  ( {E}  {E} )  ','  (______)  ','  /\\/\\/\\/\\  '],
  owl:      ['            ','   /\\  /\\   ','  (({E})({E}))  ','  (  ><  )  ','   `----´   '],
  penguin:  ['            ','  .---.     ','  ({E}>{E})     ',' /(   )\\    ','  `---´     '],
  turtle:   ['            ','   _,--._   ','  ( {E}  {E} )  ',' /[______]\\ ','  ``    ``  '],
  snail:    ['            ',' {E}    .--.  ','  \\  ( @ )  ','   \\_`--´   ','  ~~~~~~~   '],
  ghost:    ['            ','   .----.   ','  / {E}  {E} \\  ','  |      |  ','  ~`~``~`~  '],
  axolotl:  ['            ','}~(______)~{','}~({E} .. {E})~{','  ( .--. )  ','  (_/  \\_)  '],
  capybara: ['            ','  n______n  ',' ( {E}    {E} ) ',' (   oo   ) ','  `------´  '],
  cactus:   ['            ',' n  ____  n ',' | |{E}  {E}| | ',' |_|    |_| ','   |    |   '],
  robot:    ['            ','   .[||].   ','  [ {E}  {E} ]  ','  [ ==== ]  ','  `------´  '],
  rabbit:   ['            ','   (\\__/)   ','  ( {E}  {E} )  ',' =(  ..  )= ','  (")__(")  '],
  mushroom: ['            ',' .-o-OO-o-. ','(__________)','   |{E}  {E}|   ','   |____|   '],
  chonk:    ['            ','  /\\    /\\  ',' ( {E}    {E} ) ',' (   ..   ) ','  `------´  '],
}

const HAT_LINES = {
  none:     '',
  crown:    '   \\^^^/    ',
  tophat:   '   [___]    ',
  propeller:'    -+-     ',
  halo:     '   (   )    ',
  wizard:   '    /^\\     ',
  beanie:   '   (___)    ',
  tinyduck: '    ,>      ',
}

// ─── Algorithm (exact replica of src/buddy/companion.ts) ─────────────

function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ─── Hash functions ─────────────────────────────────────────────────
// Claude Code uses Bun.hash (wyhash) when running under Bun, and FNV-1a
// under Node.js. We must match whichever the user's Claude Code uses.

function fnv1a(s) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

// Wyhash — matches Bun.hash for companion generation
function wyhash(key) {
  const P0 = 0xa0761d6478bd642fn
  const P1 = 0xe7037ed1a0b428dbn
  const P2 = 0x8ebc6af09c88c6e3n
  const P3 = 0x589965cc75374cc3n
  const M  = 0xffffffffffffffffn

  function mix(A, B) {
    const r = (A & M) * (B & M)
    return ((r & M) ^ ((r >> 64n) & M)) & M
  }
  function r8(b, i) { return b.readBigUInt64LE(i) }
  function r4(b, i) { return BigInt(b.readUInt32LE(i)) }
  function r3(b, i, k) {
    return (BigInt(b[i]) << 16n) | (BigInt(b[i + (k >> 1)]) << 8n) | BigInt(b[i + k - 1])
  }

  const buf = Buffer.from(key, 'utf-8')
  const len = buf.length
  let seed = mix(0n ^ P0, P1) & M
  let a, b

  if (len <= 16) {
    if (len >= 4) {
      a = ((r4(buf, 0) << 32n) | r4(buf, (len >> 3) << 2)) & M
      b = ((r4(buf, len - 4) << 32n) | r4(buf, len - 4 - ((len >> 3) << 2))) & M
    } else if (len > 0) {
      a = r3(buf, 0, len); b = 0n
    } else {
      a = 0n; b = 0n
    }
  } else if (len <= 48) {
    let i = 0
    for (; i + 16 <= len; i += 16)
      seed = mix(r8(buf, i) ^ P1, r8(buf, i + 8) ^ seed)
    a = r8(buf, len - 16); b = r8(buf, len - 8)
  } else {
    let s1 = seed, s2 = seed, i = 0
    for (; i + 48 <= len; i += 48) {
      seed = mix(r8(buf, i) ^ P1, r8(buf, i + 8) ^ seed)
      s1   = mix(r8(buf, i + 16) ^ P2, r8(buf, i + 24) ^ s1)
      s2   = mix(r8(buf, i + 32) ^ P3, r8(buf, i + 40) ^ s2)
    }
    for (; i + 16 <= len; i += 16)
      seed = mix(r8(buf, i) ^ P1, r8(buf, i + 8) ^ seed)
    seed = (seed ^ s1 ^ s2) & M
    a = r8(buf, len - 16); b = r8(buf, len - 8)
  }

  a = (a ^ P1) & M; b = (b ^ seed) & M
  const r = (a & M) * (b & M)
  a = r & M; b = (r >> 64n) & M
  return mix((a ^ P0 ^ BigInt(len)) & M, (b ^ P1) & M)
}

// Detect: does the user's `claude` binary run under Bun or Node?
let _useWyhash = null
function claudeUsesBun() {
  if (_useWyhash !== null) return _useWyhash
  try {
    const claudeBin = execFileSync('which', ['claude'], { encoding: 'utf-8' }).trim()
    const resolved = readFileSync(claudeBin, 'utf-8').slice(0, 200)
    // Native binary (no shebang or bun shebang) → Bun runtime
    _useWyhash = !resolved.startsWith('#!/usr/bin/env node')
  } catch {
    _useWyhash = false
  }
  return _useWyhash
}

function hashString(s) {
  if (claudeUsesBun()) {
    return Number(wyhash(s) & 0xffffffffn)
  }
  return fnv1a(s)
}

function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)] }

function rollRarity(rng) {
  const total = Object.values(RARITY_WEIGHTS).reduce((a, b) => a + b, 0)
  let r = rng() * total
  for (const rarity of RARITIES) { r -= RARITY_WEIGHTS[rarity]; if (r < 0) return rarity }
  return 'common'
}

function rollStats(rng, rarity) {
  const floor = RARITY_FLOOR[rarity]
  const peak = pick(rng, STAT_NAMES)
  let dump = pick(rng, STAT_NAMES)
  while (dump === peak) dump = pick(rng, STAT_NAMES)
  const stats = {}
  for (const name of STAT_NAMES) {
    if (name === peak) stats[name] = Math.min(100, floor + 50 + Math.floor(rng() * 30))
    else if (name === dump) stats[name] = Math.max(1, floor - 10 + Math.floor(rng() * 15))
    else stats[name] = floor + Math.floor(rng() * 40)
  }
  return stats
}

function rollFrom(rng) {
  const rarity = rollRarity(rng)
  return {
    rarity, species: pick(rng, SPECIES), eye: pick(rng, EYES),
    hat: rarity === 'common' ? 'none' : pick(rng, HATS),
    shiny: rng() < 0.01, stats: rollStats(rng, rarity),
  }
}

function roll(seed) { return rollFrom(mulberry32(hashString(seed))) }
function rollWithUserId(userId) { return roll(userId + SALT) }

// ─── Sprite rendering ───────────────────────────────────────────────

function renderSprite(bones) {
  const body = SPRITES[bones.species].map(l => l.replaceAll('{E}', bones.eye))
  const lines = [...body]
  if (bones.hat !== 'none' && !lines[0].trim()) {
    lines[0] = HAT_LINES[bones.hat]
  }
  if (!lines[0].trim()) lines.shift()
  return lines
}

// ─── Card rendering (matches official /buddy style) ──────────────────

const CARD_W = 38

function padRight(text, width) {
  return text + ' '.repeat(Math.max(0, width - text.length))
}

function centerIn(text, width) {
  const left = Math.floor((width - text.length) / 2)
  const right = width - text.length - left
  return ' '.repeat(Math.max(0, left)) + text + ' '.repeat(Math.max(0, right))
}

function statBar10(value) {
  const filled = Math.round(value / 10)
  return '█'.repeat(filled) + '░'.repeat(10 - filled)
}

function renderCardLines(bones, { name, label } = {}) {
  const W = CARD_W
  const lines = []
  const hr = '─'.repeat(W)

  // Label above the card (e.g. "Old" / "New")
  if (label) {
    lines.push(padRight(`  ${label}`, W + 2))
  }

  lines.push(`╭${hr}╮`)
  lines.push(`│${' '.repeat(W)}│`)

  const stars = RARITY_STARS[bones.rarity]
  const shinyMark = bones.shiny ? ' ✨ SHINY' : ''
  const header = `${stars} ${bones.rarity.toUpperCase()}${shinyMark}`
  const speciesLabel = bones.species.toUpperCase()
  const headerLine = `  ${header}${' '.repeat(Math.max(1, W - 2 - header.length - speciesLabel.length))}${speciesLabel}`
  lines.push(`│${padRight(headerLine, W)}│`)
  lines.push(`│${' '.repeat(W)}│`)

  for (const sl of renderSprite(bones)) {
    lines.push(`│${padRight(centerIn(sl, W), W)}│`)
  }

  lines.push(`│${' '.repeat(W)}│`)

  if (name) {
    lines.push(`│${padRight(`  ${name}`, W)}│`)
    lines.push(`│${' '.repeat(W)}│`)
  }

  for (const sn of STAT_NAMES) {
    const val = bones.stats[sn]
    const statLine = `  ${sn.padEnd(10)}  ${statBar10(val)}  ${String(val).padStart(3)}`
    lines.push(`│${padRight(statLine, W)}│`)
  }

  lines.push(`│${' '.repeat(W)}│`)
  lines.push(`╰${hr}╯`)

  return lines
}

function renderCard(bones, opts = {}) {
  return renderCardLines(bones, opts).join('\n')
}

function sideBySide(leftLines, rightLines, gap = '  →  ') {
  const maxLen = Math.max(leftLines.length, rightLines.length)
  const leftWidth = Math.max(...leftLines.map(l => l.length))
  const lines = []
  for (let i = 0; i < maxLen; i++) {
    const left = padRight(leftLines[i] || '', leftWidth)
    const right = rightLines[i] || ''
    const mid = (i === Math.floor(maxLen / 2)) ? gap : ' '.repeat(gap.length)
    lines.push(`${left}${mid}${right}`)
  }
  return lines.join('\n')
}

// ─── Config ──────────────────────────────────────────────────────────

function getHome() { return process.env.HOME || process.env.USERPROFILE }
function getConfigPath() { return join(getHome(), '.claude.json') }
function getDataDir() { return join(getHome(), '.claude', 'hooks', 'buddy-gacha') }
function getBackupPath() { return join(getDataDir(), '.backup.json') }

function readConfig() {
  try { return JSON.parse(readFileSync(getConfigPath(), 'utf-8')) }
  catch { return {} }
}

function writeConfig(config) {
  writeFileSync(getConfigPath(), JSON.stringify(config, null, 2) + '\n')
}

function isOAuthUser(config) {
  return !!config.oauthAccount?.accountUuid
}

function getCurrentUserId() {
  const config = readConfig()
  return config.oauthAccount?.accountUuid ?? config.userID ?? 'anon'
}

function saveBackup(config) {
  const backup = {
    timestamp: Date.now(),
    oauthAccountUuid: config.oauthAccount?.accountUuid || null,
    userID: config.userID || null,
    companion: config.companion || null,
  }
  try { writeFileSync(getBackupPath(), JSON.stringify(backup, null, 2) + '\n') } catch {}
}

function loadBackup() {
  try { return JSON.parse(readFileSync(getBackupPath(), 'utf-8')) }
  catch { return null }
}

// ─── Gacha animation (real terminal animation via /dev/tty) ─────────

function sleepMs(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

function playAnimation(bones) {
  let tty
  try { tty = openSync('/dev/tty', 'w') } catch { return } // skip if no TTY

  const HIDE = '\x1b[?25l'
  const SHOW = '\x1b[?25h'
  const CLEAR_LINE = '\x1b[2K'

  const stars = RARITY_STARS[bones.rarity]
  const rarityUp = bones.rarity.toUpperCase()
  const shiny = bones.shiny ? ' ✨' : ''
  const emoji = {
    duck:'🦆', goose:'🪿', blob:'🫧', cat:'🐱', dragon:'🐉', octopus:'🐙',
    owl:'🦉', penguin:'🐧', turtle:'🐢', snail:'🐌', ghost:'👻', axolotl:'🦎',
    capybara:'🦫', cactus:'🌵', robot:'🤖', rabbit:'🐰', mushroom:'🍄', chonk:'🐈',
  }[bones.species] || '?'

  // Sprite for the reveal
  const sprite = renderSprite(bones)

  const frames = [
    // Frame 1: machine idle
    [
      '        ┌─────────────┐',
      '        │  ╔═══════╗  │',
      '        │  ║ GACHA ║  │',
      '        │  ╚═══════╝  │',
      '        │             │',
      '        │    ○   ○    │',
      '        │  ○   ○   ○  │',
      '        │    ○   ○    │',
      '        │             │',
      '        │   [INSERT]  │',
      '        │             │',
      '        └─────────────┘',
    ],
    // Frame 2: coin in, shaking left
    [
      '       ┌─────────────┐',
      '       │  ╔═══════╗  │',
      '       │  ║ GACHA ║  │',
      '       │  ╚═══════╝  │',
      '       │             │',
      '       │   ○  ○  ○   │',
      '       │  ○  ○  ○ ○  │',
      '       │   ○  ○  ○   │',
      '       │             │',
      '       │   * ◉ COIN  │',
      '       │             │',
      '       └─────────────┘',
    ],
    // Frame 3: shaking right
    [
      '         ┌─────────────┐',
      '         │  ╔═══════╗  │',
      '         │  ║ GACHA ║  │',
      '         │  ╚═══════╝  │',
      '         │             │',
      '         │  ○ ○  ○  ○  │',
      '         │   ○  ○ ○    │',
      '         │  ○ ○  ○  ○  │',
      '         │             │',
      '         │    ◉ * *    │',
      '         │             │',
      '         └─────────────┘',
    ],
    // Frame 4: shaking left again
    [
      '       ┌─────────────┐',
      '       │  ╔═══════╗  │',
      '       │  ║ GACHA ║  │',
      '       │  ╚═══════╝  │',
      '       │             │',
      '       │    ○ ○  ○   │',
      '       │  ○  ○ ○  ○  │',
      '       │    ○ ○  ○   │',
      '       │             │',
      '       │   * * ◉     │',
      '       │             │',
      '       └─────────────┘',
    ],
    // Frame 5: capsule dropping
    [
      '        ┌─────────────┐',
      '        │  ╔═══════╗  │',
      '        │  ║ GACHA ║  │',
      '        │  ╚═══════╝  │',
      '        │             │',
      '        │    ○   ○    │',
      '        │  ○       ○  │',
      '        │    ○   ○    │',
      '        │      ▼      │',
      '        │   ╭─────╮   │',
      '        │   │ ??? │   │',
      '        └───┤     ├───┘',
      '            ╰─────╯',
    ],
    // Frame 6: capsule out
    [
      '        ┌─────────────┐',
      '        │  ╔═══════╗  │',
      '        │  ║ GACHA ║  │',
      '        │  ╚═══════╝  │',
      '        │             │',
      '        │    ○   ○    │',
      '        │  ○       ○  │',
      '        │    ○   ○    │',
      '        │             │',
      '        │             │',
      '        │             │',
      '        └─────────────┘',
      '',
      '            ╭─────╮',
      '            │ ??? │',
      '            ╰──┬──╯',
      '               ▼',
    ],
    // Frame 7: POP!
    [
      '',
      '',
      '           ·  * ✦ *  ·',
      '          * ·       · *',
      '         ✦    *POP*    ✦',
      '          * ·       · *',
      '           ·  * ✦ *  ·',
      '',
      '',
    ],
  ]

  // Frame 8: reveal (built dynamically)
  const revealFrame = [
    '',
    `          ${emoji}  ${stars} ${rarityUp}${shiny}`,
    '',
    ...sprite.map(l => '        ' + l),
    '',
  ]
  frames.push(revealFrame)

  const timing = [300, 150, 150, 150, 300, 400, 400, 800]

  writeSync(tty, HIDE)

  let prevLineCount = 0
  for (let f = 0; f < frames.length; f++) {
    // Clear previous frame
    if (prevLineCount > 0) {
      writeSync(tty, `\x1b[${prevLineCount}A`)
      for (let i = 0; i < prevLineCount; i++) {
        writeSync(tty, CLEAR_LINE + '\n')
      }
      writeSync(tty, `\x1b[${prevLineCount}A`)
    }

    // Draw new frame
    const frame = frames[f]
    for (const line of frame) {
      writeSync(tty, line + '\n')
    }
    prevLineCount = frame.length

    sleepMs(timing[f] || 300)
  }

  // Clear the last frame
  if (prevLineCount > 0) {
    writeSync(tty, `\x1b[${prevLineCount}A`)
    for (let i = 0; i < prevLineCount; i++) {
      writeSync(tty, CLEAR_LINE + '\n')
    }
    writeSync(tty, `\x1b[${prevLineCount}A`)
  }

  writeSync(tty, SHOW)
  closeSync(tty)
}

// ─── Commands ────────────────────────────────────────────────────────

function cmdRoll() {
  const config = readConfig()
  const seed = randomBytes(16).toString('hex')
  const newBones = roll(seed + SALT)

  // Backup original on first roll
  if (!loadBackup()) {
    saveBackup(config)
  }

  const oldUserId = getCurrentUserId()
  const oldBones = rollWithUserId(oldUserId)

  // Apply: change the effective userId
  if (isOAuthUser(config)) {
    config.oauthAccount.accountUuid = seed
  } else {
    config.userID = seed
  }
  delete config.companion

  writeConfig(config)

  // Play terminal animation before showing results
  if (!process.env.BUDDY_SKIP_ANIM) playAnimation(newBones)

  const oldCard = renderCardLines(oldBones, { label: 'Old' })
  const newCard = renderCardLines(newBones, { label: 'New ✓' })

  const lines = []
  lines.push(sideBySide(oldCard, newCard))
  lines.push('')
  lines.push('✓ Applied! Run /buddy to meet your new companion.')
  lines.push('')
  lines.push('  /buddy-gacha         ← roll again')
  lines.push('  /buddy-gacha restore ← restore original')

  return lines.join('\n')
}

function cmdRestore() {
  const backup = loadBackup()
  if (!backup) return '✗ No backup found. Nothing to restore.'

  const config = readConfig()
  const currentBones = rollWithUserId(getCurrentUserId())

  if (backup.oauthAccountUuid && config.oauthAccount) {
    config.oauthAccount.accountUuid = backup.oauthAccountUuid
  }
  if (backup.userID) {
    config.userID = backup.userID
  }
  if (backup.companion) {
    config.companion = backup.companion
  } else {
    delete config.companion
  }

  writeConfig(config)
  try { unlinkSync(getBackupPath()) } catch {}

  const restoredUserId = backup.oauthAccountUuid ?? backup.userID ?? 'anon'
  const restoredBones = rollWithUserId(restoredUserId)

  const wasCard = renderCardLines(currentBones, { label: 'Was' })
  const restoredCard = renderCardLines(restoredBones, { label: 'Restored ✓', name: backup.companion?.name })

  const lines = []
  lines.push(sideBySide(wasCard, restoredCard))
  lines.push('')
  lines.push('✓ Restored! Run /buddy to see your original companion.')

  return lines.join('\n')
}

function cmdCurrent() {
  const config = readConfig()
  const bones = rollWithUserId(getCurrentUserId())
  const lines = [renderCard(bones, { name: config.companion?.name })]
  const backup = loadBackup()
  if (backup) {
    lines.push('')
    lines.push('  /buddy-gacha restore ← restore original')
  }
  return lines.join('\n')
}

function cmdHelp() {
  return `═══ Buddy Gacha ═══

Commands:
  /buddy-gacha           Roll & apply a new companion
  /buddy-gacha skip      Roll without animation
  /buddy-gacha current   Show current companion
  /buddy-gacha restore   Restore original companion
  /buddy-gacha help      Show help

Rarity:  ★ 60%  ★★ 25%  ★★★ 10%  ★★★★ 4%  ★★★★★ 1%  ✨ shiny 1%

Species (18):
  duck goose blob cat dragon octopus owl penguin turtle
  snail ghost axolotl capybara cactus robot rabbit mushroom chonk`
}

// ─── Main ────────────────────────────────────────────────────────────

const [,, cmd] = process.argv

let output
switch (cmd) {
  case undefined: case 'roll': output = cmdRoll(); break
  case 'current':  output = cmdCurrent(); break
  case 'restore':  output = cmdRestore(); break
  case 'help':     output = cmdHelp(); break
  default:         output = `Unknown: ${cmd}\n\n${cmdHelp()}`; process.exitCode = 1
}

console.log(output)
