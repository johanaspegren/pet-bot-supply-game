import type { Site, Route, World } from '../store/types.ts';
import { REGIONS, CAPABILITIES, REQUIRED_CAPABILITIES, TRANSPORT_MODES } from '../utils/constants.ts';

/**
 * Shuffle an array in place (Fisher-Yates) and return it.
 */
function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Compute Euclidean distance between two sites based on normalized coords.
 */
function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Select a transport mode based on distance between sites.
 */
function pickTransportMode(dist: number) {
  if (dist < 0.15) {
    return TRANSPORT_MODES[3]; // truck
  }
  if (dist < 0.3) {
    return Math.random() > 0.5 ? TRANSPORT_MODES[2] : TRANSPORT_MODES[0]; // rail or sea
  }
  return Math.random() > 0.3 ? TRANSPORT_MODES[0] : TRANSPORT_MODES[1]; // sea or air
}

/**
 * Check whether every node in the graph can reach every other node
 * via undirected route traversal (BFS connectivity check).
 */
function isConnected(sites: Site[], routes: Route[]): boolean {
  if (sites.length === 0) return true;
  const adj = new Map<number, number[]>();
  for (const s of sites) adj.set(s.id, []);
  for (const r of routes) {
    adj.get(r.from)!.push(r.to);
    adj.get(r.to)!.push(r.from);
  }
  const visited = new Set<number>();
  const queue = [sites[0].id];
  visited.add(sites[0].id);
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const n of adj.get(cur) ?? []) {
      if (!visited.has(n)) {
        visited.add(n);
        queue.push(n);
      }
    }
  }
  return visited.size === sites.length;
}

/**
 * Ensure the graph is connected by adding minimum-distance edges between
 * disconnected components.
 */
function ensureConnectivity(sites: Site[], routes: Route[]): Route[] {
  // Build union-find
  const parent = new Map<number, number>();
  for (const s of sites) parent.set(s.id, s.id);

  function find(x: number): number {
    while (parent.get(x) !== x) {
      parent.set(x, parent.get(parent.get(x)!)!);
      x = parent.get(x)!;
    }
    return x;
  }
  function union(a: number, b: number) {
    parent.set(find(a), find(b));
  }

  for (const r of routes) union(r.from, r.to);

  // Find distinct components
  const components = new Map<number, number[]>();
  for (const s of sites) {
    const root = find(s.id);
    if (!components.has(root)) components.set(root, []);
    components.get(root)!.push(s.id);
  }

  if (components.size <= 1) return routes;

  // Connect components by finding closest pair between each pair of components
  const result = [...routes];
  let rid = routes.length > 0 ? Math.max(...routes.map(r => r.id)) + 1 : 0;
  const compList = [...components.values()];

  for (let ci = 1; ci < compList.length; ci++) {
    let bestDist = Infinity;
    let bestA = -1;
    let bestB = -1;

    for (const a of compList[0]) {
      for (const b of compList[ci]) {
        const d = distance(sites[a], sites[b]);
        if (d < bestDist) {
          bestDist = d;
          bestA = a;
          bestB = b;
        }
      }
    }

    const mode = pickTransportMode(bestDist);
    const baseTime = Math.round(bestDist * 200 / mode.speed);
    result.push({
      id: rid++,
      from: bestA,
      to: bestB,
      mode: mode.mode,
      icon: mode.icon,
      color: mode.color,
      baseTime,
      cost: Math.round(baseTime * mode.costMult * (0.8 + Math.random() * 0.4)),
      co2: Math.round(baseTime * mode.co2Mult * (0.8 + Math.random() * 0.4)),
      reliability: mode.reliab + (Math.random() * 0.1 - 0.05),
      disabled: false,
      slowdown: 1,
      costMult: 1,
      extraDelay: 0,
    });

    // Merge component into compList[0]
    compList[0].push(...compList[ci]);
  }

  return result;
}

/**
 * Procedurally generate a game world with 7-10 sites and transport routes.
 *
 * Guarantees:
 * - All required BOM capabilities are covered by at least one site
 * - The graph is connected (at least one path between any two sites)
 */
export function generateWorld(): World {
  const numSites = 7 + Math.floor(Math.random() * 4); // 7-10
  const chosen = shuffle([...REGIONS]).slice(0, numSites);

  const required = [...REQUIRED_CAPABILITIES];
  const allCaps = [...CAPABILITIES];

  const sites: Site[] = chosen.map((r, i) => {
    const caps: string[] = [];

    // Assign one required capability per site (while we have required caps left)
    if (i < required.length) {
      caps.push(required[i]);
    }

    // Add 0-2 random extra capabilities
    const extras = allCaps.filter(c => !caps.includes(c) && !(required as readonly string[]).includes(c));
    const numExtra = Math.floor(Math.random() * 2);
    for (let j = 0; j < numExtra && extras.length > 0; j++) {
      const idx = Math.floor(Math.random() * extras.length);
      caps.push(extras.splice(idx, 1)[0]);
    }

    // Some sites get extra required caps too (for redundancy)
    if (Math.random() > 0.6) {
      const avail = required.filter(c => !caps.includes(c));
      if (avail.length > 0) {
        caps.push(avail[Math.floor(Math.random() * avail.length)]);
      }
    }

    return {
      id: i,
      name: r.name,
      x: r.x,
      y: r.y,
      color: r.color,
      capabilities: caps,
      disabled: null,
    };
  });

  // Ensure all required capabilities exist somewhere
  for (const cap of required) {
    if (!sites.some(s => s.capabilities.includes(cap))) {
      const site = sites[Math.floor(Math.random() * sites.length)];
      site.capabilities.push(cap);
    }
  }

  // Generate routes between sites
  let routes: Route[] = [];
  let rid = 0;

  for (let i = 0; i < sites.length; i++) {
    for (let j = i + 1; j < sites.length; j++) {
      const dist = distance(sites[i], sites[j]);

      // Connect if close, or randomly for longer routes
      const shouldConnect =
        dist < 0.25 ||
        (dist < 0.5 && Math.random() > 0.5) ||
        Math.random() > 0.85;

      if (shouldConnect) {
        const mode = pickTransportMode(dist);
        const baseTime = Math.round(dist * 200 / mode.speed);
        routes.push({
          id: rid++,
          from: i,
          to: j,
          mode: mode.mode,
          icon: mode.icon,
          color: mode.color,
          baseTime,
          cost: Math.round(baseTime * mode.costMult * (0.8 + Math.random() * 0.4)),
          co2: Math.round(baseTime * mode.co2Mult * (0.8 + Math.random() * 0.4)),
          reliability: mode.reliab + (Math.random() * 0.1 - 0.05),
          disabled: false,
          slowdown: 1,
          costMult: 1,
          extraDelay: 0,
        });
      }
    }
  }

  // Ensure graph connectivity
  if (!isConnected(sites, routes)) {
    routes = ensureConnectivity(sites, routes);
  }

  return { sites, routes };
}
