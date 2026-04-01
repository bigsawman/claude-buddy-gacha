#!/bin/bash
# UserPromptSubmit hook for /buddy-gacha
# Intercepts /buddy-gacha commands before they reach the LLM
set -euo pipefail

INPUT=$(cat)

# Extract prompt text
PROMPT=$(echo "$INPUT" | python3 -c '
import json, sys
try:
    data = json.load(sys.stdin)
    print(data.get("prompt", ""))
except:
    pass
' 2>/dev/null || echo "")

# Only handle /buddy-gacha commands
if ! echo "$PROMPT" | grep -qE '^\s*/buddy-gacha(\s+.*)?$'; then
  echo '{"continue": true}'
  exit 0
fi

# Extract subcommand
SUBCMD=$(echo "$PROMPT" | sed -E 's/^[[:space:]]*\/buddy-gacha[[:space:]]*//' | sed -E 's/^[[:space:]]+//;s/[[:space:]]+$//')

# Locate the script
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
GACHA_SCRIPT="$SCRIPT_DIR/buddy-gacha.mjs"

if [ ! -f "$GACHA_SCRIPT" ]; then
  echo '{"continue": false, "stopReason": "✗ buddy-gacha.mjs not found. Try reinstalling."}'
  exit 0
fi

# Parse command
CMD=""
SKIP_ANIM=""
if [ -z "$SUBCMD" ]; then
  CMD="roll"
elif echo "$SUBCMD" | grep -qE '^(roll|current|restore|help)$'; then
  CMD="$SUBCMD"
elif echo "$SUBCMD" | grep -qE '^skip$'; then
  CMD="roll"
  SKIP_ANIM="1"
else
  CMD="help"
fi

# Run the gacha script
OUTPUT=$(BUDDY_SKIP_ANIM="$SKIP_ANIM" node "$GACHA_SCRIPT" $CMD 2>&1) || true

# Escape for JSON, prepend newline so content appears below
# the "Operation stopped by hook:" prefix
ESCAPED=$(python3 -c "
import json, sys
print(json.dumps('\n' + sys.stdin.read()))
" <<< "$OUTPUT")
echo "{\"continue\": false, \"stopReason\": ${ESCAPED}}"
exit 0
