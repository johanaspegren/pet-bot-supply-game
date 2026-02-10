# CLAUDE.md — Claude Code Project Instructions

## Project Context

This is a real-time supply chain simulation game built with React + TypeScript.
The working prototype exists as a single-file React artifact (see `prototype/pet-robot-sim.jsx`).
Your job is to decompose it into a proper multi-file Vite + React + TypeScript project.

## Reference Files

- `README.md` — Full game spec, data models, algorithms, project structure
- `prototype/pet-robot-sim.jsx` — Working single-file prototype with all game logic
- `prototype/context-graph-chat.jsx` — Earlier prototype with graph visualization + chat (reference for graph rendering patterns)

## Implementation Order

Follow this order. Each step should result in working, testable code.

### Phase 1: Project Setup
1. Initialize Vite + React + TypeScript project
2. Install dependencies: `zustand`, `@anthropic-ai/sdk`, `tailwindcss`
3. Configure Tailwind with the dark theme color palette from the prototype
4. Set up the file structure matching README.md

### Phase 2: Core Engine (no UI yet)
5. Implement `src/store/types.ts` — all TypeScript interfaces from README
6. Implement `src/utils/constants.ts` — regions, transport modes, capabilities, BOM
7. Implement `src/engine/bomData.ts` — BOM tree structure
8. Implement `src/engine/worldGenerator.ts` — procedural world gen
   - Port `generateWorld()` from prototype
   - Add validation: ensure all BOM capabilities are covered
   - Add validation: ensure connectivity (at least one path exists)
9. Implement `src/engine/graphSearch.ts` — graph algorithms
   - `dijkstra(world, fromId, toId, weightFn)` — generic shortest path
   - `findBestRoute(world, fromId, toId)` — time-optimized route
   - `findCheapestRoute(world, fromId, toId)` — cost-optimized route
   - `kShortestPaths(world, fromId, toId, k)` — for replanning alternatives
   - `paretoRoutes(world, fromId, toId)` — multi-objective frontier
10. Implement `src/engine/planner.ts` — plan generation
    - `generatePlan(world, bom)` — initial plan using graph search
    - `replan(world, plan, disruption)` — replan affected shipments
11. Implement `src/engine/disruptions.ts` — disruption types and application
    - `DISRUPTION_TYPES` — constant list
    - `applyDisruption(world, disruption, target)` — modify world state
    - `tickDisruptions(disruptions, world)` — decrement timers, clear expired
12. Implement `src/engine/simulator.ts` — tick logic
    - `simulateTick(state)` — pure function, returns new state

### Phase 3: State Management
13. Implement `src/store/gameStore.ts` — Zustand store
    - State: phase, world, plan, tick, chaosBudget, disruptions, events, aiMessage
    - Actions: startGame, tick, applyDisruption, pause, setSpeed, selectSite, selectRoute
    - Derived: activeDisruptions, constraints, shipmentStatuses

### Phase 4: AI Integration
14. Implement `src/ai/prompts.ts` — context builders
    - `buildGameContext(state)` — serializes game state for AI
    - `SYSTEM_PROMPT` — AI planner personality
15. Implement `src/ai/aiExplainer.ts` — Anthropic API integration
    - `explainDisruption(state, disruption)` — call Claude on disruption
    - `explainReplan(state, oldPlan, newPlan)` — explain route changes
    - Handle loading states and errors gracefully

### Phase 5: UI Components
16. Implement `src/components/TopBar.tsx` — timer, chaos budget, speed controls
17. Implement `src/components/WorldMap.tsx` — main SVG map container
18. Implement `src/components/SiteNode.tsx` — clickable site circles
19. Implement `src/components/RouteEdge.tsx` — route lines with transport mode styling
20. Implement `src/components/ShipmentDot.tsx` — animated dots moving along routes
21. Implement `src/components/StatusPanel.tsx` — right panel container
22. Implement `src/components/AiStatusBox.tsx` — AI message display
23. Implement `src/components/ShipmentCard.tsx` — individual shipment progress
24. Implement `src/components/EventLog.tsx` — scrollable event history
25. Implement `src/components/BomOverlay.tsx` — BOM tree overlay
26. Implement `src/components/ChaosPanel.tsx` — disruption picker with target selection
27. Implement `src/components/TitleScreen.tsx` — start screen
28. Implement `src/components/ResultScreen.tsx` — win/lose summary with stats

### Phase 6: Assembly
29. Implement `src/components/GameScreen.tsx` — compose map + panels
30. Implement `src/App.tsx` — phase router (title → game → result)
31. Wire up the simulation loop (setInterval in GameScreen, calling store.tick)

### Phase 7: Polish
32. Add animations: shipment dots, new node glow, disruption effects
33. Add sound effects (optional): disruption impacts, delivery chime
34. Add tooltips on hover for routes and sites
35. Ensure responsive layout (min-width handling)
36. Error boundaries around AI calls

### Phase 8: Optional — Neo4j Integration
37. Add Neo4j driver (`neo4j-driver` package)
38. Create `src/engine/neo4jClient.ts` — connection and query helpers
39. On world generation, persist to Neo4j:
    ```cypher
    CREATE (s:Site {id: $id, name: $name, ...})
    CREATE (a)-[:ROUTE {mode: $mode, time: $time, ...}]->(b)
    ```
40. Replace in-memory graph search with Cypher queries:
    ```cypher
    MATCH path = shortestPath((a:Site)-[:ROUTE*]-(b:Site))
    WHERE a.id = $from AND b.id = $to
    AND NONE(r IN relationships(path) WHERE r.blocked = true)
    RETURN path
    ```

## Code Style Guidelines

- Use TypeScript strict mode
- All game logic must be pure functions (engine/) — no side effects
- State mutations only through Zustand actions
- Components should be small and focused (< 100 lines each)
- Use Tailwind for styling, matching the dark theme from prototype:
  - Background: `bg-[#080c14]`
  - Surface: `bg-[#0f1420]`, `bg-[#111827]`
  - Border: `border-[#1e293b]`
  - Text: `text-[#e2e8f0]`, `text-[#94a3b8]`, `text-[#64748b]`
  - Accent: `text-emerald-400` (#10b981)
  - Danger: `text-red-400` (#ef4444)

## Testing Notes

- Engine functions should be testable without React
- Key things to test:
  - World generation always produces a connected graph
  - Dijkstra finds correct shortest paths
  - Disruption application/removal is symmetric
  - Simulation tick is deterministic
  - BOM capabilities are fully covered by generated sites
