import type { BomNode } from '../store/types.ts';

export const BOM: BomNode = {
  name: 'Pet Robot',
  capability: 'Final Assembly',
  children: [
    {
      name: 'Compute & Comm',
      capability: 'Chip Fabrication',
      children: [
        { name: 'Main SoC', capability: 'Chip Fabrication' },
        { name: 'WiFi/BT Module', capability: 'PCB Assembly' },
        { name: 'RAM 4GB', capability: 'Chip Fabrication' },
      ],
    },
    {
      name: 'Sensing',
      capability: 'Sensor Production',
      children: [
        { name: 'Camera Module', capability: 'Sensor Production' },
        { name: 'Mic Array', capability: 'Sensor Production' },
        { name: 'Touch Sensors', capability: 'Sensor Production' },
        { name: 'IMU 6-axis', capability: 'Sensor Production' },
      ],
    },
    {
      name: 'Actuation',
      capability: 'Motor Manufacturing',
      children: [
        { name: 'Servo Motors \u00D74', capability: 'Motor Manufacturing' },
        { name: 'Speaker', capability: 'PCB Assembly' },
        { name: 'LED Array', capability: 'Display Manufacturing' },
      ],
    },
    {
      name: 'Power',
      capability: 'Battery Production',
      children: [
        { name: 'Li-Po Cell 5000mAh', capability: 'Battery Production' },
        { name: 'BMS Board', capability: 'PCB Assembly' },
        { name: 'USB-C Charger', capability: 'PCB Assembly' },
      ],
    },
    {
      name: 'Enclosure',
      capability: 'Plastic Molding',
      children: [
        { name: 'Shell (Top)', capability: 'Plastic Molding' },
        { name: 'Shell (Bottom)', capability: 'Plastic Molding' },
        { name: 'Rubber Feet \u00D74', capability: 'Plastic Molding' },
      ],
    },
    {
      name: 'Integration',
      capability: 'Final Assembly',
      children: [
        { name: 'Firmware Flash', capability: 'Firmware Flashing' },
        { name: 'Final Assembly', capability: 'Final Assembly' },
        { name: 'Box & Manual', capability: 'Packaging & QC' },
      ],
    },
  ],
};

/** Collect all unique capabilities required by the BOM tree */
export function getRequiredCapabilities(node: BomNode = BOM): Set<string> {
  const caps = new Set<string>();
  caps.add(node.capability);
  if (node.children) {
    for (const child of node.children) {
      for (const cap of getRequiredCapabilities(child)) {
        caps.add(cap);
      }
    }
  }
  return caps;
}

/** Flatten the BOM into a list of leaf nodes */
export function getBomLeaves(node: BomNode = BOM): BomNode[] {
  if (!node.children || node.children.length === 0) {
    return [node];
  }
  return node.children.flatMap(child => getBomLeaves(child));
}
