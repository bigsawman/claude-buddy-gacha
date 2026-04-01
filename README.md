# buddy-gacha

<div align="center">

**English** | [中文](README_zh.md)

![License](https://img.shields.io/badge/license-MIT-green)
![Node.js](https://img.shields.io/badge/Node.js-≥18-blue)

**Re-roll your Claude Code `/buddy` companion — one command, instant swap.**

</div>

---

Claude Code's `/buddy` assigns a companion pet based on your `userId` hash. Species, rarity, stats, and shiny status are all deterministic. This tool lets you re-roll with a single command — handled entirely by a `UserPromptSubmit` hook, **zero LLM tokens used**.

## Install

```bash
curl -fsSL https://raw.githubusercontent.com/bigsawman/claude-buddy-gacha/main/install.sh | bash
```

Restart Claude Code after installation.

## Usage

All commands run instantly via hook — no AI model is invoked.

```
/buddy-gacha           Roll & apply a new companion
/buddy-gacha skip      Roll without animation
/buddy-gacha current   Show current companion
/buddy-gacha restore   Restore original companion
/buddy-gacha help      Show help
```

### Workflow

1. `/buddy-gacha` — roll a new companion (applied immediately)
2. `/buddy` — see the official animation & LLM-generated name
3. Don't like it? `/buddy-gacha` again. Want the old one back? `/buddy-gacha restore`

### Demo

```
  Old                                          New ✓
╭──────────────────────────────────────╮     ╭──────────────────────────────────────╮
│                                      │     │                                      │
│  ★ COMMON                      GHOST│     │  ★★ UNCOMMON                  PENGUIN│
│                                      │     │                                      │
│                .----.                │     │               .---.                  │
│               / ·  · \               │     │               (✦>✦)                  │
│               |      |               │     │              /(   )\                 │
│               ~`~``~`~               │  →  │               `---´                  │
│                                      │     │                                      │
│  DEBUGGING   ██░░░░░░░░   16         │     │  DEBUGGING   █████████░   91         │
│  PATIENCE    ██████░░░░   57         │     │  PATIENCE    ███░░░░░░░   27         │
│  CHAOS       █░░░░░░░░░    8         │     │  CHAOS       ███░░░░░░░   26         │
│  WISDOM      █░░░░░░░░░   13         │     │  WISDOM      ████░░░░░░   37         │
│  SNARK       ████░░░░░░   39         │     │  SNARK       █░░░░░░░░░    5         │
│                                      │     │                                      │
╰──────────────────────────────────────╯     ╰──────────────────────────────────────╯

✓ Applied! Run /buddy to meet your new companion.
```

## How It Works

```
userId + 'friend-2026-401'  →  FNV-1a hash  →  Mulberry32 PRNG  →  bones
                                                                      ├── species (18 types)
                                                                      ├── rarity (5 tiers)
                                                                      ├── eyes, hat
                                                                      ├── shiny (1%)
                                                                      └── stats (5 attributes)
```

Bones are recomputed from `userId` on every read — editing config fields like `rarity` does nothing. This tool generates a random seed, writes it as your effective userId in `~/.claude.json`, and lets Claude Code recompute a new companion from it.

Works for both OAuth users (`oauthAccount.accountUuid`) and non-OAuth users (`userID`). Your original identity is backed up and can be restored at any time.

## Rarity Rates

| Rarity | Rate | Stars |
|--------|------|-------|
| Common | 60% | ★ |
| Uncommon | 25% | ★★ |
| Rare | 10% | ★★★ |
| Epic | 4% | ★★★★ |
| Legendary | 1% | ★★★★★ |

**Shiny**: 1% independent chance.

## Species

| | | | | | |
|---|---|---|---|---|---|
| 🦆 duck | 🪿 goose | 🫧 blob | 🐱 cat | 🐉 dragon | 🐙 octopus |
| 🦉 owl | 🐧 penguin | 🐢 turtle | 🐌 snail | 👻 ghost | 🦎 axolotl |
| 🦫 capybara | 🌵 cactus | 🤖 robot | 🐰 rabbit | 🍄 mushroom | 🐈 chonk |

## Uninstall

```bash
rm -rf ~/.claude/hooks/buddy-gacha
rm -rf ~/.claude/skills/buddy-gacha
```

Then remove the `buddy-gacha` hook entry from `~/.claude/settings.json` under `hooks.UserPromptSubmit`.

## Requirements

- Claude Code with `/buddy` feature
- Node.js >= 18
- Python 3 (for hook JSON handling)

## License

MIT
