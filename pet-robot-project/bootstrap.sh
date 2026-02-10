#!/bin/bash
# Pet Robot Supply Chain Simulator — Project Bootstrap
# Run this script, then use Claude Code to implement each module.

set -e

echo "🤖 Bootstrapping Pet Robot Supply Chain Simulator..."

# Create Vite + React + TypeScript project
npm create vite@latest pet-robot-sim -- --template react-ts
cd pet-robot-sim

# Install dependencies
npm install zustand @anthropic-ai/sdk
npm install -D tailwindcss @tailwindcss/vite

# Create directory structure
mkdir -p src/{store,engine,ai,components,utils}

# Create Tailwind config
cat > src/index.css << 'EOF'
@import "tailwindcss";

:root {
  --bg-deep: #080c14;
  --bg-surface: #0f1420;
  --bg-card: #111827;
  --border: #1e293b;
  --text-primary: #e2e8f0;
  --text-secondary: #94a3b8;
  --text-muted: #64748b;
  --accent: #10b981;
  --danger: #ef4444;
}

body {
  margin: 0;
  background: var(--bg-deep);
  color: var(--text-primary);
  font-family: 'Segoe UI', system-ui, sans-serif;
}

* {
  box-sizing: border-box;
}

::-webkit-scrollbar { width: 5px; }
::-webkit-scrollbar-thumb { background: var(--border); border-radius: 4px; }
EOF

echo ""
echo "✅ Project bootstrapped!"
echo ""
echo "Next steps with Claude Code:"
echo "  cd pet-robot-sim"
echo "  claude"
echo ""
echo "Then tell Claude Code:"
echo '  "Read CLAUDE.md and README.md, then start implementing Phase 2: Core Engine"'
echo ""
echo "The working prototype is in prototype/pet-robot-sim.jsx for reference."
