// ====== Core Game Types ======

export type TransportMode = 'sea' | 'air' | 'rail' | 'truck';

export type ShipmentStatus =
  | 'waiting'
  | 'in_transit'
  | 'blocked'
  | 'delivered'
  | 'rerouting';

export type DisruptionType =
  | 'route'
  | 'route_delay'
  | 'region_slow'
  | 'region_cost'
  | 'site'
  | 'cap_slow';

export type GamePhase = 'title' | 'running' | 'won' | 'lost';

export type EventType = 'info' | 'chaos' | 'ai' | 'fail';

// ====== Data Models ======

export interface Site {
  id: number;
  name: string;
  x: number; // 0-1 normalized map position
  y: number;
  color: string;
  capabilities: string[];
  disabled: string | null; // null = active, string = reason
}

export interface Route {
  id: number;
  from: number; // site ID
  to: number;
  mode: TransportMode;
  icon: string;
  color: string;
  baseTime: number; // hours
  cost: number; // USD
  co2: number; // kg
  reliability: number; // 0-1
  // Dynamic state (modified by disruptions)
  disabled: boolean;
  slowdown: number; // multiplier, 1 = normal
  costMult: number;
  extraDelay: number; // hours
}

export interface World {
  sites: Site[];
  routes: Route[];
}

export interface BomNode {
  name: string;
  capability: string;
  children?: BomNode[];
}

export interface PlannedRoute {
  path: Route[];
  totalTime: number;
  totalCost: number;
  totalCO2: number;
}

export interface Shipment {
  id: string;
  component: string;
  from: number; // site ID
  to: number;
  route: PlannedRoute;
  progress: number; // hours completed
  totalTime: number;
  status: ShipmentStatus;
  arrived: boolean;
  isFinal?: boolean; // true for assembly -> distribution leg
}

export interface Plan {
  shipments: Shipment[];
  assemblySite: Site;
  distSite: Site;
  totalTime: number;
  totalCost: number;
  totalCO2: number;
}

export interface DisruptionTemplate {
  name: string;
  icon: string;
  desc: string;
  type: DisruptionType;
  duration: number; // hours
  cost: number; // chaos budget points
  capTarget?: string; // for cap_slow type
}

export interface Disruption extends DisruptionTemplate {
  remaining: number;
  tick: number; // when it was applied
  targetRoute?: number;
  targetSite?: number;
  targetRegion?: string;
}

export interface Constraints {
  deadline: number; // hours
  budget: number; // USD
  co2Limit: number; // kg
}

export interface GameEvent {
  tick: number;
  msg: string;
  type: EventType;
}

export interface RegionDef {
  name: string;
  x: number;
  y: number;
  color: string;
}

export interface TransportModeDef {
  mode: TransportMode;
  icon: string;
  speed: number;
  costMult: number;
  co2Mult: number;
  reliab: number;
  color: string;
}

export interface DisruptionTarget {
  routeId?: number;
  siteId?: number;
  region?: string;
}
