import { useState, useRef, useEffect, useCallback } from "react";

// ====== CONSTANTS ======
const REGIONS = [
  { name: "Shenzhen", x: 0.78, y: 0.42, color: "#ef4444" },
  { name: "Taipei", x: 0.82, y: 0.38, color: "#f97316" },
  { name: "Seoul", x: 0.80, y: 0.32, color: "#eab308" },
  { name: "Tokyo", x: 0.87, y: 0.33, color: "#84cc16" },
  { name: "Singapore", x: 0.74, y: 0.55, color: "#22d3ee" },
  { name: "Mumbai", x: 0.62, y: 0.45, color: "#a78bfa" },
  { name: "Berlin", x: 0.48, y: 0.26, color: "#38bdf8" },
  { name: "Rotterdam", x: 0.46, y: 0.24, color: "#818cf8" },
  { name: "Istanbul", x: 0.54, y: 0.34, color: "#f472b6" },
  { name: "São Paulo", x: 0.28, y: 0.65, color: "#fb923c" },
  { name: "Detroit", x: 0.22, y: 0.30, color: "#34d399" },
  { name: "Mexico City", x: 0.16, y: 0.45, color: "#fbbf24" },
];

const CAPABILITIES = [
  "Chip Fabrication", "PCB Assembly", "Battery Production", "Motor Manufacturing",
  "Sensor Production", "Plastic Molding", "Final Assembly", "Packaging & QC",
  "Raw Materials", "Display Manufacturing", "Firmware Flashing", "EU Distribution"
];

const TRANSPORT_MODES = [
  { mode: "sea", icon: "🚢", speed: 0.3, costMult: 1, co2Mult: 1.2, reliab: 0.85, color: "#38bdf8" },
  { mode: "air", icon: "✈️", speed: 1.5, costMult: 4, co2Mult: 3.5, reliab: 0.95, color: "#a78bfa" },
  { mode: "rail", icon: "🚂", speed: 0.6, costMult: 1.8, co2Mult: 0.6, reliab: 0.90, color: "#34d399" },
  { mode: "truck", icon: "🚛", speed: 0.8, costMult: 2.2, co2Mult: 2.0, reliab: 0.88, color: "#fb923c" },
];

const BOM = {
  name: "Pet Robot 🤖", children: [
    { name: "Compute & Comm", cap: "Chip Fabrication", children: [
      { name: "Main SoC", cap: "Chip Fabrication" },
      { name: "WiFi/BT Module", cap: "PCB Assembly" },
      { name: "RAM 4GB", cap: "Chip Fabrication" },
    ]},
    { name: "Sensing", cap: "Sensor Production", children: [
      { name: "Camera Module", cap: "Sensor Production" },
      { name: "Mic Array", cap: "Sensor Production" },
      { name: "Touch Sensors", cap: "Sensor Production" },
      { name: "IMU 6-axis", cap: "Sensor Production" },
    ]},
    { name: "Actuation", cap: "Motor Manufacturing", children: [
      { name: "Servo Motors ×4", cap: "Motor Manufacturing" },
      { name: "Speaker", cap: "PCB Assembly" },
      { name: "LED Array", cap: "Display Manufacturing" },
    ]},
    { name: "Power", cap: "Battery Production", children: [
      { name: "Li-Po Cell 5000mAh", cap: "Battery Production" },
      { name: "BMS Board", cap: "PCB Assembly" },
      { name: "USB-C Charger", cap: "PCB Assembly" },
    ]},
    { name: "Enclosure", cap: "Plastic Molding", children: [
      { name: "Shell (Top)", cap: "Plastic Molding" },
      { name: "Shell (Bottom)", cap: "Plastic Molding" },
      { name: "Rubber Feet ×4", cap: "Plastic Molding" },
    ]},
    { name: "Integration", cap: "Final Assembly", children: [
      { name: "Firmware Flash", cap: "Firmware Flashing" },
      { name: "Final Assembly", cap: "Final Assembly" },
      { name: "Box & Manual", cap: "Packaging & QC" },
    ]},
  ]
};

const DISRUPTIONS = [
  { name: "Port Strike", icon: "⛔", desc: "Shuts down a route for 48h", type: "route", duration: 48, cost: 1 },
  { name: "Typhoon", icon: "🌀", desc: "Slows routes from a region by 3×", type: "region_slow", duration: 36, cost: 1 },
  { name: "Factory Fire", icon: "🔥", desc: "Disables a site's capability", type: "site", duration: 72, cost: 2 },
  { name: "Tariff Spike", icon: "💰", desc: "Doubles cost on routes through a region", type: "region_cost", duration: 96, cost: 1 },
  { name: "Customs Hold", icon: "🛃", desc: "Adds 24h delay to a specific route", type: "route_delay", duration: 24, cost: 1 },
  { name: "Chip Shortage", icon: "🔌", desc: "Chip fab sites need 2× lead time", type: "cap_slow", capTarget: "Chip Fabrication", duration: 60, cost: 2 },
];

// ====== WORLD GENERATION ======
function generateWorld() {
  const numSites = 7 + Math.floor(Math.random() * 4);
  const chosen = [...REGIONS].sort(() => Math.random() - 0.5).slice(0, numSites);
  
  // Ensure we have required capabilities
  const required = ["Chip Fabrication", "PCB Assembly", "Battery Production", "Motor Manufacturing",
    "Sensor Production", "Plastic Molding", "Final Assembly", "Packaging & QC", "EU Distribution"];
  
  const sites = chosen.map((r, i) => {
    const caps = [];
    if (i < required.length) caps.push(required[i]);
    // Add 0-2 random extra capabilities
    const extras = CAPABILITIES.filter(c => !caps.includes(c) && !required.includes(c));
    const numExtra = Math.floor(Math.random() * 2);
    for (let j = 0; j < numExtra && extras.length; j++) {
      const idx = Math.floor(Math.random() * extras.length);
      caps.push(extras.splice(idx, 1)[0]);
    }
    // Some sites get extra required caps too
    if (Math.random() > 0.6) {
      const avail = required.filter(c => !caps.includes(c));
      if (avail.length) caps.push(avail[Math.floor(Math.random() * avail.length)]);
    }
    return { id: i, ...r, capabilities: caps, disabled: null };
  });
  
  // Ensure all required capabilities exist somewhere
  required.forEach(cap => {
    if (!sites.some(s => s.capabilities.includes(cap))) {
      const site = sites[Math.floor(Math.random() * sites.length)];
      site.capabilities.push(cap);
    }
  });

  // Generate routes — connect nearby sites + some long-range
  const routes = [];
  let rid = 0;
  for (let i = 0; i < sites.length; i++) {
    for (let j = i + 1; j < sites.length; j++) {
      const dx = sites[i].x - sites[j].x;
      const dy = sites[i].y - sites[j].y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      // Connect if close, or randomly for longer routes
      if (dist < 0.25 || (dist < 0.5 && Math.random() > 0.5) || Math.random() > 0.85) {
        const mode = TRANSPORT_MODES[dist < 0.15 ? 3 : dist < 0.3 ? (Math.random() > 0.5 ? 2 : 0) : (Math.random() > 0.3 ? 0 : 1)];
        const baseTime = Math.round(dist * 200 / mode.speed);
        routes.push({
          id: rid++, from: i, to: j,
          mode: mode.mode, icon: mode.icon, color: mode.color,
          baseTime, cost: Math.round(baseTime * mode.costMult * (0.8 + Math.random() * 0.4)),
          co2: Math.round(baseTime * mode.co2Mult * (0.8 + Math.random() * 0.4)),
          reliability: mode.reliab + (Math.random() * 0.1 - 0.05),
          disabled: false, slowdown: 1, costMult: 1, extraDelay: 0,
        });
      }
    }
  }

  return { sites, routes };
}

// ====== AI PLAN GENERATION (local graph search) ======
function generatePlan(world, bom) {
  const { sites, routes } = world;
  
  // Map each BOM leaf to a capable site
  function findSiteForCap(cap, exclude = []) {
    const candidates = sites.filter(s => s.capabilities.includes(cap) && !s.disabled && !exclude.includes(s.id));
    return candidates.length ? candidates[Math.floor(Math.random() * candidates.length)] : null;
  }
  
  // Find assembly site and distribution site
  const assemblySite = findSiteForCap("Final Assembly");
  const distSite = findSiteForCap("EU Distribution");
  if (!assemblySite || !distSite) return null;

  // Plan shipments for each sub-assembly
  const shipments = [];
  let totalTime = 0, totalCost = 0, totalCO2 = 0;
  
  bom.children.forEach(sub => {
    const sourceSite = findSiteForCap(sub.cap);
    if (!sourceSite) return;
    
    // Find route from source to assembly
    const route = findBestRoute(world, sourceSite.id, assemblySite.id);
    if (route) {
      shipments.push({
        id: `ship-${shipments.length}`,
        component: sub.name,
        from: sourceSite.id,
        to: assemblySite.id,
        route: route,
        progress: 0,
        totalTime: route.totalTime,
        status: "in_transit",
        arrived: false,
      });
      totalTime = Math.max(totalTime, route.totalTime);
      totalCost += route.totalCost;
      totalCO2 += route.totalCO2;
    }
  });

  // Final leg: assembly to distribution
  const finalRoute = findBestRoute(world, assemblySite.id, distSite.id);
  if (finalRoute) {
    shipments.push({
      id: "ship-final",
      component: "Pet Robot (assembled)",
      from: assemblySite.id,
      to: distSite.id,
      route: finalRoute,
      progress: 0,
      totalTime: finalRoute.totalTime,
      status: "waiting",
      arrived: false,
      isFinal: true,
    });
    totalTime += finalRoute.totalTime;
    totalCost += finalRoute.totalCost;
    totalCO2 += finalRoute.totalCO2;
  }

  return { shipments, assemblySite, distSite, totalTime, totalCost, totalCO2 };
}

function findBestRoute(world, fromId, toId) {
  const { sites, routes } = world;
  // BFS/Dijkstra shortest path
  const dist = {};
  const prev = {};
  const visited = new Set();
  sites.forEach(s => { dist[s.id] = Infinity; });
  dist[fromId] = 0;

  for (let iter = 0; iter < sites.length; iter++) {
    let u = -1, minD = Infinity;
    sites.forEach(s => { if (!visited.has(s.id) && dist[s.id] < minD) { minD = dist[s.id]; u = s.id; } });
    if (u === -1 || u === toId) break;
    visited.add(u);
    
    routes.forEach(r => {
      if (r.disabled) return;
      let next = -1;
      if (r.from === u) next = r.to;
      else if (r.to === u) next = r.from;
      if (next === -1) return;
      const time = (r.baseTime + r.extraDelay) * r.slowdown;
      if (dist[u] + time < dist[next]) {
        dist[next] = dist[u] + time;
        prev[next] = { routeId: r.id, from: u };
      }
    });
  }

  if (dist[toId] === Infinity) return null;

  // Reconstruct path
  const path = [];
  let cur = toId;
  let totalCost = 0, totalCO2 = 0;
  while (prev[cur]) {
    const r = routes.find(rt => rt.id === prev[cur].routeId);
    path.unshift(r);
    totalCost += r.cost * r.costMult;
    totalCO2 += r.co2;
    cur = prev[cur].from;
  }

  return { path, totalTime: Math.round(dist[toId]), totalCost: Math.round(totalCost), totalCO2: Math.round(totalCO2) };
}

// ====== GAME STATE BUILDER ======
function buildGameContext(state) {
  const { world, plan, tick, events, disruptions } = state;
  let c = `SUPPLY CHAIN STATUS (Tick ${tick}h):\n\n`;
  c += `SITES:\n`;
  world.sites.forEach(s => {
    c += `- ${s.name}: [${s.capabilities.join(", ")}]${s.disabled ? " ⚠️ DISABLED: " + s.disabled : ""}\n`;
  });
  c += `\nACTIVE ROUTES:\n`;
  world.routes.forEach(r => {
    const from = world.sites[r.from]?.name, to = world.sites[r.to]?.name;
    let status = "";
    if (r.disabled) status = " [BLOCKED]";
    else if (r.slowdown > 1) status = ` [SLOWED ${r.slowdown}×]`;
    else if (r.costMult > 1) status = ` [COST ${r.costMult}×]`;
    if (r.extraDelay > 0) status += ` [+${r.extraDelay}h delay]`;
    c += `- ${from} → ${to} (${r.mode} ${r.icon}, ${r.baseTime}h, $${r.cost}, ${r.co2}kg CO₂)${status}\n`;
  });
  c += `\nSHIPMENTS:\n`;
  if (plan) plan.shipments.forEach(s => {
    const from = world.sites[s.from]?.name, to = world.sites[s.to]?.name;
    c += `- ${s.component}: ${from}→${to}, ${s.status}, progress ${Math.round(s.progress)}/${s.totalTime}h\n`;
  });
  c += `\nACTIVE DISRUPTIONS:\n`;
  disruptions.filter(d => d.remaining > 0).forEach(d => {
    c += `- ${d.name}: ${d.desc} (${d.remaining}h remaining)\n`;
  });
  c += `\nCONSTRAINTS: Deadline 200h, Budget $${plan?.totalCost ? Math.round(plan.totalCost * 1.5) : 5000}, CO₂ limit ${plan?.totalCO2 ? Math.round(plan.totalCO2 * 1.5) : 3000}kg\n`;
  return c;
}

// ====== MAIN COMPONENT ======
export default function PetRobotSim() {
  const [phase, setPhase] = useState("title"); // title | running | won | lost
  const [world, setWorld] = useState(null);
  const [plan, setPlan] = useState(null);
  const [tick, setTick] = useState(0);
  const [chaosBudget, setChaosBudget] = useState(6);
  const [disruptions, setDisruptions] = useState([]);
  const [events, setEvents] = useState([]);
  const [aiMsg, setAiMsg] = useState("");
  const [aiThinking, setAiThinking] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const [selSite, setSelSite] = useState(null);
  const [selRoute, setSelRoute] = useState(null);
  const [showBom, setShowBom] = useState(false);
  const [showDisruptions, setShowDisruptions] = useState(false);
  const tickRef = useRef(null);
  const constraints = useRef({ deadline: 200, budget: 5000, co2: 3000 });

  const startGame = () => {
    const w = generateWorld();
    setWorld(w);
    const p = generatePlan(w, BOM);
    setPlan(p);
    if (p) {
      constraints.current = {
        deadline: Math.round(p.totalTime * 1.8),
        budget: Math.round(p.totalCost * 1.6),
        co2: Math.round(p.totalCO2 * 1.6),
      };
    }
    setTick(0);
    setChaosBudget(6);
    setDisruptions([]);
    setEvents([{ tick: 0, msg: "🚀 Supply chain initialized. AI planner has selected routes.", type: "info" }]);
    setAiMsg("All shipments are en route. I've selected optimal routes balancing time, cost, and CO₂. Current ETA looks good. Let's see what you've got, Chaos Director. 😏");
    setPhase("running");
    setPaused(false);
  };

  // Game tick
  useEffect(() => {
    if (phase !== "running" || paused) return;
    tickRef.current = setInterval(() => {
      setTick(prev => prev + 1);
    }, 1000 / speed);
    return () => clearInterval(tickRef.current);
  }, [phase, paused, speed]);

  // Process tick
  useEffect(() => {
    if (!plan || !world || phase !== "running") return;

    // Update disruption timers
    setDisruptions(prev => prev.map(d => ({ ...d, remaining: Math.max(0, d.remaining - 1) })));

    // Clear expired disruptions from world
    setWorld(prev => {
      const w = { ...prev, sites: prev.sites.map(s => ({ ...s })), routes: prev.routes.map(r => ({ ...r })) };
      disruptions.forEach(d => {
        if (d.remaining <= 1) {
          if (d.type === "route" && d.targetRoute !== undefined) {
            w.routes[d.targetRoute].disabled = false;
          }
          if (d.type === "route_delay" && d.targetRoute !== undefined) {
            w.routes[d.targetRoute].extraDelay = 0;
          }
          if (d.type === "region_slow" && d.targetRegion !== undefined) {
            w.routes.forEach(r => { if (w.sites[r.from]?.name === d.targetRegion || w.sites[r.to]?.name === d.targetRegion) r.slowdown = 1; });
          }
          if (d.type === "region_cost" && d.targetRegion !== undefined) {
            w.routes.forEach(r => { if (w.sites[r.from]?.name === d.targetRegion || w.sites[r.to]?.name === d.targetRegion) r.costMult = 1; });
          }
          if (d.type === "site" && d.targetSite !== undefined) {
            w.sites[d.targetSite].disabled = null;
          }
        }
      });
      return w;
    });

    // Update shipment progress
    setPlan(prev => {
      if (!prev) return prev;
      const p = { ...prev, shipments: prev.shipments.map(s => ({ ...s })) };
      let allComponentsArrived = true;

      p.shipments.forEach(s => {
        if (s.isFinal && !p.shipments.filter(x => !x.isFinal).every(x => x.arrived)) {
          s.status = "waiting";
          allComponentsArrived = false;
          return;
        }
        if (s.arrived) return;
        if (s.status === "waiting" && s.isFinal && p.shipments.filter(x => !x.isFinal).every(x => x.arrived)) {
          s.status = "in_transit";
        }
        if (s.status === "in_transit") {
          // Check if route is blocked
          const currentRouteBlocked = s.route?.path.some(r => world.routes[r.id]?.disabled);
          if (currentRouteBlocked) {
            s.status = "blocked";
          } else {
            const speedMod = s.route?.path.reduce((acc, r) => Math.max(acc, world.routes[r.id]?.slowdown || 1), 1) || 1;
            s.progress += 1 / speedMod;
            if (s.progress >= s.totalTime) {
              s.progress = s.totalTime;
              s.arrived = true;
              s.status = "delivered";
            }
          }
        }
        if (s.status === "blocked") {
          const stillBlocked = s.route?.path.some(r => world.routes[r.id]?.disabled);
          if (!stillBlocked) s.status = "in_transit";
        }
      });

      // Check win/lose
      const finalShip = p.shipments.find(s => s.isFinal);
      if (finalShip?.arrived) {
        setTimeout(() => setPhase("won"), 500);
      }

      return p;
    });

    // Check deadline
    if (tick >= constraints.current.deadline) {
      setPhase("lost");
      setEvents(prev => [...prev, { tick, msg: "⏰ DEADLINE BREACHED! Shipment failed.", type: "fail" }]);
    }
  }, [tick]);

  // Apply disruption
  const applyDisruption = async (disType, target) => {
    if (chaosBudget < disType.cost) return;
    setChaosBudget(prev => prev - disType.cost);

    const newD = { ...disType, remaining: disType.duration, tick, targetRoute: target.routeId, targetSite: target.siteId, targetRegion: target.region };
    setDisruptions(prev => [...prev, newD]);

    let evtMsg = "";
    setWorld(prev => {
      const w = { ...prev, sites: prev.sites.map(s => ({ ...s })), routes: prev.routes.map(r => ({ ...r })) };
      if (disType.type === "route" && target.routeId !== undefined) {
        w.routes[target.routeId].disabled = true;
        evtMsg = `${disType.icon} ${disType.name}: ${w.sites[w.routes[target.routeId].from].name} → ${w.sites[w.routes[target.routeId].to].name} route BLOCKED for ${disType.duration}h`;
      }
      if (disType.type === "route_delay" && target.routeId !== undefined) {
        w.routes[target.routeId].extraDelay = 24;
        evtMsg = `${disType.icon} ${disType.name}: +24h delay on ${w.sites[w.routes[target.routeId].from].name} → ${w.sites[w.routes[target.routeId].to].name}`;
      }
      if (disType.type === "region_slow" && target.region) {
        w.routes.forEach(r => { if (w.sites[r.from]?.name === target.region || w.sites[r.to]?.name === target.region) r.slowdown = 3; });
        evtMsg = `${disType.icon} ${disType.name}: All routes through ${target.region} slowed 3× for ${disType.duration}h`;
      }
      if (disType.type === "region_cost" && target.region) {
        w.routes.forEach(r => { if (w.sites[r.from]?.name === target.region || w.sites[r.to]?.name === target.region) r.costMult = 2; });
        evtMsg = `${disType.icon} ${disType.name}: Route costs through ${target.region} doubled for ${disType.duration}h`;
      }
      if (disType.type === "site" && target.siteId !== undefined) {
        w.sites[target.siteId].disabled = disType.name;
        evtMsg = `${disType.icon} ${disType.name}: ${w.sites[target.siteId].name} DISABLED for ${disType.duration}h`;
      }
      return w;
    });

    setEvents(prev => [...prev, { tick, msg: evtMsg, type: "chaos" }]);
    setShowDisruptions(false);

    // Ask AI to replan/explain
    setAiThinking(true);
    try {
      const state = { world, plan, tick, events, disruptions: [...disruptions, newD] };
      const ctx = buildGameContext(state);
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514", max_tokens: 300,
          system: `You are an AI supply chain planner for a Pet Robot manufacturer. The player just caused a disruption. Respond in 2-3 sentences: acknowledge the disruption, explain its impact on shipments (reference specific routes/sites), and state your replanning action. Be concise, use metrics (ETA, cost, CO₂). Sound competent but slightly annoyed at the chaos. Use one emoji.`,
          messages: [{ role: "user", content: `DISRUPTION: ${evtMsg}\n\n${ctx}` }],
        }),
      });
      const d = await r.json();
      const t = d.content?.map(i => i.text || "").join("\n") || "Recalculating...";
      setAiMsg(t);
      setEvents(prev => [...prev, { tick, msg: `🤖 AI: ${t}`, type: "ai" }]);
    } catch {
      setAiMsg("Recalculating routes... stand by.");
    }
    setAiThinking(false);
  };

  const accent = "#10b981";
  const mapW = 900, mapH = 500;

  // ====== TITLE SCREEN ======
  if (phase === "title") return (
    <div style={{ height: "100vh", background: "#080c14", color: "#e2e8f0", fontFamily: "'Segoe UI',system-ui,sans-serif", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
      <style>{`@keyframes fu{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}`}</style>
      <div style={{ textAlign: "center", animation: "fu .5s ease", maxWidth: 520 }}>
        <div style={{ fontSize: 64, animation: "float 3s ease infinite" }}>🤖</div>
        <h1 style={{ fontSize: 32, fontWeight: 800, margin: "8px 0", letterSpacing: -1 }}>Pet Robot</h1>
        <h2 style={{ fontSize: 16, fontWeight: 400, color: "#64748b", margin: "0 0 8px" }}>Supply Chain Simulator</h2>
        <p style={{ color: "#475569", fontSize: 13, lineHeight: 1.7, margin: "0 0 24px", padding: "0 20px" }}>
          An AI planner builds a supply chain to manufacture a Pet Robot. Your job? <strong style={{ color: "#ef4444" }}>Cause chaos.</strong> Block routes, trigger storms, spike tariffs. The AI replans in real-time using graph traversal. Can you break the chain?
        </p>
        <div style={{ display: "flex", gap: 8, justifyContent: "center", marginBottom: 20, flexWrap: "wrap" }}>
          {["🚢 Sea Routes", "✈️ Air Freight", "🏭 Factories", "📦 BOM Tree", "🧠 AI Planner", "💥 Chaos Events"].map(t => (
            <span key={t} style={{ padding: "4px 10px", borderRadius: 6, background: "#111827", border: "1px solid #1e293b", fontSize: 11, color: "#94a3b8" }}>{t}</span>
          ))}
        </div>
        <button onClick={startGame} style={{
          padding: "14px 40px", borderRadius: 12, border: "none", fontSize: 16, fontWeight: 700,
          background: `linear-gradient(135deg, ${accent}, #059669)`, color: "#fff", cursor: "pointer",
          fontFamily: "inherit", letterSpacing: -.3,
        }}>Launch Simulation →</button>
      </div>
    </div>
  );

  // ====== WIN/LOSE ======
  if (phase === "won" || phase === "lost") return (
    <div style={{ height: "100vh", background: "#080c14", color: "#e2e8f0", fontFamily: "'Segoe UI',system-ui,sans-serif", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
      <style>{`@keyframes fu{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}`}</style>
      <div style={{ textAlign: "center", animation: "fu .5s ease" }}>
        <div style={{ fontSize: 64 }}>{phase === "won" ? "📦" : "💥"}</div>
        <h1 style={{ fontSize: 28, fontWeight: 800, color: phase === "won" ? accent : "#ef4444" }}>
          {phase === "won" ? "Pet Robot Delivered!" : "Supply Chain Broken!"}
        </h1>
        <p style={{ color: "#64748b", fontSize: 14, margin: "8px 0 20px" }}>
          {phase === "won" ? `The AI navigated your chaos in ${tick}h. Well played, but the robot made it!` : `You broke the chain! The deadline was breached at tick ${tick}h.`}
        </p>
        <div style={{ display: "flex", gap: 12, justifyContent: "center", marginBottom: 24 }}>
          <div style={{ background: "#111827", borderRadius: 10, padding: "12px 20px", textAlign: "center" }}>
            <div style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase" }}>Time</div>
            <div style={{ fontSize: 20, fontWeight: 700 }}>{tick}h</div>
          </div>
          <div style={{ background: "#111827", borderRadius: 10, padding: "12px 20px", textAlign: "center" }}>
            <div style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase" }}>Disruptions</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: "#ef4444" }}>{disruptions.length}</div>
          </div>
          <div style={{ background: "#111827", borderRadius: 10, padding: "12px 20px", textAlign: "center" }}>
            <div style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase" }}>Chaos Left</div>
            <div style={{ fontSize: 20, fontWeight: 700 }}>{chaosBudget}</div>
          </div>
        </div>
        <button onClick={() => { setPhase("title"); setWorld(null); setPlan(null); }} style={{
          padding: "12px 32px", borderRadius: 10, border: "none", fontSize: 14, fontWeight: 700,
          background: `linear-gradient(135deg, ${accent}, #059669)`, color: "#fff", cursor: "pointer", fontFamily: "inherit",
        }}>Play Again</button>
      </div>
    </div>
  );

  // ====== MAIN GAME SCREEN ======
  if (!world || !plan) return null;

  const activeDisruptions = disruptions.filter(d => d.remaining > 0);

  return (
    <div style={{ height: "100vh", background: "#080c14", color: "#e2e8f0", fontFamily: "'Segoe UI',system-ui,sans-serif", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <style>{`@keyframes fu{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}@keyframes pulse{0%,100%{opacity:.5}50%{opacity:1}}@keyframes shipMove{0%{offset-distance:0%}100%{offset-distance:100%}}::-webkit-scrollbar{width:4px}::-webkit-scrollbar-thumb{background:#1e293b;border-radius:4px}`}</style>

      {/* TOP BAR */}
      <div style={{ height: 44, padding: "0 14px", display: "flex", alignItems: "center", gap: 12, background: "#0f1420", borderBottom: "1px solid #1e293b", flexShrink: 0 }}>
        <span style={{ fontSize: 20 }}>🤖</span>
        <span style={{ fontWeight: 700, fontSize: 14 }}>Pet Robot Sim</span>
        <div style={{ width: 1, height: 20, background: "#1e293b" }} />
        <span style={{ fontSize: 11, color: "#64748b" }}>⏱ {tick}h / {constraints.current.deadline}h</span>
        <div style={{ width: 80, height: 4, background: "#1e293b", borderRadius: 2 }}>
          <div style={{ width: `${Math.min(100, tick / constraints.current.deadline * 100)}%`, height: "100%", background: tick > constraints.current.deadline * 0.8 ? "#ef4444" : accent, borderRadius: 2, transition: "width .5s" }} />
        </div>
        <div style={{ marginLeft: "auto", display: "flex", gap: 8, alignItems: "center" }}>
          <span style={{ fontSize: 11, color: "#64748b" }}>💥 Chaos: <strong style={{ color: chaosBudget > 2 ? "#ef4444" : "#475569" }}>{chaosBudget}</strong></span>
          <div style={{ width: 1, height: 20, background: "#1e293b" }} />
          <button onClick={() => setPaused(!paused)} style={{ padding: "3px 10px", borderRadius: 5, border: "1px solid #1e293b", background: "#111827", color: "#94a3b8", fontSize: 11, cursor: "pointer", fontFamily: "inherit" }}>
            {paused ? "▶ Play" : "⏸ Pause"}
          </button>
          <select value={speed} onChange={e => setSpeed(Number(e.target.value))} style={{ padding: "3px 6px", borderRadius: 5, border: "1px solid #1e293b", background: "#111827", color: "#94a3b8", fontSize: 11, fontFamily: "inherit" }}>
            <option value={0.5}>0.5×</option><option value={1}>1×</option><option value={2}>2×</option><option value={4}>4×</option>
          </select>
          <button onClick={() => setShowBom(!showBom)} style={{ padding: "3px 10px", borderRadius: 5, border: showBom ? `1px solid ${accent}` : "1px solid #1e293b", background: showBom ? `${accent}15` : "#111827", color: showBom ? accent : "#94a3b8", fontSize: 11, cursor: "pointer", fontFamily: "inherit" }}>📦 BOM</button>
          <button onClick={() => setShowDisruptions(!showDisruptions)} style={{ padding: "3px 10px", borderRadius: 5, border: showDisruptions ? "1px solid #ef4444" : "1px solid #1e293b", background: showDisruptions ? "#ef444415" : "#111827", color: showDisruptions ? "#ef4444" : "#94a3b8", fontSize: 11, cursor: "pointer", fontFamily: "inherit" }}>💥 Chaos</button>
        </div>
      </div>

      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
        {/* MAP */}
        <div style={{ flex: "1 1 65%", position: "relative", overflow: "hidden" }}>
          <svg viewBox={`0 0 ${mapW} ${mapH}`} style={{ width: "100%", height: "100%", background: "#0a0e17" }}>
            {/* Grid */}
            <pattern id="mgrid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0L0 0 0 40" fill="none" stroke="#111827" strokeWidth="0.3" /></pattern>
            <rect width={mapW} height={mapH} fill="url(#mgrid)" />

            {/* Routes */}
            {world.routes.map(r => {
              const a = world.sites[r.from], b = world.sites[r.to];
              const x1 = a.x * mapW, y1 = a.y * mapH, x2 = b.x * mapW, y2 = b.y * mapH;
              const isActive = plan.shipments.some(s => s.route?.path.some(p => p.id === r.id) && s.status === "in_transit");
              return (
                <g key={r.id} onClick={() => setSelRoute(selRoute === r.id ? null : r.id)} style={{ cursor: "pointer" }}>
                  <line x1={x1} y1={y1} x2={x2} y2={y2}
                    stroke={r.disabled ? "#ef4444" : isActive ? accent : r.color}
                    strokeWidth={isActive ? 2.5 : selRoute === r.id ? 2 : 1}
                    opacity={r.disabled ? 0.4 : isActive ? 0.8 : 0.25}
                    strokeDasharray={r.disabled ? "4 4" : r.mode === "air" ? "6 4" : "none"} />
                  {/* Route label on hover/select */}
                  {selRoute === r.id && (
                    <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 8} textAnchor="middle" fontSize="8" fill="#94a3b8">
                      {r.icon} {r.baseTime}h ${r.cost} {r.disabled ? "BLOCKED" : ""}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Shipment progress indicators */}
            {plan.shipments.filter(s => s.status === "in_transit" && s.route?.path.length).map(s => {
              const pct = s.progress / s.totalTime;
              const firstRoute = s.route.path[0];
              const lastRoute = s.route.path[s.route.path.length - 1];
              const startSite = world.sites[s.from];
              const endSite = world.sites[s.to];
              const cx = startSite.x * mapW + (endSite.x * mapW - startSite.x * mapW) * pct;
              const cy = startSite.y * mapH + (endSite.y * mapH - startSite.y * mapH) * pct;
              return (
                <g key={s.id}>
                  <circle cx={cx} cy={cy} r={6} fill={accent} opacity={0.9}>
                    <animate attributeName="r" values="5;7;5" dur="1.5s" repeatCount="indefinite" />
                  </circle>
                  <text x={cx} y={cy - 10} textAnchor="middle" fontSize="7" fill={accent} fontWeight="600">
                    {s.component.length > 12 ? s.component.slice(0, 10) + "…" : s.component}
                  </text>
                </g>
              );
            })}

            {/* Blocked shipment indicators */}
            {plan.shipments.filter(s => s.status === "blocked").map(s => {
              const site = world.sites[s.from];
              const cx = site.x * mapW, cy = site.y * mapH;
              return (
                <text key={s.id + "-blocked"} x={cx + 20} y={cy - 15} fontSize="8" fill="#ef4444" fontWeight="600" style={{ animation: "pulse 1s infinite" }}>
                  ⚠️ {s.component} BLOCKED
                </text>
              );
            })}

            {/* Sites */}
            {world.sites.map(s => {
              const cx = s.x * mapW, cy = s.y * mapH;
              const isSel = selSite === s.id;
              const isDisabled = !!s.disabled;
              return (
                <g key={s.id} onClick={() => setSelSite(selSite === s.id ? null : s.id)} style={{ cursor: "pointer" }}>
                  {isSel && <circle cx={cx} cy={cy} r={22} fill={s.color} opacity={0.1} />}
                  <circle cx={cx} cy={cy} r={isDisabled ? 10 : 12} fill={isDisabled ? "#1e293b" : `${s.color}20`}
                    stroke={isDisabled ? "#ef4444" : s.color} strokeWidth={isSel ? 2.5 : 1.5}
                    strokeDasharray={isDisabled ? "3 2" : "none"} />
                  <circle cx={cx} cy={cy} r={3} fill={isDisabled ? "#ef4444" : s.color} />
                  <text x={cx} y={cy + 22} textAnchor="middle" fontSize="8" fill={isDisabled ? "#ef4444" : "#94a3b8"} fontWeight="500">
                    {s.name}
                  </text>
                  {isDisabled && <text x={cx + 14} y={cy - 8} fontSize="10">🔥</text>}
                </g>
              );
            })}
          </svg>

          {/* Site detail overlay */}
          {selSite !== null && world.sites[selSite] && (
            <div style={{ position: "absolute", bottom: 10, left: 10, background: "rgba(15,20,32,0.95)", backdropFilter: "blur(10px)", border: "1px solid #1e293b", borderRadius: 10, padding: "10px 14px", maxWidth: 280, animation: "fu .2s ease" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: world.sites[selSite].color }} />
                <strong style={{ fontSize: 13 }}>{world.sites[selSite].name}</strong>
                {world.sites[selSite].disabled && <span style={{ fontSize: 9, color: "#ef4444", background: "#ef444420", padding: "1px 5px", borderRadius: 3 }}>DISABLED</span>}
                <button onClick={() => setSelSite(null)} style={{ marginLeft: "auto", background: "none", border: "none", color: "#475569", cursor: "pointer" }}>✕</button>
              </div>
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                {world.sites[selSite].capabilities.map(c => (
                  <span key={c} style={{ fontSize: 9, padding: "2px 6px", borderRadius: 4, background: "#111827", border: "1px solid #1e293b", color: "#94a3b8" }}>{c}</span>
                ))}
              </div>
            </div>
          )}

          {/* BOM overlay */}
          {showBom && (
            <div style={{ position: "absolute", top: 10, left: 10, background: "rgba(15,20,32,0.95)", backdropFilter: "blur(10px)", border: "1px solid #1e293b", borderRadius: 10, padding: "12px 14px", maxWidth: 260, maxHeight: "60%", overflowY: "auto", animation: "fu .2s ease" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <strong style={{ fontSize: 12 }}>📦 Bill of Materials</strong>
                <button onClick={() => setShowBom(false)} style={{ background: "none", border: "none", color: "#475569", cursor: "pointer" }}>✕</button>
              </div>
              {BOM.children.map(sub => {
                const ship = plan.shipments.find(s => s.component === sub.name);
                return (
                  <div key={sub.name} style={{ marginBottom: 8 }}>
                    <div style={{ fontSize: 11, fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
                      {ship?.arrived ? "✅" : ship?.status === "blocked" ? "⛔" : ship?.status === "in_transit" ? "🔄" : "⏳"}
                      {sub.name}
                      <span style={{ fontSize: 9, color: "#475569", fontWeight: 400 }}>{sub.cap}</span>
                    </div>
                    {sub.children?.map(c => (
                      <div key={c.name} style={{ fontSize: 9, color: "#64748b", paddingLeft: 16, lineHeight: 1.8 }}>└ {c.name}</div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}

          {/* Disruption picker */}
          {showDisruptions && (
            <div style={{ position: "absolute", top: 10, right: 10, background: "rgba(15,20,32,0.95)", backdropFilter: "blur(10px)", border: "1px solid #ef444440", borderRadius: 10, padding: "12px 14px", maxWidth: 300, animation: "fu .2s ease" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <strong style={{ fontSize: 12, color: "#ef4444" }}>💥 Cause Chaos ({chaosBudget} pts left)</strong>
                <button onClick={() => setShowDisruptions(false)} style={{ background: "none", border: "none", color: "#475569", cursor: "pointer" }}>✕</button>
              </div>
              {DISRUPTIONS.map(d => (
                <div key={d.name} style={{ marginBottom: 6 }}>
                  <div style={{ fontSize: 11, fontWeight: 600, marginBottom: 3 }}>{d.icon} {d.name} <span style={{ fontSize: 9, color: "#ef4444" }}>({d.cost} pts)</span></div>
                  <div style={{ fontSize: 10, color: "#64748b", marginBottom: 4 }}>{d.desc}</div>
                  {d.type === "route" || d.type === "route_delay" ? (
                    <div style={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
                      {world.routes.filter(r => !r.disabled).slice(0, 6).map(r => (
                        <button key={r.id} onClick={() => applyDisruption(d, { routeId: r.id })}
                          disabled={chaosBudget < d.cost}
                          style={{ fontSize: 9, padding: "2px 6px", borderRadius: 4, background: "#111827", border: "1px solid #1e293b", color: chaosBudget >= d.cost ? "#94a3b8" : "#334155", cursor: chaosBudget >= d.cost ? "pointer" : "default", fontFamily: "inherit" }}>
                          {world.sites[r.from]?.name.slice(0, 4)}→{world.sites[r.to]?.name.slice(0, 4)}
                        </button>
                      ))}
                    </div>
                  ) : d.type === "site" ? (
                    <div style={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
                      {world.sites.filter(s => !s.disabled).map(s => (
                        <button key={s.id} onClick={() => applyDisruption(d, { siteId: s.id })}
                          disabled={chaosBudget < d.cost}
                          style={{ fontSize: 9, padding: "2px 6px", borderRadius: 4, background: "#111827", border: "1px solid #1e293b", color: chaosBudget >= d.cost ? "#94a3b8" : "#334155", cursor: chaosBudget >= d.cost ? "pointer" : "default", fontFamily: "inherit" }}>
                          {s.name}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div style={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
                      {[...new Set(world.sites.map(s => s.name))].slice(0, 6).map(name => (
                        <button key={name} onClick={() => applyDisruption(d, { region: name })}
                          disabled={chaosBudget < d.cost}
                          style={{ fontSize: 9, padding: "2px 6px", borderRadius: 4, background: "#111827", border: "1px solid #1e293b", color: chaosBudget >= d.cost ? "#94a3b8" : "#334155", cursor: chaosBudget >= d.cost ? "pointer" : "default", fontFamily: "inherit" }}>
                          {name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT PANEL */}
        <div style={{ flex: "1 1 35%", display: "flex", flexDirection: "column", borderLeft: "1px solid #1e293b", minWidth: 280, maxWidth: 380 }}>
          {/* AI Status */}
          <div style={{ padding: "12px 14px", background: "#0f1420", borderBottom: "1px solid #1e293b" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
              <div style={{ width: 24, height: 24, borderRadius: 6, background: `linear-gradient(135deg, ${accent}, #059669)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12 }}>🧠</div>
              <strong style={{ fontSize: 12 }}>AI Planner</strong>
              {aiThinking && <span style={{ fontSize: 9, color: accent, animation: "pulse 1s infinite" }}>thinking...</span>}
            </div>
            <p style={{ fontSize: 11.5, color: "#c8d5e3", lineHeight: 1.6, margin: 0 }}>{aiMsg}</p>
          </div>

          {/* Shipment Status */}
          <div style={{ flex: 1, overflowY: "auto", padding: "10px 14px" }}>
            <div style={{ fontSize: 10, color: "#64748b", fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>Shipments</div>
            {plan.shipments.map(s => {
              const pct = s.totalTime > 0 ? (s.progress / s.totalTime * 100) : 0;
              const statusColor = s.arrived ? accent : s.status === "blocked" ? "#ef4444" : s.status === "waiting" ? "#64748b" : "#38bdf8";
              return (
                <div key={s.id} style={{ background: "#111827", borderRadius: 8, padding: "8px 10px", marginBottom: 6, border: `1px solid ${s.status === "blocked" ? "#ef444440" : "#1e293b"}` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                    <span style={{ fontSize: 11, fontWeight: 600 }}>
                      {s.isFinal ? "🤖" : "📦"} {s.component.length > 20 ? s.component.slice(0, 18) + "…" : s.component}
                    </span>
                    <span style={{ fontSize: 9, color: statusColor, fontWeight: 600, textTransform: "uppercase" }}>{s.status.replace("_", " ")}</span>
                  </div>
                  <div style={{ fontSize: 9, color: "#64748b", marginBottom: 4 }}>
                    {world.sites[s.from]?.name} → {world.sites[s.to]?.name}
                  </div>
                  <div style={{ height: 4, background: "#1e293b", borderRadius: 2 }}>
                    <div style={{ width: `${pct}%`, height: "100%", background: statusColor, borderRadius: 2, transition: "width .5s" }} />
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9, color: "#475569", marginTop: 2 }}>
                    <span>{Math.round(s.progress)}h / {s.totalTime}h</span>
                    <span>{Math.round(pct)}%</span>
                  </div>
                </div>
              );
            })}

            {/* Active Disruptions */}
            {activeDisruptions.length > 0 && (
              <>
                <div style={{ fontSize: 10, color: "#ef4444", fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, margin: "12px 0 8px" }}>Active Disruptions</div>
                {activeDisruptions.map((d, i) => (
                  <div key={i} style={{ background: "#111827", borderRadius: 8, padding: "6px 10px", marginBottom: 4, border: "1px solid #ef444420", fontSize: 10 }}>
                    <span style={{ color: "#ef4444" }}>{d.icon} {d.name}</span>
                    <span style={{ color: "#475569", marginLeft: 8 }}>{d.remaining}h remaining</span>
                  </div>
                ))}
              </>
            )}

            {/* Event Log */}
            <div style={{ fontSize: 10, color: "#64748b", fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, margin: "12px 0 8px" }}>Event Log</div>
            <div style={{ display: "flex", flexDirection: "column-reverse" }}>
              {events.slice(-8).reverse().map((e, i) => (
                <div key={i} style={{
                  fontSize: 10, padding: "4px 8px", borderRadius: 4, marginBottom: 3,
                  background: e.type === "chaos" ? "#ef444410" : e.type === "ai" ? `${accent}10` : "#11182780",
                  color: e.type === "chaos" ? "#fca5a5" : e.type === "ai" ? "#86efac" : "#94a3b8",
                  lineHeight: 1.5, borderLeft: `2px solid ${e.type === "chaos" ? "#ef4444" : e.type === "ai" ? accent : "#334155"}`,
                }}>
                  <span style={{ color: "#475569", marginRight: 4 }}>[{e.tick}h]</span>{e.msg}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
