import type { World, Plan, Shipment, Disruption, Constraints, GamePhase, GameEvent } from '../store/types.ts';
import { tickDisruptions } from './disruptions.ts';

export interface GameState {
  world: World;
  plan: Plan;
  tick: number;
  disruptions: Disruption[];
  constraints: Constraints;
  phase: GamePhase;
  events: GameEvent[];
}

export interface TickResult {
  world: World;
  plan: Plan;
  tick: number;
  disruptions: Disruption[];
  phase: GamePhase;
  events: GameEvent[];
}

/**
 * Advance the simulation by one tick (1 hour).
 *
 * Pure function: takes current state, returns new state.
 *
 * Steps per tick:
 * 1. Decrement disruption timers, clear expired effects
 * 2. Update shipment progress (blocked, slowed, or normal)
 * 3. Start final assembly shipment when all components arrive
 * 4. Check win/lose conditions
 */
export function simulateTick(state: GameState): TickResult {
  const newTick = state.tick + 1;
  const newEvents: GameEvent[] = [...state.events];

  // 1. Tick disruptions
  const { disruptions: updatedDisruptions, world: updatedWorld } = tickDisruptions(
    state.disruptions,
    state.world,
  );

  // Log expired disruptions
  for (let i = 0; i < state.disruptions.length; i++) {
    if (state.disruptions[i].remaining === 1 && updatedDisruptions[i].remaining === 0) {
      newEvents.push({
        tick: newTick,
        msg: `\u2705 ${state.disruptions[i].name} has expired`,
        type: 'info',
      });
    }
  }

  // 2. Update shipment progress
  const newShipments: Shipment[] = state.plan.shipments.map(s => ({ ...s }));
  const componentShipments = newShipments.filter(s => !s.isFinal);
  const allComponentsArrived = componentShipments.every(s => s.arrived);

  for (const shipment of newShipments) {
    // Final shipment waits for all components
    if (shipment.isFinal && !allComponentsArrived) {
      shipment.status = 'waiting';
      continue;
    }

    // Skip already-delivered shipments
    if (shipment.arrived) continue;

    // Activate final shipment when all components arrive
    if (shipment.isFinal && shipment.status === 'waiting' && allComponentsArrived) {
      shipment.status = 'in_transit';
    }

    // Rerouting shipments resume as in_transit
    if (shipment.status === 'rerouting') {
      shipment.status = 'in_transit';
    }

    if (shipment.status === 'in_transit') {
      // Check if any route segment is blocked
      const isBlocked = shipment.route.path.some(r => {
        const worldRoute = updatedWorld.routes.find(wr => wr.id === r.id);
        return worldRoute?.disabled;
      });

      if (isBlocked) {
        shipment.status = 'blocked';
      } else {
        // Calculate speed modifier from slowdowns
        const speedMod = shipment.route.path.reduce((acc, r) => {
          const worldRoute = updatedWorld.routes.find(wr => wr.id === r.id);
          return Math.max(acc, worldRoute?.slowdown ?? 1);
        }, 1);

        shipment.progress += 1 / speedMod;

        if (shipment.progress >= shipment.totalTime) {
          shipment.progress = shipment.totalTime;
          shipment.arrived = true;
          shipment.status = 'delivered';
          newEvents.push({
            tick: newTick,
            msg: `\u{1F4E6} ${shipment.component} delivered!`,
            type: 'info',
          });
        }
      }
    }

    // Unblock shipments when route clears
    if (shipment.status === 'blocked') {
      const stillBlocked = shipment.route.path.some(r => {
        const worldRoute = updatedWorld.routes.find(wr => wr.id === r.id);
        return worldRoute?.disabled;
      });
      if (!stillBlocked) {
        shipment.status = 'in_transit';
      }
    }
  }

  // 3. Check win/lose conditions
  let newPhase: GamePhase = state.phase;

  const finalShipment = newShipments.find(s => s.isFinal);
  if (finalShipment?.arrived) {
    newPhase = 'won';
    newEvents.push({
      tick: newTick,
      msg: '\u{1F389} Pet Robot delivered! AI wins!',
      type: 'info',
    });
  }

  if (newTick >= state.constraints.deadline && newPhase !== 'won') {
    newPhase = 'lost';
    newEvents.push({
      tick: newTick,
      msg: '\u23F0 DEADLINE BREACHED! Shipment failed.',
      type: 'fail',
    });
  }

  return {
    world: updatedWorld,
    plan: {
      ...state.plan,
      shipments: newShipments,
    },
    tick: newTick,
    disruptions: updatedDisruptions,
    phase: newPhase,
    events: newEvents,
  };
}
