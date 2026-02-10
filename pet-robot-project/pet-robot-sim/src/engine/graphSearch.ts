import type { World, Route, PlannedRoute } from '../store/types.ts';

/**
 * Get all neighboring site IDs and their connecting routes for a given site,
 * treating routes as bidirectional and skipping disabled routes.
 */
function getNeighbors(world: World, siteId: number): Array<{ neighborId: number; route: Route }> {
  const neighbors: Array<{ neighborId: number; route: Route }> = [];
  for (const r of world.routes) {
    if (r.disabled) continue;
    if (r.from === siteId) {
      neighbors.push({ neighborId: r.to, route: r });
    } else if (r.to === siteId) {
      neighbors.push({ neighborId: r.from, route: r });
    }
  }
  return neighbors;
}

/**
 * Effective traversal time for a route, accounting for slowdown and extra delay.
 */
function effectiveTime(route: Route): number {
  return (route.baseTime + route.extraDelay) * route.slowdown;
}

/**
 * Effective cost for a route, accounting for cost multiplier.
 */
function effectiveCost(route: Route): number {
  return route.cost * route.costMult;
}

// ====== Dijkstra's Algorithm ======

interface DijkstraResult {
  dist: Map<number, number>;
  prev: Map<number, { routeId: number; from: number }>;
}

/**
 * Generic Dijkstra's shortest path over the world graph.
 * `weightFn` determines how each route is weighted (time, cost, etc.).
 */
export function dijkstra(
  world: World,
  fromId: number,
  weightFn: (route: Route) => number,
): DijkstraResult {
  const dist = new Map<number, number>();
  const prev = new Map<number, { routeId: number; from: number }>();
  const visited = new Set<number>();

  for (const s of world.sites) {
    dist.set(s.id, Infinity);
  }
  dist.set(fromId, 0);

  for (let iter = 0; iter < world.sites.length; iter++) {
    // Find unvisited node with minimum distance
    let u = -1;
    let minD = Infinity;
    for (const s of world.sites) {
      const d = dist.get(s.id)!;
      if (!visited.has(s.id) && d < minD) {
        minD = d;
        u = s.id;
      }
    }
    if (u === -1) break;
    visited.add(u);

    for (const { neighborId, route } of getNeighbors(world, u)) {
      const w = weightFn(route);
      const newDist = dist.get(u)! + w;
      if (newDist < dist.get(neighborId)!) {
        dist.set(neighborId, newDist);
        prev.set(neighborId, { routeId: route.id, from: u });
      }
    }
  }

  return { dist, prev };
}

/**
 * Reconstruct a path from Dijkstra results.
 */
function reconstructPath(
  world: World,
  prev: Map<number, { routeId: number; from: number }>,
  toId: number,
): PlannedRoute | null {
  // Reconstruct the path and compute totals from the edges
  const path: Route[] = [];
  let cur = toId;
  let totalCost = 0;
  let totalCO2 = 0;
  let totalTime = 0;

  while (prev.has(cur)) {
    const { routeId, from } = prev.get(cur)!;
    const route = world.routes.find(r => r.id === routeId)!;
    path.unshift(route);
    totalCost += effectiveCost(route);
    totalCO2 += route.co2;
    totalTime += effectiveTime(route);
    cur = from;
  }

  if (path.length === 0) return null;

  return {
    path,
    totalTime: Math.round(totalTime),
    totalCost: Math.round(totalCost),
    totalCO2: Math.round(totalCO2),
  };
}

/**
 * Find the time-optimized route between two sites.
 */
export function findBestRoute(world: World, fromId: number, toId: number): PlannedRoute | null {
  const { prev, dist } = dijkstra(world, fromId, effectiveTime);
  if (dist.get(toId) === Infinity) return null;
  return reconstructPath(world, prev, toId);
}

/**
 * Find the cost-optimized route between two sites.
 */
export function findCheapestRoute(world: World, fromId: number, toId: number): PlannedRoute | null {
  const { prev, dist } = dijkstra(world, fromId, effectiveCost);
  if (dist.get(toId) === Infinity) return null;
  return reconstructPath(world, prev, toId);
}

// ====== k-Shortest Paths (Yen's Algorithm) ======

/**
 * Find k shortest paths between two sites using Yen's algorithm.
 * Useful for replanning when routes are blocked.
 */
export function kShortestPaths(
  world: World,
  fromId: number,
  toId: number,
  k: number,
): PlannedRoute[] {
  const results: PlannedRoute[] = [];

  // Find the first shortest path
  const first = findBestRoute(world, fromId, toId);
  if (!first) return results;
  results.push(first);

  // Candidate paths (sorted by total time)
  const candidates: PlannedRoute[] = [];

  for (let i = 1; i < k; i++) {
    const prevPath = results[i - 1];

    for (let j = 0; j < prevPath.path.length; j++) {
      // Spur node: the node at position j in the previous path
      const spurNodeId = j === 0
        ? getStartNode(prevPath.path[0], fromId)
        : getEndNode(prevPath.path[j - 1], getStartNode(prevPath.path[0], fromId));

      // Root path: the first j edges of the previous path
      const rootPath = prevPath.path.slice(0, j);

      // Create a modified world with edges used by existing results removed
      const excludedRouteIds = new Set<number>();
      for (const result of results) {
        if (result.path.length > j) {
          // Check if root path matches
          const rootMatches = rootPath.every((r, idx) => result.path[idx]?.id === r.id);
          if (rootMatches) {
            excludedRouteIds.add(result.path[j].id);
          }
        }
      }

      // Create modified world excluding those routes
      const modifiedWorld: World = {
        sites: world.sites,
        routes: world.routes.map(r =>
          excludedRouteIds.has(r.id)
            ? { ...r, disabled: true }
            : r
        ),
      };

      // Find shortest path from spur node to destination
      const spurPath = findBestRoute(modifiedWorld, spurNodeId, toId);
      if (spurPath) {
        // Combine root path + spur path
        const fullPath = [...rootPath, ...spurPath.path];
        let totalTime = 0;
        let totalCost = 0;
        let totalCO2 = 0;
        for (const r of fullPath) {
          totalTime += effectiveTime(r);
          totalCost += effectiveCost(r);
          totalCO2 += r.co2;
        }

        const candidate: PlannedRoute = {
          path: fullPath,
          totalTime: Math.round(totalTime),
          totalCost: Math.round(totalCost),
          totalCO2: Math.round(totalCO2),
        };

        // Only add if not duplicate
        const isDup = candidates.some(c =>
          c.path.length === candidate.path.length &&
          c.path.every((r, idx) => r.id === candidate.path[idx].id)
        );
        if (!isDup) {
          candidates.push(candidate);
        }
      }
    }

    if (candidates.length === 0) break;

    // Sort candidates by total time and pick the best
    candidates.sort((a, b) => a.totalTime - b.totalTime);
    const best = candidates.shift()!;

    // Only add if not duplicate of existing results
    const isDup = results.some(r =>
      r.path.length === best.path.length &&
      r.path.every((route, idx) => route.id === best.path[idx].id)
    );
    if (!isDup) {
      results.push(best);
    }
  }

  return results;
}

/**
 * Get the starting node of a route edge given the origin.
 */
function getStartNode(route: Route, originId: number): number {
  return route.from === originId ? route.from : route.to;
}

/**
 * Get the end node of a route edge given the starting node.
 */
function getEndNode(route: Route, startNode: number): number {
  return route.from === startNode ? route.to : route.from;
}

// ====== Pareto-Optimal Routes ======

interface ParetoCandidate {
  path: Route[];
  time: number;
  cost: number;
  co2: number;
}

/**
 * Check if candidate A dominates candidate B (all objectives <= and at least one <).
 */
function dominates(a: ParetoCandidate, b: ParetoCandidate): boolean {
  return (
    a.time <= b.time &&
    a.cost <= b.cost &&
    a.co2 <= b.co2 &&
    (a.time < b.time || a.cost < b.cost || a.co2 < b.co2)
  );
}

/**
 * Find Pareto-optimal routes balancing time, cost, and CO2.
 * Uses BFS-based path enumeration with pruning.
 */
export function paretoRoutes(
  world: World,
  fromId: number,
  toId: number,
  maxPaths: number = 10,
): PlannedRoute[] {
  const frontier: ParetoCandidate[] = [];

  // BFS to enumerate paths (with depth limit to avoid explosion)
  interface QueueItem {
    siteId: number;
    path: Route[];
    time: number;
    cost: number;
    co2: number;
    visited: Set<number>;
  }

  const queue: QueueItem[] = [{
    siteId: fromId,
    path: [],
    time: 0,
    cost: 0,
    co2: 0,
    visited: new Set([fromId]),
  }];

  const maxDepth = Math.min(world.sites.length, 8);

  while (queue.length > 0) {
    const item = queue.shift()!;

    if (item.siteId === toId && item.path.length > 0) {
      const candidate: ParetoCandidate = {
        path: item.path,
        time: item.time,
        cost: item.cost,
        co2: item.co2,
      };

      // Check if dominated by any existing frontier point
      const isDominated = frontier.some(f => dominates(f, candidate));
      if (!isDominated) {
        // Remove frontier points dominated by this candidate
        for (let i = frontier.length - 1; i >= 0; i--) {
          if (dominates(candidate, frontier[i])) {
            frontier.splice(i, 1);
          }
        }
        frontier.push(candidate);
      }
      continue;
    }

    if (item.path.length >= maxDepth) continue;

    for (const { neighborId, route } of getNeighbors(world, item.siteId)) {
      if (item.visited.has(neighborId)) continue;

      const newTime = item.time + effectiveTime(route);
      const newCost = item.cost + effectiveCost(route);
      const newCO2 = item.co2 + route.co2;

      queue.push({
        siteId: neighborId,
        path: [...item.path, route],
        time: newTime,
        cost: newCost,
        co2: newCO2,
        visited: new Set([...item.visited, neighborId]),
      });
    }
  }

  // Convert to PlannedRoute and limit results
  return frontier
    .sort((a, b) => a.time - b.time)
    .slice(0, maxPaths)
    .map(f => ({
      path: f.path,
      totalTime: Math.round(f.time),
      totalCost: Math.round(f.cost),
      totalCO2: Math.round(f.co2),
    }));
}
