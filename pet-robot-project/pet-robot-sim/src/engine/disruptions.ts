import type { World, Disruption, DisruptionTemplate, DisruptionTarget } from '../store/types.ts';

/**
 * Apply a disruption to the world, returning a new World with modified routes/sites.
 * Also returns a human-readable event message describing what happened.
 */
export function applyDisruption(
  world: World,
  template: DisruptionTemplate,
  target: DisruptionTarget,
  tick: number,
): { world: World; disruption: Disruption; eventMsg: string } {
  const sites = world.sites.map(s => ({ ...s, capabilities: [...s.capabilities] }));
  const routes = world.routes.map(r => ({ ...r }));
  let eventMsg = '';

  const disruption: Disruption = {
    ...template,
    remaining: template.duration,
    tick,
    targetRoute: target.routeId,
    targetSite: target.siteId,
    targetRegion: target.region,
  };

  switch (template.type) {
    case 'route': {
      if (target.routeId !== undefined) {
        routes[target.routeId].disabled = true;
        const from = sites[routes[target.routeId].from].name;
        const to = sites[routes[target.routeId].to].name;
        eventMsg = `${template.icon} ${template.name}: ${from} \u2192 ${to} route BLOCKED for ${template.duration}h`;
      }
      break;
    }
    case 'route_delay': {
      if (target.routeId !== undefined) {
        routes[target.routeId].extraDelay = 24;
        const from = sites[routes[target.routeId].from].name;
        const to = sites[routes[target.routeId].to].name;
        eventMsg = `${template.icon} ${template.name}: +24h delay on ${from} \u2192 ${to}`;
      }
      break;
    }
    case 'region_slow': {
      if (target.region) {
        for (const r of routes) {
          if (sites[r.from]?.name === target.region || sites[r.to]?.name === target.region) {
            r.slowdown = 3;
          }
        }
        eventMsg = `${template.icon} ${template.name}: All routes through ${target.region} slowed 3\u00D7 for ${template.duration}h`;
      }
      break;
    }
    case 'region_cost': {
      if (target.region) {
        for (const r of routes) {
          if (sites[r.from]?.name === target.region || sites[r.to]?.name === target.region) {
            r.costMult = 2;
          }
        }
        eventMsg = `${template.icon} ${template.name}: Route costs through ${target.region} doubled for ${template.duration}h`;
      }
      break;
    }
    case 'site': {
      if (target.siteId !== undefined) {
        sites[target.siteId].disabled = template.name;
        eventMsg = `${template.icon} ${template.name}: ${sites[target.siteId].name} DISABLED for ${template.duration}h`;
      }
      break;
    }
    case 'cap_slow': {
      if (template.capTarget) {
        for (const r of routes) {
          const fromHasCap = sites[r.from]?.capabilities.includes(template.capTarget);
          const toHasCap = sites[r.to]?.capabilities.includes(template.capTarget);
          if (fromHasCap || toHasCap) {
            r.slowdown = 2;
          }
        }
        eventMsg = `${template.icon} ${template.name}: ${template.capTarget} sites need 2\u00D7 lead time for ${template.duration}h`;
      }
      break;
    }
  }

  return {
    world: { sites, routes },
    disruption,
    eventMsg,
  };
}

/**
 * Tick all active disruptions: decrement timers and clear expired effects.
 * Returns new world state and updated disruptions list.
 */
export function tickDisruptions(
  disruptions: Disruption[],
  world: World,
): { disruptions: Disruption[]; world: World } {
  const sites = world.sites.map(s => ({ ...s, capabilities: [...s.capabilities] }));
  const routes = world.routes.map(r => ({ ...r }));

  const updatedDisruptions = disruptions.map(d => ({
    ...d,
    remaining: Math.max(0, d.remaining - 1),
  }));

  // Clear effects of expired disruptions
  for (const d of updatedDisruptions) {
    if (d.remaining > 0) continue; // Still active

    // Only clear on the tick it actually expires (was 1, now 0)
    const prev = disruptions.find(
      od => od.tick === d.tick && od.name === d.name && od.remaining === 1,
    );
    if (!prev) continue;

    switch (d.type) {
      case 'route': {
        if (d.targetRoute !== undefined) {
          routes[d.targetRoute].disabled = false;
        }
        break;
      }
      case 'route_delay': {
        if (d.targetRoute !== undefined) {
          routes[d.targetRoute].extraDelay = 0;
        }
        break;
      }
      case 'region_slow': {
        if (d.targetRegion) {
          for (const r of routes) {
            if (sites[r.from]?.name === d.targetRegion || sites[r.to]?.name === d.targetRegion) {
              r.slowdown = 1;
            }
          }
        }
        break;
      }
      case 'region_cost': {
        if (d.targetRegion) {
          for (const r of routes) {
            if (sites[r.from]?.name === d.targetRegion || sites[r.to]?.name === d.targetRegion) {
              r.costMult = 1;
            }
          }
        }
        break;
      }
      case 'site': {
        if (d.targetSite !== undefined) {
          sites[d.targetSite].disabled = null;
        }
        break;
      }
      case 'cap_slow': {
        if (d.capTarget) {
          for (const r of routes) {
            const fromHasCap = sites[r.from]?.capabilities.includes(d.capTarget);
            const toHasCap = sites[r.to]?.capabilities.includes(d.capTarget);
            if (fromHasCap || toHasCap) {
              r.slowdown = 1;
            }
          }
        }
        break;
      }
    }
  }

  return {
    disruptions: updatedDisruptions,
    world: { sites, routes },
  };
}
