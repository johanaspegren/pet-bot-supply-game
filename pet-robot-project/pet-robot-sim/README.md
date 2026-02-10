# 🤖 Pet Robot Supply Chain Simulator

## Overview

A real-time strategy game where an AI planner builds and manages a supply chain to manufacture a "Pet Robot", while the player acts as a **Chaos Director**, introducing disruptions. The AI uses **graph traversal algorithms** and the **Anthropic API** to replan and explain decisions — showcasing the power of Graph + AI.

## Game Loop

1. **World Generation** — Procedurally generate a network of manufacturing sites and transport routes
2. **AI Planning** — AI uses graph search (Dijkstra / multi-objective) to plan optimal supply chain
3. **Real-Time Simulation** — Shipments move along routes in discrete time ticks (1 tick = 1 hour)
4. **Player Disruptions** — Player spends chaos budget to block routes, disable sites, spike tariffs, etc.
5. **AI Replanning** — AI detects disruptions, replans using graph algorithms, explains decisions via Anthropic API
6. **Win/Lose** — AI wins if Pet Robot is delivered within deadline/budget/CO₂ constraints. Player wins if constraints are breached.

## Tech Stack

```
Framework:      Vite + React + TypeScript
State:          Zustand
Visualization:  SVG / Canvas (custom map renderer)
Graph Engine:   Custom (Dijkstra, multi-objective search)
AI:             Anthropic SDK (@anthropic-ai/sdk)
Styling:        Tailwind CSS
Database:       Optional Neo4j integration for graph persistence
```

## Project Structure

```
src/
├── main.tsx                    # Entry point
├── App.tsx                     # Root component, phase router
├── store/
│   ├── gameStore.ts            # Zustand store: world, plan, tick, disruptions
│   └── types.ts                # TypeScript interfaces for all game entities
├── engine/
│   ├── worldGenerator.ts       # Procedural world generation
│   ├── bomData.ts              # Bill of Materials definition
│   ├── graphSearch.ts          # Dijkstra, k-shortest paths, Pareto search
│   ├── planner.ts              # AI plan generation using graph search
│   ├── simulator.ts            # Tick-based simulation engine
│   └── disruptions.ts          # Disruption types and effect application
├── ai/
│   ├── aiExplainer.ts          # Anthropic API calls for AI explanations
│   └── prompts.ts              # System prompts and context builders
├── components/
│   ├── TitleScreen.tsx         # Start screen
│   ├── GameScreen.tsx          # Main game layout
│   ├── WorldMap.tsx            # SVG map with sites, routes, shipments
│   ├── SiteNode.tsx            # Individual site on map
│   ├── RouteEdge.tsx           # Individual route on map
│   ├── ShipmentDot.tsx         # Animated shipment indicator
│   ├── StatusPanel.tsx         # Right panel: AI status, shipments, events
│   ├── AiStatusBox.tsx         # AI planner message box
│   ├── ShipmentCard.tsx        # Individual shipment progress card
│   ├── EventLog.tsx            # Scrollable event history
│   ├── BomOverlay.tsx          # Bill of Materials tree overlay
│   ├── ChaosPanel.tsx          # Disruption picker panel
│   ├── TopBar.tsx              # Timer, chaos budget, controls
│   └── ResultScreen.tsx        # Win/lose summary
└── utils/
    ├── constants.ts            # Regions, transport modes, capabilities
    └── helpers.ts              # Formatting, calculations
```

## Data Models

### Site
```typescript
interface Site {
  id: number;
  name: string;
  x: number;           // 0-1 normalized map position
  y: number;
  color: string;
  capabilities: string[];
  disabled: string | null;  // null = active, string = reason
}
```

### Route
```typescript
interface Route {
  id: number;
  from: number;         // site ID
  to: number;
  mode: 'sea' | 'air' | 'rail' | 'truck';
  icon: string;
  color: string;
  baseTime: number;     // hours
  cost: number;         // USD
  co2: number;          // kg
  reliability: number;  // 0-1
  // Dynamic state (modified by disruptions)
  disabled: boolean;
  slowdown: number;     // multiplier, 1 = normal
  costMult: number;
  extraDelay: number;   // hours
}
```

### BOM Node
```typescript
interface BomNode {
  name: string;
  capability: string;   // required manufacturing capability
  children?: BomNode[];
}
```

### Shipment
```typescript
interface Shipment {
  id: string;
  component: string;
  from: number;          // site ID
  to: number;
  route: PlannedRoute;
  progress: number;      // hours completed
  totalTime: number;
  status: 'waiting' | 'in_transit' | 'blocked' | 'delivered' | 'rerouting';
  isFinal?: boolean;     // true for assembly→distribution leg
}
```

### Disruption
```typescript
interface Disruption {
  name: string;
  icon: string;
  desc: string;
  type: 'route' | 'route_delay' | 'region_slow' | 'region_cost' | 'site' | 'cap_slow';
  duration: number;      // hours
  cost: number;          // chaos budget points
  // Applied instance:
  remaining?: number;
  targetRoute?: number;
  targetSite?: number;
  targetRegion?: string;
}
```

### Game Constraints
```typescript
interface Constraints {
  deadline: number;       // hours
  budget: number;         // USD
  co2Limit: number;       // kg
}
```

## Bill of Materials (Pet Robot)

```
Pet Robot 🤖
├── Compute & Comm [Chip Fabrication]
│   ├── Main SoC [Chip Fabrication]
│   ├── WiFi/BT Module [PCB Assembly]
│   └── RAM 4GB [Chip Fabrication]
├── Sensing [Sensor Production]
│   ├── Camera Module [Sensor Production]
│   ├── Mic Array [Sensor Production]
│   ├── Touch Sensors [Sensor Production]
│   └── IMU 6-axis [Sensor Production]
├── Actuation [Motor Manufacturing]
│   ├── Servo Motors ×4 [Motor Manufacturing]
│   ├── Speaker [PCB Assembly]
│   └── LED Array [Display Manufacturing]
├── Power [Battery Production]
│   ├── Li-Po Cell 5000mAh [Battery Production]
│   ├── BMS Board [PCB Assembly]
│   └── USB-C Charger [PCB Assembly]
├── Enclosure [Plastic Molding]
│   ├── Shell (Top) [Plastic Molding]
│   ├── Shell (Bottom) [Plastic Molding]
│   └── Rubber Feet ×4 [Plastic Molding]
└── Integration [Final Assembly]
    ├── Firmware Flash [Firmware Flashing]
    ├── Final Assembly [Final Assembly]
    └── Box & Manual [Packaging & QC]
```

## Graph Algorithms

### Route Planning (graphSearch.ts)
- **Dijkstra's Algorithm** — shortest path by time, used for initial planning
- **Multi-objective Pareto Search** — finds routes balancing time, cost, CO₂
- **k-Shortest Paths** — provides fallback routes for replanning
- Input: weighted directed graph (sites as nodes, routes as edges)
- Edge weights dynamically updated by disruptions

### AI Replanning (planner.ts)
When a disruption occurs:
1. Identify affected shipments (which routes are blocked/slowed)
2. For each affected shipment, run k-shortest paths excluding blocked routes
3. Compare new route vs waiting for disruption to clear
4. Select best option based on weighted scoring
5. Call Anthropic API to generate human-readable explanation

## Disruption Types

| Name | Icon | Effect | Duration | Cost |
|------|------|--------|----------|------|
| Port Strike | ⛔ | Blocks a route | 48h | 1 |
| Typhoon | 🌀 | 3× slowdown on region routes | 36h | 1 |
| Factory Fire | 🔥 | Disables a site | 72h | 2 |
| Tariff Spike | 💰 | 2× cost on region routes | 96h | 1 |
| Customs Hold | 🛃 | +24h delay on a route | 24h | 1 |
| Chip Shortage | 🔌 | 2× lead time at chip fabs | 60h | 2 |

## AI Explanation (Anthropic API)

When disruptions occur, call Claude to explain the replanning:

```typescript
const response = await anthropic.messages.create({
  model: 'claude-sonnet-4-20250514',
  max_tokens: 300,
  system: `You are an AI supply chain planner for a Pet Robot manufacturer.
    The player just caused a disruption. Respond in 2-3 sentences:
    acknowledge the disruption, explain its impact on shipments
    (reference specific routes/sites), and state your replanning action.
    Be concise, use metrics (ETA, cost, CO₂).
    Sound competent but slightly annoyed at the chaos.`,
  messages: [{ role: 'user', content: gameContextString }],
});
```

## World Generation Rules

1. Select 7-10 sites from predefined regions (with real-world coordinates)
2. Assign required capabilities ensuring full BOM coverage
3. Generate routes between nearby sites + some long-range connections
4. Transport mode selected based on distance (truck < rail < sea < air)
5. Ensure at least one valid path from all suppliers → assembly → distribution
6. Route properties (time, cost, CO₂) derived from distance × mode multipliers

## Simulation Tick Logic

```
Every tick (1 hour):
  1. Decrement disruption timers, clear expired effects
  2. For each active shipment:
     a. If route is blocked → status = "blocked", no progress
     b. If route is slowed → progress += 1/slowdown
     c. Else → progress += 1
     d. If progress >= totalTime → status = "delivered"
  3. If all component shipments delivered → start final assembly shipment
  4. If final shipment delivered → AI WINS
  5. If tick >= deadline → PLAYER WINS
  6. Check budget and CO₂ constraints
```

## Optional: Neo4j Integration

For a full GraphRAG demo, the world graph can be persisted in Neo4j:

```cypher
// Create sites
CREATE (s:Site {name: 'Shenzhen', capabilities: ['Chip Fabrication', 'PCB Assembly']})

// Create routes
MATCH (a:Site {name: 'Shenzhen'}), (b:Site {name: 'Singapore'})
CREATE (a)-[:ROUTE {mode: 'sea', time: 72, cost: 450, co2: 380}]->(b)

// Find shortest path
MATCH path = shortestPath((start:Site {name: 'Shenzhen'})-[:ROUTE*]-(end:Site {name: 'Berlin'}))
RETURN path, reduce(t = 0, r IN relationships(path) | t + r.time) AS totalTime

// Find alternative routes avoiding blocked
MATCH path = (start:Site)-[:ROUTE*1..5]-(end:Site)
WHERE start.name = 'Shenzhen' AND end.name = 'Berlin'
AND NONE(r IN relationships(path) WHERE r.blocked = true)
RETURN path ORDER BY reduce(t = 0, r IN relationships(path) | t + r.time) LIMIT 3
```

## Getting Started with Claude Code

```bash
# 1. Bootstrap the project
npm create vite@latest pet-robot-sim -- --template react-ts
cd pet-robot-sim
npm install zustand @anthropic-ai/sdk tailwindcss

# 2. Copy the seed files from this package
# 3. Ask Claude Code to implement each module following this spec

# Suggested Claude Code prompts:
# "Read README.md then implement src/engine/worldGenerator.ts"
# "Implement the graph search algorithms in src/engine/graphSearch.ts"
# "Build the WorldMap component following the spec"
# "Wire up the game simulation loop in the Zustand store"
```
