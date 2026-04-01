#!/bin/bash
# buddy-gacha installer
# Installs hook + script into ~/.claude/hooks/buddy-gacha/
# Registers UserPromptSubmit hook in ~/.claude/settings.json
set -euo pipefail

REPO_URL="https://raw.githubusercontent.com/bigsawman/claude-buddy-gacha/main"
BASE_DIR="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
INSTALL_DIR="$BASE_DIR/hooks/buddy-gacha"
SKILL_DIR="$BASE_DIR/skills/buddy-gacha"
SETTINGS="$BASE_DIR/settings.json"

# Detect local clone vs curl|bash
SCRIPT_DIR=""
if [ -f "${BASH_SOURCE[0]:-}" ]; then
  SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
fi

echo "╔═══════════════════════════════════════════════╗"
echo "║  Buddy Gacha — Claude Code Companion Gacha    ║"
echo "╚═══════════════════════════════════════════════╝"
echo ""

# --- Install scripts ---
mkdir -p "$INSTALL_DIR"

if [ -n "$SCRIPT_DIR" ] && [ -f "$SCRIPT_DIR/scripts/hook.sh" ]; then
  echo "Installing from local clone..."
  cp "$SCRIPT_DIR/scripts/hook.sh" "$INSTALL_DIR/hook.sh"
  cp "$SCRIPT_DIR/scripts/buddy-gacha.mjs" "$INSTALL_DIR/buddy-gacha.mjs"
else
  echo "Downloading from GitHub..."
  curl -fsSL "$REPO_URL/scripts/hook.sh" -o "$INSTALL_DIR/hook.sh"
  curl -fsSL "$REPO_URL/scripts/buddy-gacha.mjs" -o "$INSTALL_DIR/buddy-gacha.mjs"
fi

chmod +x "$INSTALL_DIR/hook.sh"
chmod +x "$INSTALL_DIR/buddy-gacha.mjs"

# --- Install skill (for /command registration) ---
mkdir -p "$SKILL_DIR"

if [ -n "$SCRIPT_DIR" ] && [ -f "$SCRIPT_DIR/skills/buddy-gacha/SKILL.md" ]; then
  cp "$SCRIPT_DIR/skills/buddy-gacha/SKILL.md" "$SKILL_DIR/SKILL.md"
else
  curl -fsSL "$REPO_URL/skills/buddy-gacha/SKILL.md" -o "$SKILL_DIR/SKILL.md"
fi

echo "Scripts installed to: $INSTALL_DIR"
echo "Skill registered at: $SKILL_DIR"

# --- Register hook in settings.json ---
echo "Registering hook in settings.json..."

HOOK_CMD="$INSTALL_DIR/hook.sh"

python3 -c "
import json, os

settings_path = '$SETTINGS'
hook_cmd = '$HOOK_CMD'

# Load existing settings
if os.path.exists(settings_path):
    with open(settings_path) as f:
        settings = json.load(f)
else:
    settings = {}

hooks = settings.setdefault('hooks', {})

# Build hook entry
gacha_hook = {
    'type': 'command',
    'command': hook_cmd,
    'timeout': 30
}

gacha_entry = {
    'matcher': '',
    'hooks': [gacha_hook]
}

# Register under UserPromptSubmit
event_hooks = hooks.get('UserPromptSubmit', [])

# Remove any existing buddy-gacha entries
event_hooks = [
    h for h in event_hooks
    if not any(
        'buddy-gacha' in hk.get('command', '')
        for hk in h.get('hooks', [])
    )
]

event_hooks.append(gacha_entry)
hooks['UserPromptSubmit'] = event_hooks
settings['hooks'] = hooks

with open(settings_path, 'w') as f:
    json.dump(settings, f, indent=2)
    f.write('\n')

print('Hook registered.')
"

echo ""
echo "Done! Restart Claude Code, then use:"
echo ""
echo "  /buddy-gacha              Show current companion"
echo "  /buddy-gacha roll         Single pull"
echo "  /buddy-gacha roll10       10-pull"
echo "  /buddy-gacha apply <seed> Keep a companion"
echo "  /buddy-gacha help         Show help"
echo ""
