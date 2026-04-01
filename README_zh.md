# buddy-gacha

<div align="center">

[English](README.md) | **中文**

![License](https://img.shields.io/badge/license-MIT-green)
![Node.js](https://img.shields.io/badge/Node.js-≥18-blue)

**重新 roll 你的 Claude Code `/buddy` 宠物伙伴 — 一个命令，立即更换。**

</div>

---

Claude Code 的 `/buddy` 根据 `userId` 哈希分配宠物。物种、稀有度、属性、闪光全部确定性生成。本工具通过 `UserPromptSubmit` hook 拦截命令，直接在本地运行抽卡引擎，**不消耗任何 LLM token**。

## 安装

```bash
curl -fsSL https://raw.githubusercontent.com/bigsawman/claude-buddy-gacha/main/install.sh | bash
```

安装后重启 Claude Code。

## 使用

所有命令通过 hook 即时执行，不调用 AI 模型。

```
/buddy-gacha           抽卡并立即应用
/buddy-gacha skip      抽卡并跳过动画
/buddy-gacha current   查看当前宠物
/buddy-gacha restore   恢复原始宠物
/buddy-gacha help      帮助
```

### 流程

1. `/buddy-gacha` — 抽一只新宠物（立即生效）
2. `/buddy` — 查看官方动画和 LLM 生成的名字
3. 不喜欢？再 `/buddy-gacha`。想要回原来的？`/buddy-gacha restore`

### 效果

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

## 原理

```
userId + 'friend-2026-401'  →  FNV-1a 哈希  →  Mulberry32 PRNG  →  骨架
                                                                      ├── 物种 (18种)
                                                                      ├── 稀有度 (5档)
                                                                      ├── 眼睛、帽子
                                                                      ├── 闪光 (1%)
                                                                      └── 属性 (5项)
```

骨架每次从 `userId` 重新计算，改配置里的 `rarity` 等字段无效。本工具生成随机种子写入 `~/.claude.json` 作为新的 userId，让 Claude Code 重新计算宠物。

同时支持 OAuth 用户（`oauthAccount.accountUuid`）和非 OAuth 用户（`userID`）。原始身份会备份，随时可恢复。

## 稀有度概率

| 稀有度 | 概率 | 星级 |
|--------|------|------|
| Common | 60% | ★ |
| Uncommon | 25% | ★★ |
| Rare | 10% | ★★★ |
| Epic | 4% | ★★★★ |
| Legendary | 1% | ★★★★★ |

**闪光（Shiny）**：1% 独立概率。

## 物种一览

| | | | | | |
|---|---|---|---|---|---|
| 🦆 duck | 🪿 goose | 🫧 blob | 🐱 cat | 🐉 dragon | 🐙 octopus |
| 🦉 owl | 🐧 penguin | 🐢 turtle | 🐌 snail | 👻 ghost | 🦎 axolotl |
| 🦫 capybara | 🌵 cactus | 🤖 robot | 🐰 rabbit | 🍄 mushroom | 🐈 chonk |

## 卸载

```bash
rm -rf ~/.claude/hooks/buddy-gacha
rm -rf ~/.claude/skills/buddy-gacha
```

然后从 `~/.claude/settings.json` 的 `hooks.UserPromptSubmit` 中移除 `buddy-gacha` 相关条目。

## 依赖

- Claude Code（需要 `/buddy` 功能）
- Node.js >= 18
- Python 3（hook JSON 处理）

## 许可

MIT
