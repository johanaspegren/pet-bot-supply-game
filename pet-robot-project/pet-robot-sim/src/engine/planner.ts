import type { World, Site, Plan, Shipment, BomNode, Disruption } from '../store/types.ts';
import { findBestRoute, kShortestPaths } from './graphSearch.ts';

/**
 * Find a site that has the given capability and is not disabled.
 * Randomly selects among candidates for variety.
 */
function findSiteForCap(
  sites: Site[],
  cap: string,
  exclude: number[] = [],
): Site | null {
  const candidates = sites.filter(
    s => s.capabilities.includes(cap) && !s.disabled && !exclude.includes(s.id),
  );
  if (candidates.length === 0) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

/**
 * Generate the initial supply chain plan using graph search.
 *
 * Maps each BOM sub-assembly to a capable site, finds optimal routes
 * to the assembly site, then plans the final leg to distribution.
 */
export function generatePlan(world: World, bom: BomNode): Plan | null {
  const { sites } = world;

  const assemblySite = findSiteForCap(sites, 'Final Assembly');
  const distSite = findSiteForCap(sites, 'EU Distribution');
  if (!assemblySite || !distSite) return null;

  const shipments: Shipment[] = [];
  let totalTime = 0;
  let totalCost = 0;
  let totalCO2 = 0;

  // Plan shipments for each sub-assembly
  const children = bom.children ?? [];
  for (const sub of children) {
    const sourceSite = findSiteForCap(sites, sub.capability);
    if (!sourceSite) continue;

    const route = findBestRoute(world, sourceSite.id, assemblySite.id);
    if (route) {
      shipments.push({
        id: `ship-${shipments.length}`,
        component: sub.name,
        from: sourceSite.id,
        to: assemblySite.id,
        route,
        progress: 0,
        totalTime: route.totalTime,
        status: 'in_transit',
        arrived: false,
      });
      totalTime = Math.max(totalTime, route.totalTime);
      totalCost += route.totalCost;
      totalCO2 += route.totalCO2;
    }
  }

  // Final leg: assembly to distribution
  const finalRoute = findBestRoute(world, assemblySite.id, distSite.id);
  if (finalRoute) {
    shipments.push({
      id: 'ship-final',
      component: 'Pet Robot (assembled)',
      from: assemblySite.id,
      to: distSite.id,
      route: finalRoute,
      progress: 0,
      totalTime: finalRoute.totalTime,
      status: 'waiting',
      arrived: false,
      isFinal: true,
    });
    totalTime += finalRoute.totalTime;
    totalCost += finalRoute.totalCost;
    totalCO2 += finalRoute.totalCO2;
  }

  return { shipments, assemblySite, distSite, totalTime, totalCost, totalCO2 };
}

/**
 * Replan affected shipments after a disruption.
 *
 * For each active (non-delivered) shipment, checks if its current route
 * is blocked or significantly slowed, and attempts to find an alternative.
 *
 * Returns a new plan with updated shipments.
 */
export function replan(world: World, plan: Plan, _disruption: Disruption): Plan {
  const newShipments = plan.shipments.map(shipment => {
    // Only replan active, non-delivered shipments
    if (shipment.arrived || shipment.status === 'delivered') return shipment;
    if (shipment.status === 'waiting') return shipment;

    // Check if current route is affected
    const isBlocked = shipment.route.path.some(r => {
      const worldRoute = world.routes.find(wr => wr.id === r.id);
      return worldRoute?.disabled;
    });

    const isSlowed = shipment.route.path.some(r => {
      const worldRoute = world.routes.find(wr => wr.id === r.id);
      return worldRoute && worldRoute.slowdown > 1;
    });

    if (!isBlocked && !isSlowed) return shipment;

    // Try to find alternative routes
    const alternatives = kShortestPaths(world, shipment.from, shipment.to, 3);
    if (alternatives.length === 0) {
      // No alternative found — mark as blocked
      return { ...shipment, status: 'blocked' as const };
    }

    // Pick the best alternative
    const best = alternatives[0];

    // Calculate remaining time if we wait for disruption to clear
    const remainingOnCurrent = shipment.totalTime - shipment.progress;

    // Only reroute if the new route is meaningfully better than waiting
    if (!isBlocked && best.totalTime > remainingOnCurrent * 1.5) {
      return shipment; // Better to wait
    }

    return {
      ...shipment,
      route: best,
      totalTime: best.totalTime,
      progress: 0, // Reset progress on reroute
      status: 'rerouting' as const,
    };
  });

  // Recalculate plan totals
  let totalTime = 0;
  let totalCost = 0;
  let totalCO2 = 0;
  for (const s of newShipments) {
    if (!s.isFinal) {
      totalTime = Math.max(totalTime, s.totalTime);
    }
    totalCost += s.route.totalCost;
    totalCO2 += s.route.totalCO2;
  }
  const finalShipment = newShipments.find(s => s.isFinal);
  if (finalShipment) {
    totalTime += finalShipment.totalTime;
  }

  return {
    ...plan,
    shipments: newShipments,
    totalTime,
    totalCost,
    totalCO2,
  };
}
