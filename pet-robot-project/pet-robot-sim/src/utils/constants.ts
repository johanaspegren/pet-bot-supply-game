import type { RegionDef, TransportModeDef, DisruptionTemplate } from '../store/types.ts';

export const REGIONS: RegionDef[] = [
  { name: 'Shenzhen', x: 0.78, y: 0.42, color: '#ef4444' },
  { name: 'Taipei', x: 0.82, y: 0.38, color: '#f97316' },
  { name: 'Seoul', x: 0.80, y: 0.32, color: '#eab308' },
  { name: 'Tokyo', x: 0.87, y: 0.33, color: '#84cc16' },
  { name: 'Singapore', x: 0.74, y: 0.55, color: '#22d3ee' },
  { name: 'Mumbai', x: 0.62, y: 0.45, color: '#a78bfa' },
  { name: 'Berlin', x: 0.48, y: 0.26, color: '#38bdf8' },
  { name: 'Rotterdam', x: 0.46, y: 0.24, color: '#818cf8' },
  { name: 'Istanbul', x: 0.54, y: 0.34, color: '#f472b6' },
  { name: 'S\u00e3o Paulo', x: 0.28, y: 0.65, color: '#fb923c' },
  { name: 'Detroit', x: 0.22, y: 0.30, color: '#34d399' },
  { name: 'Mexico City', x: 0.16, y: 0.45, color: '#fbbf24' },
];

export const CAPABILITIES = [
  'Chip Fabrication',
  'PCB Assembly',
  'Battery Production',
  'Motor Manufacturing',
  'Sensor Production',
  'Plastic Molding',
  'Final Assembly',
  'Packaging & QC',
  'Raw Materials',
  'Display Manufacturing',
  'Firmware Flashing',
  'EU Distribution',
] as const;

export const REQUIRED_CAPABILITIES = [
  'Chip Fabrication',
  'PCB Assembly',
  'Battery Production',
  'Motor Manufacturing',
  'Sensor Production',
  'Plastic Molding',
  'Final Assembly',
  'Packaging & QC',
  'EU Distribution',
] as const;

export const TRANSPORT_MODES: TransportModeDef[] = [
  { mode: 'sea', icon: '\u{1F6A2}', speed: 0.3, costMult: 1, co2Mult: 1.2, reliab: 0.85, color: '#38bdf8' },
  { mode: 'air', icon: '\u2708\uFE0F', speed: 1.5, costMult: 4, co2Mult: 3.5, reliab: 0.95, color: '#a78bfa' },
  { mode: 'rail', icon: '\u{1F682}', speed: 0.6, costMult: 1.8, co2Mult: 0.6, reliab: 0.90, color: '#34d399' },
  { mode: 'truck', icon: '\u{1F69B}', speed: 0.8, costMult: 2.2, co2Mult: 2.0, reliab: 0.88, color: '#fb923c' },
];

export const DISRUPTION_TEMPLATES: DisruptionTemplate[] = [
  { name: 'Port Strike', icon: '\u26D4', desc: 'Shuts down a route for 48h', type: 'route', duration: 48, cost: 1 },
  { name: 'Typhoon', icon: '\u{1F300}', desc: 'Slows routes from a region by 3\u00D7', type: 'region_slow', duration: 36, cost: 1 },
  { name: 'Factory Fire', icon: '\u{1F525}', desc: "Disables a site's capability", type: 'site', duration: 72, cost: 2 },
  { name: 'Tariff Spike', icon: '\u{1F4B0}', desc: 'Doubles cost on routes through a region', type: 'region_cost', duration: 96, cost: 1 },
  { name: 'Customs Hold', icon: '\u{1F6C3}', desc: 'Adds 24h delay to a specific route', type: 'route_delay', duration: 24, cost: 1 },
  { name: 'Chip Shortage', icon: '\u{1F50C}', desc: 'Chip fab sites need 2\u00D7 lead time', type: 'cap_slow', capTarget: 'Chip Fabrication', duration: 60, cost: 2 },
];

export const MAP_WIDTH = 900;
export const MAP_HEIGHT = 500;

export const INITIAL_CHAOS_BUDGET = 6;

/** Multiplier applied to the AI's initial plan time to derive the deadline */
export const DEADLINE_MULTIPLIER = 1.8;
/** Multiplier applied to the AI's initial plan cost to derive the budget */
export const BUDGET_MULTIPLIER = 1.6;
/** Multiplier applied to the AI's initial plan CO2 to derive the CO2 limit */
export const CO2_MULTIPLIER = 1.6;
