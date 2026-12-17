// office-packs.js — Native Enterprise Office, HVAC, Electrical Power & IT 3D/2D Furniture Packs
// 100% built-in, offline, EN + ID bilingual, procedural 3D meshes + 2D CAD floor plan symbols.

export const OFFICE_HVAC_POWER_PACK = {
  format: "fp3dpack",
  version: 1,
  id: "office.hvac_power",
  name: "HVAC, Air Conditioning & Power",
  publisher: "Server_Monits",
  builtin: true,
  items: [
    {
      id: "ac_indoor_1pk",
      name: { en: "Air Conditioner (Indoor) 1 PK", id: "AC Indoor Split 1 PK" },
      group: "heating",
      room: ["office", "living", "bedroom"],
      tags: ["ac", "1pk", "1 pk", "split", "indoor", "air conditioner", "pendingin", "hvac", "office"],
      size: [0.80, 0.22, 0.28],
      mount: "wall",
      wall_y: 2.35,
      electric: true,
      climate: true,
      colors: [
        { id: "arctic_white", name: { en: "Arctic White", id: "Putih Bersih" }, hex: "#f1f5f9" },
        { id: "silver", name: { en: "Brushed Silver", id: "Perak Metalik" }, hex: "#cbd5e1" },
        { id: "matte_dark", name: { en: "Matte Graphite", id: "Grafit Gelap" }, hex: "#334155" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 0.92, y: 0.10, h: 0.90, color: "#f1f5f9", paint: true, edges: true },
        { shape: "loft", x: 0, z: 0.04, w: 0.98, d: 0.88, tx: 0, tz: -0.02, tw: 0.98, td: 0.72, y: 0, h: 0.14, color: "#e2e8f0", paint: true },
        { shape: "box", x: 0, z: 0.46, w: 0.86, d: 0.06, y: 0.14, h: 0.16, color: "#1e293b" },
        { shape: "box", x: 0, z: 0.48, w: 0.82, d: 0.03, y: 0.18, h: 0.06, color: "#94a3b8" },
        { shape: "box", x: 0.30, z: 0.48, w: 0.14, d: 0.02, y: 0.52, h: 0.14, color: "#0f172a" },
        { shape: "box", x: 0.30, z: 0.495, w: 0.10, d: 0.01, y: 0.55, h: 0.08, color: "#00f0ff", glow: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "line", x1: -0.42, z1: 0.35, x2: 0.42, z2: 0.35 },
        { shape: "line", x1: -0.35, z1: 0.0, x2: 0.35, z2: 0.0 }
      ]
    },
    {
      id: "ac_indoor_2pk",
      name: { en: "Air Conditioner (Indoor) 2 PK", id: "AC Indoor Split 2 PK" },
      group: "heating",
      room: ["office", "living", "hall"],
      tags: ["ac", "2pk", "2 pk", "split", "indoor", "air conditioner", "pendingin", "hvac", "office"],
      size: [1.12, 0.26, 0.33],
      mount: "wall",
      wall_y: 2.35,
      electric: true,
      climate: true,
      colors: [
        { id: "arctic_white", name: { en: "Arctic White", id: "Putih Bersih" }, hex: "#f1f5f9" },
        { id: "silver", name: { en: "Brushed Silver", id: "Perak Metalik" }, hex: "#cbd5e1" },
        { id: "matte_dark", name: { en: "Matte Graphite", id: "Grafit Gelap" }, hex: "#334155" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 0.94, y: 0.10, h: 0.90, color: "#f1f5f9", paint: true, edges: true },
        { shape: "loft", x: 0, z: 0.04, w: 0.98, d: 0.90, tx: 0, tz: -0.02, tw: 0.98, td: 0.72, y: 0, h: 0.14, color: "#cbd5e1", paint: true },
        { shape: "box", x: 0, z: 0.47, w: 0.90, d: 0.06, y: 0.12, h: 0.22, color: "#0f172a" },
        { shape: "box", x: 0, z: 0.495, w: 0.86, d: 0.02, y: 0.16, h: 0.05, color: "#94a3b8" },
        { shape: "box", x: 0, z: 0.495, w: 0.86, d: 0.02, y: 0.25, h: 0.05, color: "#94a3b8" },
        { shape: "box", x: 0.34, z: 0.48, w: 0.16, d: 0.02, y: 0.56, h: 0.18, color: "#0f172a" },
        { shape: "box", x: 0.34, z: 0.495, w: 0.12, d: 0.01, y: 0.60, h: 0.09, color: "#38bdf8", glow: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "line", x1: -0.44, z1: 0.35, x2: 0.44, z2: 0.35 },
        { shape: "line", x1: -0.44, z1: 0.1, x2: 0.44, z2: 0.1 }
      ]
    },
    {
      id: "ac_standing",
      name: { en: "Standing Air Conditioner (3-5 PK)", id: "AC Standing Floor (3-5 PK)" },
      group: "heating",
      room: ["office", "hall", "living"],
      tags: ["ac", "standing", "floor standing", "3pk", "5pk", "air conditioner", "pendingin", "hvac", "office"],
      size: [0.56, 0.42, 1.85],
      mount: "floor",
      electric: true,
      climate: true,
      colors: [
        { id: "pearl_white", name: { en: "Pearl White", id: "Putih Mutiara" }, hex: "#f1f5f9" },
        { id: "silver_pro", name: { en: "Silver Pro", id: "Perak Pro" }, hex: "#cbd5e1" },
        { id: "obsidian", name: { en: "Obsidian Black", id: "Hitam Obsidian" }, hex: "#1e293b" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 0.06, color: "#334155" },
        { shape: "box", x: 0, z: 0, w: 0.94, d: 0.94, y: 0.06, h: 0.94, color: "#f1f5f9", paint: true, edges: true },
        { shape: "box", x: 0, z: 0.47, w: 0.78, d: 0.04, y: 0.10, h: 0.28, color: "#334155" },
        { shape: "box", x: 0, z: 0.47, w: 0.46, d: 0.04, y: 0.44, h: 0.12, color: "#0f172a" },
        { shape: "box", x: 0, z: 0.49, w: 0.32, d: 0.02, y: 0.47, h: 0.06, color: "#00f0ff", glow: true },
        { shape: "box", x: 0, z: 0.47, w: 0.78, d: 0.05, y: 0.62, h: 0.32, color: "#1e293b" },
        { shape: "box", x: -0.22, z: 0.495, w: 0.08, d: 0.02, y: 0.64, h: 0.28, color: "#94a3b8" },
        { shape: "box", x: 0, z: 0.495, w: 0.08, d: 0.02, y: 0.64, h: 0.28, color: "#94a3b8" },
        { shape: "box", x: 0.22, z: 0.495, w: 0.08, d: 0.02, y: 0.64, h: 0.28, color: "#94a3b8" }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "line", x1: -0.35, z1: 0.4, x2: 0.35, z2: 0.4 },
        { shape: "circle", x: 0, z: 0, r: 0.22 }
      ]
    },
    {
      id: "ac_cassette",
      name: { en: "Ceiling Cassette AC (4-Way)", id: "AC Cassette Plafon (4 Arah)" },
      group: "heating",
      room: ["office", "hall"],
      tags: ["ac", "cassette", "ceiling", "plafon", "4-way", "air conditioner", "office"],
      size: [0.85, 0.85, 0.14],
      mount: "ceiling",
      electric: true,
      climate: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0.2, h: 0.8, color: "#f1f5f9", edges: true },
        { shape: "box", x: 0, z: 0, w: 0.52, d: 0.52, y: 0.12, h: 0.15, color: "#cbd5e1" },
        { shape: "box", x: 0, z: -0.38, w: 0.66, d: 0.08, y: 0.12, h: 0.12, color: "#334155" },
        { shape: "box", x: 0, z: 0.38, w: 0.66, d: 0.08, y: 0.12, h: 0.12, color: "#334155" },
        { shape: "box", x: -0.38, z: 0, w: 0.08, d: 0.66, y: 0.12, h: 0.12, color: "#334155" },
        { shape: "box", x: 0.38, z: 0, w: 0.08, d: 0.66, y: 0.12, h: 0.12, color: "#334155" },
        { shape: "box", x: 0.36, z: 0.36, w: 0.08, d: 0.08, y: 0.10, h: 0.08, color: "#00f0ff", glow: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "rect", x: 0, z: 0, w: 0.55, d: 0.55 }
      ]
    },
    {
      id: "ac_outdoor_2pk",
      name: { en: "AC Outdoor Condenser (2 PK Twin-Fan)", id: "Unit Outdoor AC 2 PK (2 Kipas)" },
      group: "heating",
      room: ["utility", "garden"],
      tags: ["ac", "outdoor", "condenser", "2pk", "hvac", "kipas"],
      size: [0.95, 0.38, 1.18],
      mount: "floor",
      electric: true,
      climate: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0.04, h: 0.96, color: "#cbd5e1", edges: true },
        { shape: "box", x: -0.38, z: 0, w: 0.12, d: 0.96, y: 0, h: 0.05, color: "#334155" },
        { shape: "box", x: 0.38, z: 0, w: 0.12, d: 0.96, y: 0, h: 0.05, color: "#334155" },
        { shape: "cyl", axis: "z", x: -0.14, z: 0.48, w: 0.46, d: 0.08, y: 0.12, h: 0.38, color: "#1e293b", spin: "z" },
        { shape: "cyl", axis: "z", x: -0.14, z: 0.48, w: 0.46, d: 0.08, y: 0.54, h: 0.38, color: "#1e293b", spin: "z" },
        { shape: "box", x: 0.30, z: 0.48, w: 0.24, d: 0.06, y: 0.72, h: 0.16, color: "#0f172a" },
        { shape: "box", x: 0.30, z: 0.50, w: 0.14, d: 0.02, y: 0.77, h: 0.06, color: "#22c55e", glow: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "circle", x: -0.14, z: 0, r: 0.28 }
      ]
    },
    {
      id: "stabilizer_avr",
      name: { en: "Voltage Stabilizer (Industrial AVR / Servo)", id: "Stabilizer Tegangan (AVR / Servo)" },
      group: "energy",
      room: ["utility", "office"],
      tags: ["stabilizer", "avr", "servo", "stavolt", "voltage", "power", "listrik", "electrical"],
      size: [0.48, 0.52, 0.78],
      mount: "floor",
      electric: true,
      colors: [
        { id: "industrial_grey", name: { en: "Industrial Grey", id: "Abu Industri" }, hex: "#475569" },
        { id: "matte_black", name: { en: "Matte Black", id: "Hitam Matte" }, hex: "#1e293b" },
        { id: "cream", name: { en: "Off-White Steel", id: "Krem Baja" }, hex: "#d6d3d1" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0, w: 0.96, d: 0.96, y: 0.06, h: 0.94, color: "#475569", paint: true, edges: "glow" },
        { shape: "cyl", x: -0.38, z: -0.38, w: 0.14, d: 0.14, y: 0, h: 0.06, color: "#0f172a" },
        { shape: "cyl", x: 0.38, z: -0.38, w: 0.14, d: 0.14, y: 0, h: 0.06, color: "#0f172a" },
        { shape: "cyl", x: -0.38, z: 0.38, w: 0.14, d: 0.14, y: 0, h: 0.06, color: "#0f172a" },
        { shape: "cyl", x: 0.38, z: 0.38, w: 0.14, d: 0.14, y: 0, h: 0.06, color: "#0f172a" },
        { shape: "box", x: 0, z: 0.49, w: 0.78, d: 0.03, y: 0.66, h: 0.22, color: "#0f172a" },
        { shape: "box", x: -0.18, z: 0.505, w: 0.24, d: 0.02, y: 0.72, h: 0.11, color: "#22c55e", glow: true },
        { shape: "box", x: 0.18, z: 0.505, w: 0.24, d: 0.02, y: 0.72, h: 0.11, color: "#f59e0b", glow: true },
        { shape: "box", x: 0, z: 0.49, w: 0.72, d: 0.02, y: 0.22, h: 0.28, color: "#1e293b" }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "line", x1: -0.35, z1: -0.2, x2: 0.35, z2: 0.2 },
        { shape: "line", x1: -0.35, z1: 0.2, x2: 0.35, z2: -0.2 }
      ]
    },
    {
      id: "stabilizer_desktop",
      name: { en: "Desktop Voltage Stabilizer (Stavolt)", id: "Stabilizer Meja (Stavolt)" },
      group: "energy",
      room: ["office", "utility"],
      tags: ["stabilizer", "stavolt", "avr", "desktop", "voltage", "pc", "office"],
      size: [0.24, 0.28, 0.20],
      mount: "surface",
      electric: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 1, color: "#334155", edges: true },
        { shape: "box", x: -0.14, z: 0.50, w: 0.42, d: 0.03, y: 0.35, h: 0.42, color: "#0f172a" },
        { shape: "box", x: -0.14, z: 0.515, w: 0.32, d: 0.02, y: 0.44, h: 0.24, color: "#38bdf8", glow: true },
        { shape: "box", x: 0.28, z: 0.50, w: 0.16, d: 0.04, y: 0.40, h: 0.26, color: "#ef4444", glow: true }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true }]
    },
    {
      id: "generator_set",
      name: { en: "Generator Set (Silent Diesel Genset)", id: "Generator Set (Genset Diesel Silent)" },
      group: "energy",
      room: ["utility", "garage", "garden"],
      tags: ["generator", "genset", "diesel", "backup", "power", "listrik", "silent", "engine"],
      size: [2.40, 1.05, 1.48],
      mount: "floor",
      electric: true,
      colors: [
        { id: "cat_yellow", name: { en: "Industrial Yellow", id: "Kuning Industri" }, hex: "#eab308" },
        { id: "cummins_blue", name: { en: "Generator Blue", id: "Biru Genset" }, hex: "#0284c7" },
        { id: "steel_white", name: { en: "Canopy White", id: "Putih Kanopi" }, hex: "#e2e8f0" },
        { id: "safety_red", name: { en: "Power Red", id: "Merah Daya" }, hex: "#dc2626" }
      ],
      parts: [
        // Heavy black steel skid base tank
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 0.16, color: "#0f172a", edges: true },
        // Soundproof acoustic canopy body
        { shape: "box", x: 0, z: 0, w: 0.96, d: 0.92, y: 0.16, h: 0.68, color: "#eab308", paint: true, edges: true },
        // Roof chamfered cap
        { shape: "loft", x: 0, z: 0, w: 0.96, d: 0.92, tx: 0, tz: 0, tw: 0.90, td: 0.84, y: 0.84, h: 0.07, color: "#334155" },
        // Exhaust muffler pipe rising from top
        { shape: "cyl", x: -0.32, z: 0, w: 0.10, d: 0.10, y: 0.88, h: 0.12, color: "#475569" },
        // Radiator intake grille on left end
        { shape: "box", x: -0.485, z: 0, w: 0.03, d: 0.72, y: 0.24, h: 0.50, color: "#1e293b" },
        // Side inspection door seams & vents
        { shape: "box", x: -0.15, z: 0.465, w: 0.26, d: 0.02, y: 0.24, h: 0.48, color: "#1e293b" },
        { shape: "box", x: 0.16, z: 0.465, w: 0.26, d: 0.02, y: 0.24, h: 0.48, color: "#1e293b" },
        // Digital AMF/ATS control panel window on right side
        { shape: "box", x: 0.40, z: 0.465, w: 0.14, d: 0.03, y: 0.46, h: 0.26, color: "#0f172a" },
        { shape: "box", x: 0.40, z: 0.48, w: 0.10, d: 0.01, y: 0.54, h: 0.11, color: "#22c55e", glow: true },
        { shape: "box", x: 0.40, z: 0.48, w: 0.05, d: 0.02, y: 0.48, h: 0.04, color: "#ef4444", glow: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "circle", x: -0.25, z: 0, r: 0.24 },
        { shape: "line", x1: 0.1, z1: -0.35, x2: 0.1, z2: 0.35 }
      ]
    },
    {
      id: "panel_mdp",
      name: { en: "Main Electrical Panel (MDP / ATS)", id: "Panel Listrik Utama (MDP / ATS)" },
      group: "energy",
      room: ["utility", "office"],
      tags: ["mdp", "sdp", "ats", "panel", "breaker", "mcb", "listrik", "electrical"],
      size: [0.80, 0.36, 1.85],
      mount: "floor",
      electric: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 1, color: "#94a3b8", edges: true },
        { shape: "box", x: 0, z: 0.50, w: 0.88, d: 0.03, y: 0.06, h: 0.88, color: "#64748b", edges: true },
        { shape: "cyl", axis: "z", x: -0.22, z: 0.52, w: 0.07, d: 0.04, y: 0.80, h: 0.05, color: "#ef4444", glow: true },
        { shape: "cyl", axis: "z", x: -0.08, z: 0.52, w: 0.07, d: 0.04, y: 0.80, h: 0.05, color: "#f59e0b", glow: true },
        { shape: "cyl", axis: "z", x: 0.06, z: 0.52, w: 0.07, d: 0.04, y: 0.80, h: 0.05, color: "#22c55e", glow: true },
        { shape: "box", x: 0.24, z: 0.52, w: 0.22, d: 0.03, y: 0.74, h: 0.12, color: "#0f172a" },
        { shape: "box", x: 0.24, z: 0.535, w: 0.16, d: 0.01, y: 0.77, h: 0.06, color: "#38bdf8", glow: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "line", x1: -0.45, z1: -0.45, x2: 0.45, z2: 0.45 }
      ]
    },
    {
      id: "fire_extinguisher",
      name: { en: "Fire Extinguisher (APAR / CO2)", id: "APAR Pemadam Api (CO2)" },
      group: "tech",
      room: ["office", "utility", "hall"],
      tags: ["apar", "fire", "extinguisher", "pemadam", "co2", "fm200", "safety"],
      size: [0.22, 0.22, 0.68],
      mount: "floor",
      parts: [
        { shape: "cyl", x: 0, z: 0, w: 0.82, d: 0.82, y: 0, h: 0.72, color: "#dc2626", edges: true },
        { shape: "loft", x: 0, z: 0, w: 0.80, d: 0.80, tx: 0, tz: 0, tw: 0.30, td: 0.30, y: 0.72, h: 0.10, color: "#dc2626" },
        { shape: "cyl", x: 0, z: 0, w: 0.24, d: 0.24, y: 0.82, h: 0.12, color: "#d4af37" },
        { shape: "box", x: 0.22, z: 0, w: 0.42, d: 0.10, y: 0.90, h: 0.08, color: "#0f172a" },
        { shape: "box", x: -0.30, z: 0.18, w: 0.18, d: 0.18, y: 0.40, h: 0.44, color: "#1e293b" }
      ],
      symbol: [{ shape: "circle", x: 0, z: 0, r: 0.42 }]
    },
    // ── Additional Generator Set (Genset) & Power Equipment ──────────────────
    {
      id: "genset_open_frame",
      name: { en: "Open-Type Diesel Generator Set", id: "Genset Diesel Open Type (Rangka Terbuka)" },
      group: "energy",
      room: ["utility", "garage"],
      tags: ["generator", "genset", "open", "open type", "diesel", "backup", "power", "listrik", "engine"],
      size: [2.10, 0.96, 1.42],
      mount: "floor",
      electric: true,
      colors: [
        { id: "industrial_blue", name: { en: "Industrial Blue", id: "Biru Industri" }, hex: "#0284c7" },
        { id: "cat_yellow", name: { en: "Engine Yellow", id: "Kuning Mesin" }, hex: "#eab308" },
        { id: "diesel_red", name: { en: "Diesel Red", id: "Merah Diesel" }, hex: "#dc2626" },
        { id: "iron_grey", name: { en: "Cast Iron Grey", id: "Abu Besi" }, hex: "#475569" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 0.16, color: "#0f172a", edges: true },
        { shape: "box", x: -0.40, z: 0, w: 0.16, d: 0.78, y: 0.16, h: 0.66, color: "#1e293b", edges: true },
        { shape: "box", x: -0.485, z: 0, w: 0.02, d: 0.68, y: 0.22, h: 0.54, color: "#334155" },
        { shape: "box", x: -0.06, z: 0, w: 0.44, d: 0.56, y: 0.20, h: 0.46, color: "#0284c7", paint: true, edges: true },
        { shape: "box", x: -0.06, z: 0, w: 0.40, d: 0.36, y: 0.66, h: 0.12, color: "#334155" },
        { shape: "cyl", axis: "x", x: 0.30, z: 0, w: 0.28, d: 0.52, y: 0.22, h: 0.42, color: "#0284c7", paint: true, edges: true },
        { shape: "cyl", x: -0.14, z: -0.26, w: 0.12, d: 0.12, y: 0.72, h: 0.28, color: "#64748b" },
        { shape: "box", x: 0.44, z: 0.30, w: 0.12, d: 0.28, y: 0.16, h: 0.66, color: "#1e293b", edges: true },
        { shape: "box", x: 0.44, z: 0.445, w: 0.08, d: 0.02, y: 0.62, h: 0.14, color: "#22c55e", glow: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "rect", x: -0.08, z: 0, w: 0.46, d: 0.56 },
        { shape: "circle", x: 0.30, z: 0, r: 0.20 }
      ]
    },
    {
      id: "genset_portable",
      name: { en: "Portable Generator Set (3-10 kVA)", id: "Genset Portable / Bensin (3-10 kVA)" },
      group: "energy",
      room: ["utility", "garage", "garden"],
      tags: ["generator", "genset", "portable", "inverter", "bensin", "gasoline", "backup", "power"],
      size: [0.74, 0.56, 0.60],
      mount: "floor",
      electric: true,
      colors: [
        { id: "honda_red", name: { en: "Power Red", id: "Merah Daya" }, hex: "#dc2626" },
        { id: "safety_yellow", name: { en: "Yellow", id: "Kuning" }, hex: "#eab308" },
        { id: "tech_blue", name: { en: "Cobalt Blue", id: "Biru" }, hex: "#2563eb" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0, w: 0.96, d: 0.92, y: 0.08, h: 0.06, color: "#1e293b" },
        { shape: "box", x: -0.46, z: -0.42, w: 0.05, d: 0.06, y: 0.08, h: 0.88, color: "#1e293b" },
        { shape: "box", x: 0.46, z: -0.42, w: 0.05, d: 0.06, y: 0.08, h: 0.88, color: "#1e293b" },
        { shape: "box", x: -0.46, z: 0.42, w: 0.05, d: 0.06, y: 0.08, h: 0.88, color: "#1e293b" },
        { shape: "box", x: 0.46, z: 0.42, w: 0.05, d: 0.06, y: 0.08, h: 0.88, color: "#1e293b" },
        { shape: "cyl", axis: "z", x: 0.30, z: 0.46, w: 0.24, d: 0.08, y: 0, h: 0.30, color: "#0f172a" },
        { shape: "cyl", axis: "z", x: 0.30, z: -0.46, w: 0.24, d: 0.08, y: 0, h: 0.30, color: "#0f172a" },
        { shape: "box", x: 0, z: 0, w: 0.84, d: 0.78, y: 0.74, h: 0.22, color: "#dc2626", paint: true, edges: true },
        { shape: "box", x: -0.10, z: 0, w: 0.62, d: 0.60, y: 0.16, h: 0.54, color: "#334155", edges: true },
        { shape: "box", x: 0.38, z: 0, w: 0.14, d: 0.68, y: 0.22, h: 0.48, color: "#0f172a" },
        { shape: "box", x: 0.455, z: -0.14, w: 0.02, d: 0.16, y: 0.44, h: 0.14, color: "#22c55e", glow: true },
        { shape: "box", x: 0.455, z: 0.14, w: 0.02, d: 0.16, y: 0.44, h: 0.14, color: "#f59e0b", glow: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 0.92, fill: true },
        { shape: "circle", x: -0.1, z: 0, r: 0.25 }
      ]
    },
    {
      id: "genset_container_500kva",
      name: { en: "Heavy Containerized Genset (500-1000 kVA)", id: "Genset Kontainer Besar (500-1000 kVA)" },
      group: "energy",
      room: ["utility", "garden", "garage"],
      tags: ["generator", "genset", "container", "500kva", "1000kva", "diesel", "heavy", "power", "listrik"],
      size: [4.50, 1.85, 2.30],
      mount: "floor",
      electric: true,
      colors: [
        { id: "industrial_grey", name: { en: "Industrial White/Grey", id: "Abu Industri" }, hex: "#cbd5e1" },
        { id: "cat_yellow", name: { en: "Heavy Yellow", id: "Kuning Industri" }, hex: "#eab308" },
        { id: "navy_container", name: { en: "Marine Blue", id: "Biru Kontainer" }, hex: "#1d4ed8" },
        { id: "forest_green", name: { en: "Utility Green", id: "Hijau Utilitas" }, hex: "#15803d" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 0.10, color: "#0f172a", edges: true },
        { shape: "box", x: 0, z: 0, w: 0.99, d: 0.98, y: 0.10, h: 0.78, color: "#cbd5e1", paint: true, edges: true },
        { shape: "box", x: 0, z: 0, w: 0.96, d: 0.92, y: 0.88, h: 0.04, color: "#475569" },
        { shape: "cyl", x: -0.26, z: -0.14, w: 0.08, d: 0.12, y: 0.90, h: 0.10, color: "#334155" },
        { shape: "cyl", x: -0.26, z: 0.14, w: 0.08, d: 0.12, y: 0.90, h: 0.10, color: "#334155" },
        { shape: "box", x: -0.498, z: 0, w: 0.02, d: 0.80, y: 0.18, h: 0.62, color: "#1e293b" },
        { shape: "box", x: -0.18, z: 0.495, w: 0.24, d: 0.02, y: 0.14, h: 0.66, color: "#334155" },
        { shape: "box", x: 0.12, z: 0.495, w: 0.24, d: 0.02, y: 0.14, h: 0.66, color: "#334155" },
        { shape: "box", x: 0.39, z: 0.495, w: 0.14, d: 0.03, y: 0.38, h: 0.36, color: "#0f172a" },
        { shape: "box", x: 0.39, z: 0.51, w: 0.10, d: 0.01, y: 0.54, h: 0.14, color: "#00f0ff", glow: true },
        { shape: "box", x: 0.39, z: 0.51, w: 0.04, d: 0.02, y: 0.42, h: 0.06, color: "#22c55e", glow: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "line", x1: -0.35, z1: -0.45, x2: -0.35, z2: 0.45 },
        { shape: "line", x1: 0.30, z1: -0.45, x2: 0.30, z2: 0.45 }
      ]
    },
    {
      id: "genset_ats_panel",
      name: { en: "ATS / AMF Auto Transfer Switch Panel", id: "Panel ATS / AMF Genset Otomatis" },
      group: "energy",
      room: ["utility", "office"],
      tags: ["ats", "amf", "transfer switch", "genset", "panel", "pln", "listrik", "power"],
      size: [0.70, 0.30, 1.25],
      mount: "wall",
      wall_y: 1.35,
      electric: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 1, color: "#cbd5e1", edges: true },
        { shape: "box", x: 0, z: 0.505, w: 0.88, d: 0.03, y: 0.06, h: 0.88, color: "#94a3b8", edges: true },
        { shape: "box", x: 0, z: 0.52, w: 0.52, d: 0.03, y: 0.64, h: 0.20, color: "#0f172a" },
        { shape: "box", x: -0.14, z: 0.535, w: 0.18, d: 0.01, y: 0.70, h: 0.09, color: "#22c55e", glow: true },
        { shape: "box", x: 0.14, z: 0.535, w: 0.18, d: 0.01, y: 0.70, h: 0.09, color: "#f59e0b", glow: true },
        { shape: "cyl", axis: "z", x: 0.28, z: 0.53, w: 0.12, d: 0.08, y: 0.44, h: 0.09, color: "#ef4444", glow: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "line", x1: -0.35, z1: 0, x2: 0.35, z2: 0 }
      ]
    },
    {
      id: "fuel_day_tank",
      name: { en: "Genset Diesel Fuel Day Tank", id: "Tangki Solar Harian Genset" },
      group: "energy",
      room: ["utility", "garage", "garden"],
      tags: ["fuel", "tank", "solar", "diesel", "tangki", "genset", "backup"],
      size: [1.30, 0.80, 1.35],
      mount: "floor",
      parts: [
        { shape: "box", x: -0.34, z: 0, w: 0.08, d: 0.80, y: 0, h: 0.32, color: "#334155" },
        { shape: "box", x: 0.34, z: 0, w: 0.08, d: 0.80, y: 0, h: 0.32, color: "#334155" },
        { shape: "cyl", axis: "x", x: 0, z: 0, w: 0.96, d: 0.92, y: 0.28, h: 0.64, color: "#475569", edges: true },
        { shape: "cyl", x: 0.25, z: 0, w: 0.14, d: 0.14, y: 0.90, h: 0.10, color: "#ef4444" },
        { shape: "box", x: 0, z: 0.47, w: 0.06, d: 0.04, y: 0.40, h: 0.42, color: "#f59e0b", glow: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 0.92, fill: true },
        { shape: "circle", x: 0.25, z: 0, r: 0.14 }
      ]
    },
    // ── Additional Air Conditioner (AC) & Cooling Types ──────────────────────
    {
      id: "ac_indoor_05pk",
      name: { en: "Air Conditioner (Indoor) 1/2 PK", id: "AC Indoor Split 1/2 PK (Kecil)" },
      group: "heating",
      room: ["office", "bedroom", "living"],
      tags: ["ac", "0.5pk", "1/2 pk", "half pk", "split", "indoor", "air conditioner", "pendingin", "office"],
      size: [0.70, 0.20, 0.26],
      mount: "wall",
      wall_y: 2.35,
      electric: true,
      climate: true,
      colors: [
        { id: "arctic_white", name: { en: "Arctic White", id: "Putih Bersih" }, hex: "#f1f5f9" },
        { id: "silver", name: { en: "Silver", id: "Perak" }, hex: "#cbd5e1" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 0.92, y: 0.10, h: 0.90, color: "#f1f5f9", paint: true, edges: true },
        { shape: "box", x: 0, z: 0.46, w: 0.84, d: 0.06, y: 0.14, h: 0.15, color: "#1e293b" },
        { shape: "box", x: 0.28, z: 0.48, w: 0.12, d: 0.02, y: 0.54, h: 0.12, color: "#00f0ff", glow: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "line", x1: -0.4, z1: 0.35, x2: 0.4, z2: 0.35 }
      ]
    },
    {
      id: "ac_indoor_15pk",
      name: { en: "Air Conditioner (Indoor) 1.5 PK", id: "AC Indoor Split 1.5 PK" },
      group: "heating",
      room: ["office", "living", "bedroom"],
      tags: ["ac", "1.5pk", "1.5 pk", "split", "indoor", "air conditioner", "pendingin", "office"],
      size: [0.96, 0.24, 0.30],
      mount: "wall",
      wall_y: 2.35,
      electric: true,
      climate: true,
      colors: [
        { id: "arctic_white", name: { en: "Arctic White", id: "Putih Bersih" }, hex: "#f1f5f9" },
        { id: "silver", name: { en: "Silver", id: "Perak" }, hex: "#cbd5e1" },
        { id: "matte_dark", name: { en: "Graphite", id: "Grafit" }, hex: "#334155" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 0.94, y: 0.10, h: 0.90, color: "#f1f5f9", paint: true, edges: true },
        { shape: "box", x: 0, z: 0.47, w: 0.88, d: 0.06, y: 0.14, h: 0.18, color: "#1e293b" },
        { shape: "box", x: 0.32, z: 0.48, w: 0.14, d: 0.02, y: 0.54, h: 0.15, color: "#0f172a" },
        { shape: "box", x: 0.32, z: 0.495, w: 0.10, d: 0.01, y: 0.58, h: 0.08, color: "#00f0ff", glow: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "line", x1: -0.42, z1: 0.35, x2: 0.42, z2: 0.35 }
      ]
    },
    {
      id: "ac_portable",
      name: { en: "Portable Floor Air Conditioner", id: "AC Portable (Beroda)" },
      group: "heating",
      room: ["office", "living", "bedroom"],
      tags: ["ac", "portable", "mobile", "cooler", "air conditioner", "pendingin", "office"],
      size: [0.44, 0.38, 0.78],
      mount: "floor",
      electric: true,
      climate: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 0.94, d: 0.94, y: 0.05, h: 0.95, color: "#f1f5f9", edges: true },
        { shape: "cyl", x: -0.34, z: -0.34, w: 0.14, d: 0.14, y: 0, h: 0.06, color: "#1e293b" },
        { shape: "cyl", x: 0.34, z: -0.34, w: 0.14, d: 0.14, y: 0, h: 0.06, color: "#1e293b" },
        { shape: "cyl", x: -0.34, z: 0.34, w: 0.14, d: 0.14, y: 0, h: 0.06, color: "#1e293b" },
        { shape: "cyl", x: 0.34, z: 0.34, w: 0.14, d: 0.14, y: 0, h: 0.06, color: "#1e293b" },
        { shape: "box", x: 0, z: 0.10, w: 0.78, d: 0.34, y: 0.96, h: 0.05, color: "#1e293b" },
        { shape: "box", x: 0, z: 0.47, w: 0.42, d: 0.02, y: 0.76, h: 0.10, color: "#0f172a" },
        { shape: "box", x: 0, z: 0.485, w: 0.28, d: 0.01, y: 0.79, h: 0.05, color: "#00f0ff", glow: true },
        { shape: "cyl", axis: "z", x: 0, z: -0.50, w: 0.34, d: 0.16, y: 0.24, h: 0.22, color: "#94a3b8" }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "line", x1: -0.32, z1: 0.35, x2: 0.32, z2: 0.35 }
      ]
    },
    {
      id: "ac_window",
      name: { en: "Window / Through-Wall Air Conditioner", id: "AC Window (Tanam Dinding)" },
      group: "heating",
      room: ["office", "utility"],
      tags: ["ac", "window", "wall", "box ac", "air conditioner", "pendingin", "office"],
      size: [0.62, 0.56, 0.42],
      mount: "wall",
      wall_y: 1.60,
      electric: true,
      climate: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 1, color: "#e2e8f0", edges: true },
        { shape: "box", x: -0.14, z: 0.505, w: 0.62, d: 0.03, y: 0.14, h: 0.72, color: "#334155" },
        { shape: "box", x: 0.32, z: 0.505, w: 0.22, d: 0.03, y: 0.20, h: 0.60, color: "#1e293b" },
        { shape: "box", x: 0.32, z: 0.52, w: 0.14, d: 0.01, y: 0.60, h: 0.12, color: "#38bdf8", glow: true }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true }]
    },
    {
      id: "ac_duct_ceiling",
      name: { en: "Ceiling Suspended AC (3-5 PK)", id: "AC Ceiling Suspended (Gantung Plafon)" },
      group: "heating",
      room: ["office", "hall"],
      tags: ["ac", "ceiling", "suspended", "under ceiling", "3pk", "5pk", "air conditioner", "office"],
      size: [1.38, 0.68, 0.24],
      mount: "ceiling",
      electric: true,
      climate: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0.05, h: 0.95, color: "#f1f5f9", edges: true },
        { shape: "box", x: 0, z: 0.50, w: 0.88, d: 0.04, y: 0.24, h: 0.46, color: "#1e293b" },
        { shape: "box", x: 0.38, z: 0.505, w: 0.10, d: 0.02, y: 0.74, h: 0.14, color: "#00f0ff", glow: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "line", x1: -0.44, z1: 0.4, x2: 0.44, z2: 0.4 }
      ]
    },
    {
      id: "ac_central_ahu",
      name: { en: "Central AHU / VRF Air Handling Unit", id: "Unit AC Sentral (AHU / Chiller)" },
      group: "heating",
      room: ["utility"],
      tags: ["ahu", "chiller", "vrf", "vrv", "central ac", "hvac", "ducting", "pendingin"],
      size: [1.85, 0.96, 1.65],
      mount: "floor",
      electric: true,
      climate: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 0.08, color: "#334155" },
        { shape: "box", x: 0, z: 0, w: 0.98, d: 0.96, y: 0.08, h: 0.78, color: "#cbd5e1", edges: true },
        { shape: "box", x: -0.26, z: 0, w: 0.34, d: 0.62, y: 0.86, h: 0.14, color: "#64748b", edges: true },
        { shape: "box", x: 0.26, z: 0, w: 0.34, d: 0.62, y: 0.86, h: 0.14, color: "#64748b", edges: true },
        { shape: "box", x: -0.24, z: 0.485, w: 0.38, d: 0.03, y: 0.14, h: 0.66, color: "#94a3b8", edges: true },
        { shape: "box", x: 0.24, z: 0.485, w: 0.38, d: 0.03, y: 0.14, h: 0.66, color: "#94a3b8", edges: true },
        { shape: "box", x: 0.24, z: 0.505, w: 0.18, d: 0.02, y: 0.58, h: 0.14, color: "#0f172a" },
        { shape: "box", x: 0.24, z: 0.515, w: 0.12, d: 0.01, y: 0.62, h: 0.06, color: "#00f0ff", glow: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "line", x1: -0.45, z1: -0.45, x2: 0.45, z2: 0.45 },
        { shape: "line", x1: -0.45, z1: 0.45, x2: 0.45, z2: -0.45 }
      ]
    },
    {
      id: "ac_vrf_outdoor",
      name: { en: "VRF / VRV Multi-Split Outdoor Chiller", id: "Unit Outdoor AC VRF / VRV (Top-Discharge)" },
      group: "heating",
      room: ["utility", "garden"],
      tags: ["ac", "vrf", "vrv", "outdoor", "chiller", "multi split", "hvac"],
      size: [1.28, 0.78, 1.68],
      mount: "floor",
      electric: true,
      climate: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0.05, h: 0.85, color: "#e2e8f0", edges: true },
        { shape: "box", x: 0, z: 0.505, w: 0.84, d: 0.02, y: 0.12, h: 0.70, color: "#475569" },
        { shape: "cyl", x: -0.24, z: 0, w: 0.42, d: 0.68, y: 0.90, h: 0.10, color: "#1e293b", spin: "y" },
        { shape: "cyl", x: 0.24, z: 0, w: 0.42, d: 0.68, y: 0.90, h: 0.10, color: "#1e293b", spin: "y" },
        { shape: "box", x: 0.36, z: 0.51, w: 0.12, d: 0.02, y: 0.72, h: 0.08, color: "#22c55e", glow: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "circle", x: -0.24, z: 0, r: 0.22 },
        { shape: "circle", x: 0.24, z: 0, r: 0.22 }
      ]
    },
    {
      id: "air_curtain",
      name: { en: "Door Air Curtain (AC Blower)", id: "Air Curtain Pintu Kantor" },
      group: "heating",
      room: ["hall", "office"],
      tags: ["air curtain", "blower", "door", "ac", "pintu", "lobby", "office"],
      size: [1.20, 0.20, 0.22],
      mount: "wall",
      wall_y: 2.22,
      electric: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0.10, h: 0.90, color: "#f1f5f9", edges: true },
        { shape: "box", x: 0, z: 0.15, w: 0.90, d: 0.55, y: 0, h: 0.12, color: "#1e293b" },
        { shape: "box", x: 0.40, z: 0.505, w: 0.08, d: 0.02, y: 0.50, h: 0.16, color: "#00f0ff", glow: true }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true }]
    },
    {
      id: "air_purifier",
      name: { en: "Office HEPA Air Purifier", id: "Air Purifier HEPA Kantor" },
      group: "heating",
      room: ["office", "living"],
      tags: ["air purifier", "hepa", "filter", "air", "office", "clean"],
      size: [0.34, 0.34, 0.68],
      mount: "floor",
      electric: true,
      parts: [
        { shape: "cyl", x: 0, z: 0, w: 0.96, d: 0.96, y: 0, h: 0.96, color: "#f8fafc", edges: true },
        { shape: "cyl", x: 0, z: 0, w: 0.88, d: 0.88, y: 0.08, h: 0.38, color: "#cbd5e1" },
        { shape: "cyl", x: 0, z: 0, w: 0.72, d: 0.72, y: 0.96, h: 0.04, color: "#00f0ff", glow: true }
      ],
      symbol: [{ shape: "circle", x: 0, z: 0, r: 0.46 }]
    },
    {
      id: "exhaust_fan_wall",
      name: { en: "Industrial Wall Exhaust Fan", id: "Exhaust Fan Dinding / Ventilasi" },
      group: "heating",
      room: ["utility", "office", "bath", "kitchen"],
      tags: ["exhaust", "fan", "ventilation", "kipas", "ventilasi", "hvac"],
      size: [0.46, 0.14, 0.46],
      mount: "wall",
      wall_y: 2.30,
      electric: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 0.85, y: 0, h: 1, color: "#cbd5e1", edges: true },
        { shape: "cyl", axis: "z", x: 0, z: 0.10, w: 0.78, d: 0.60, y: 0.11, h: 0.78, color: "#1e293b", spin: "z" }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "circle", x: 0, z: 0, r: 0.35 }
      ]
    },
    {
      id: "standing_fan",
      name: { en: "Office Standing Pedestal Fan", id: "Kipas Angin Berdiri (Standing Fan)" },
      group: "heating",
      room: ["office", "living"],
      tags: ["fan", "standing fan", "kipas", "kipas angin", "cooling", "office"],
      size: [0.46, 0.46, 1.38],
      mount: "floor",
      electric: true,
      parts: [
        { shape: "cyl", x: 0, z: 0, w: 0.86, d: 0.86, y: 0, h: 0.05, color: "#334155" },
        { shape: "cyl", x: 0, z: 0, w: 0.10, d: 0.10, y: 0.05, h: 0.62, color: "#94a3b8" },
        { shape: "box", x: 0, z: -0.06, w: 0.22, d: 0.34, y: 0.68, h: 0.14, color: "#1e293b" },
        { shape: "cyl", axis: "z", x: 0, z: 0.12, w: 0.96, d: 0.22, y: 0.56, h: 0.36, color: "#cbd5e1", spin: "z", edges: true }
      ],
      symbol: [{ shape: "circle", x: 0, z: 0, r: 0.44 }]
    },
    {
      id: "inrow_cooler",
      name: { en: "In-Row Server Rack Cooler (300mm)", id: "Pendingin In-Row Rak Server (300mm)" },
      group: "heating",
      room: ["utility", "office"],
      tags: ["inrow", "in-row", "crac", "cooler", "cooling", "server", "rack", "hvac"],
      size: [0.32, 1.00, 2.00],
      mount: "floor",
      electric: true,
      climate: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 1, color: "#0f172a", edges: "glow" },
        { shape: "box", x: 0, z: 0.505, w: 0.82, d: 0.02, y: 0.08, h: 0.72, color: "#1e3a5f" },
        { shape: "box", x: 0, z: 0.505, w: 0.72, d: 0.03, y: 0.84, h: 0.10, color: "#00f0ff", glow: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "line", x1: -0.4, z1: -0.4, x2: 0.4, z2: 0.4 }
      ]
    }
  ]
};

export const OFFICE_NETWORKING_PACK = {
  format: "fp3dpack",
  version: 1,
  id: "office.networking",
  name: "Wi-Fi Access Points & Networking",
  publisher: "Server_Monits",
  builtin: true,
  items: [
    {
      id: "wifi_ap_ceiling_pro",
      name: { en: "Ceiling Wi-Fi 6E/7 Access Point (Saucer)", id: "Access Point Wi-Fi 6E/7 Plafon (UniFi/Omada)" },
      group: "tech",
      room: ["office", "hall", "living"],
      tags: ["wifi", "wi-fi", "ap", "access point", "unifi", "omada", "ceiling", "wireless", "office"],
      size: [0.24, 0.24, 0.05],
      mount: "ceiling",
      electric: true,
      parts: [
        { shape: "cyl", x: 0, z: 0, w: 1, d: 1, y: 0.20, h: 0.80, color: "#f8fafc", edges: true },
        { shape: "cyl", x: 0, z: 0, w: 0.52, d: 0.52, y: 0, h: 0.25, color: "#00f0ff", glow: true }
      ],
      symbol: [
        { shape: "circle", x: 0, z: 0, r: 0.46 },
        { shape: "circle", x: 0, z: 0, r: 0.20 }
      ]
    },
    {
      id: "wifi_ap_wall_plate",
      name: { en: "In-Wall Wi-Fi Access Point (Wall-Plate)", id: "Access Point Wi-Fi Dinding (Wall-Plate)" },
      group: "tech",
      room: ["office", "hall", "bedroom"],
      tags: ["wifi", "wi-fi", "ap", "access point", "wall", "wall plate", "poe", "wireless", "office"],
      size: [0.14, 0.04, 0.20],
      mount: "wall",
      wall_y: 1.25,
      electric: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 1, color: "#f8fafc", edges: true },
        { shape: "box", x: 0, z: 0.50, w: 0.72, d: 0.08, y: 0.04, h: 0.14, color: "#334155" },
        { shape: "box", x: 0, z: 0.51, w: 0.38, d: 0.04, y: 0.76, h: 0.08, color: "#38bdf8", glow: true }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true }]
    },
    {
      id: "wifi_ap_desktop_ant",
      name: { en: "Multi-Antenna Wi-Fi Router / AP", id: "Router / Access Point Wi-Fi Antena" },
      group: "tech",
      room: ["office", "living"],
      tags: ["wifi", "wi-fi", "router", "ap", "access point", "antenna", "mikrotik", "wireless", "office"],
      size: [0.32, 0.22, 0.24],
      mount: "surface",
      electric: true,
      parts: [
        { shape: "box", x: 0, z: 0.08, w: 0.96, d: 0.80, y: 0, h: 0.22, color: "#1e293b", edges: "glow" },
        { shape: "box", x: 0, z: 0.49, w: 0.68, d: 0.02, y: 0.08, h: 0.06, color: "#22c55e", glow: true },
        { shape: "cyl", x: -0.40, z: -0.34, w: 0.05, d: 0.08, y: 0.18, h: 0.82, color: "#334155" },
        { shape: "cyl", x: -0.14, z: -0.34, w: 0.05, d: 0.08, y: 0.18, h: 0.82, color: "#334155" },
        { shape: "cyl", x: 0.14, z: -0.34, w: 0.05, d: 0.08, y: 0.18, h: 0.82, color: "#334155" },
        { shape: "cyl", x: 0.40, z: -0.34, w: 0.05, d: 0.08, y: 0.18, h: 0.82, color: "#334155" }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0.08, w: 0.96, d: 0.78, fill: true },
        { shape: "circle", x: -0.35, z: -0.32, r: 0.08 },
        { shape: "circle", x: 0.35, z: -0.32, r: 0.08 }
      ]
    },
    {
      id: "wifi_ap_outdoor_sector",
      name: { en: "Outdoor / Pole-Mount Wi-Fi AP (IP67)", id: "Access Point Wi-Fi Outdoor (IP67)" },
      group: "tech",
      room: ["garden", "hall", "office"],
      tags: ["wifi", "wi-fi", "ap", "access point", "outdoor", "sector", "directional", "wireless"],
      size: [0.18, 0.10, 0.46],
      mount: "wall",
      wall_y: 2.65,
      electric: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 0.90, d: 0.86, y: 0, h: 0.62, color: "#f8fafc", edges: true },
        { shape: "cyl", x: -0.26, z: 0, w: 0.12, d: 0.22, y: 0.62, h: 0.38, color: "#cbd5e1" },
        { shape: "cyl", x: 0.26, z: 0, w: 0.12, d: 0.22, y: 0.62, h: 0.38, color: "#cbd5e1" },
        { shape: "box", x: 0, z: 0.44, w: 0.32, d: 0.04, y: 0.46, h: 0.06, color: "#00f0ff", glow: true }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 0.9, d: 0.9, fill: true }]
    },
    {
      id: "wifi_ap_mesh_tower",
      name: { en: "Wi-Fi Mesh Desktop Tower Node", id: "Node Wi-Fi Mesh Tower Kantor" },
      group: "tech",
      room: ["office", "living"],
      tags: ["wifi", "wi-fi", "mesh", "ap", "access point", "router", "tower", "office"],
      size: [0.14, 0.14, 0.26],
      mount: "surface",
      electric: true,
      colors: [
        { id: "white", name: { en: "Matte White", id: "Putih Matte" }, hex: "#f8fafc" },
        { id: "obsidian", name: { en: "Matte Black", id: "Hitam Matte" }, hex: "#1e293b" }
      ],
      parts: [
        { shape: "cyl", x: 0, z: 0, w: 0.92, d: 0.92, y: 0, h: 0.94, color: "#f8fafc", paint: true, edges: true },
        { shape: "cyl", x: 0, z: 0, w: 0.78, d: 0.78, y: 0.94, h: 0.06, color: "#00f0ff", glow: true }
      ],
      symbol: [{ shape: "circle", x: 0, z: 0, r: 0.46 }]
    },
    {
      id: "wall_mount_rack_9u",
      name: { en: "9U Wall-Mount Network Rack Cabinet", id: "Rak Dinding Jaringan 9U (Wallmount)" },
      group: "tech",
      room: ["office", "utility", "hall"],
      tags: ["rack", "wallmount", "9u", "switch", "network", "router", "patch", "office"],
      size: [0.60, 0.45, 0.52],
      mount: "wall",
      wall_y: 1.95,
      electric: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 1, color: "#1e293b", edges: "glow" },
        { shape: "box", x: 0, z: 0.505, w: 0.80, d: 0.02, y: 0.12, h: 0.76, color: "#0f172a" },
        { shape: "box", x: 0, z: 0.515, w: 0.70, d: 0.01, y: 0.64, h: 0.12, color: "#38bdf8", glow: true },
        { shape: "box", x: 0, z: 0.515, w: 0.70, d: 0.01, y: 0.36, h: 0.12, color: "#22c55e", glow: true }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true }]
    },
    {
      id: "voip_desk_phone",
      name: { en: "Office IP / VoIP Desk Phone", id: "Telepon IP / VoIP Meja Kantor" },
      group: "tech",
      room: ["office"],
      tags: ["phone", "voip", "ip phone", "telepon", "desk", "office"],
      size: [0.24, 0.22, 0.16],
      mount: "surface",
      electric: true,
      parts: [
        { shape: "loft", x: 0, z: 0, w: 1, d: 1, tx: 0, tz: -0.10, tw: 0.94, td: 0.62, y: 0, h: 0.84, color: "#1e293b", edges: true },
        { shape: "box", x: 0.16, z: -0.12, w: 0.44, d: 0.24, y: 0.60, h: 0.32, color: "#38bdf8", glow: true },
        { shape: "box", x: -0.32, z: 0, w: 0.24, d: 0.92, y: 0.72, h: 0.26, color: "#0f172a" }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 0.92, fill: true }]
    },
    {
      id: "conference_speakerphone",
      name: { en: "Conference Room Speakerphone", id: "Speakerphone Ruang Rapat" },
      group: "tech",
      room: ["office"],
      tags: ["speakerphone", "polycom", "jabra", "conference", "meeting", "mic", "audio", "office"],
      size: [0.34, 0.34, 0.08],
      mount: "surface",
      electric: true,
      parts: [
        { shape: "cyl", x: 0, z: 0, w: 0.94, d: 0.94, y: 0, h: 0.75, color: "#1e293b", edges: true },
        { shape: "cyl", x: 0, z: 0, w: 0.56, d: 0.56, y: 0.75, h: 0.22, color: "#334155" },
        { shape: "cyl", x: 0, z: 0, w: 0.24, d: 0.24, y: 0.92, h: 0.08, color: "#22c55e", glow: true }
      ],
      symbol: [{ shape: "circle", x: 0, z: 0, r: 0.45 }]
    }
  ]
};

export const OFFICE_COMPUTERS_PACK = {
  format: "fp3dpack",
  version: 1,
  id: "office.computers",
  name: "PCs, Workstations & Office IT",
  publisher: "Server_Monits",
  builtin: true,
  items: [
    {
      id: "pc_desktop_tower",
      name: { en: "Desktop PC Tower & Monitor", id: "PC Desktop Tower & Monitor" },
      group: "tech",
      room: ["office"],
      tags: ["pc", "computer", "desktop", "tower", "monitor", "komputer", "office"],
      size: [0.80, 0.52, 0.50],
      mount: "surface",
      electric: true,
      parts: [
        // Monitor stand + 27" screen
        { shape: "box", x: -0.14, z: -0.08, w: 0.26, d: 0.28, y: 0, h: 0.04, color: "#334155" },
        { shape: "box", x: -0.14, z: -0.14, w: 0.08, d: 0.08, y: 0.04, h: 0.28, color: "#475569" },
        { shape: "box", x: -0.14, z: -0.06, w: 0.66, d: 0.06, y: 0.24, h: 0.72, color: "#0f172a", edges: true },
        { shape: "box", x: -0.14, z: -0.025, w: 0.62, d: 0.02, y: 0.28, h: 0.64, color: "#38bdf8", glow: true, screen: true },
        // Mid-tower PC case on right
        { shape: "box", x: 0.35, z: -0.02, w: 0.26, d: 0.80, y: 0, h: 0.88, color: "#1e293b", edges: "glow" },
        { shape: "box", x: 0.35, z: 0.385, w: 0.05, d: 0.02, y: 0.14, h: 0.62, color: "#00f0ff", glow: true },
        // Keyboard & mouse
        { shape: "box", x: -0.18, z: 0.32, w: 0.46, d: 0.24, y: 0, h: 0.05, color: "#334155" },
        { shape: "box", x: 0.12, z: 0.32, w: 0.08, d: 0.14, y: 0, h: 0.05, color: "#475569" }
      ],
      symbol: [
        { shape: "rect", x: -0.14, z: -0.06, w: 0.66, d: 0.14, fill: true },
        { shape: "rect", x: 0.35, z: 0, w: 0.26, d: 0.80 }
      ]
    },
    {
      id: "pc_dual_monitor",
      name: { en: "Dual-Monitor Pro Workstation", id: "Workstation Dual-Monitor" },
      group: "tech",
      room: ["office"],
      tags: ["pc", "dual monitor", "workstation", "noc", "developer", "komputer", "office"],
      size: [1.26, 0.56, 0.52],
      mount: "surface",
      electric: true,
      parts: [
        { shape: "box", x: 0, z: -0.12, w: 0.22, d: 0.26, y: 0, h: 0.04, color: "#334155" },
        { shape: "box", x: 0, z: -0.16, w: 0.06, d: 0.06, y: 0.04, h: 0.36, color: "#475569" },
        { shape: "box", x: -0.25, z: -0.06, w: 0.46, d: 0.05, y: 0.26, h: 0.70, color: "#0f172a", rot: 10, edges: true },
        { shape: "box", x: -0.25, z: -0.03, w: 0.43, d: 0.02, y: 0.30, h: 0.62, color: "#00f0ff", glow: true, rot: 10, screen: true },
        { shape: "box", x: 0.25, z: -0.06, w: 0.46, d: 0.05, y: 0.26, h: 0.70, color: "#0f172a", rot: -10, edges: true },
        { shape: "box", x: 0.25, z: -0.03, w: 0.43, d: 0.02, y: 0.30, h: 0.62, color: "#38bdf8", glow: true, rot: -10 },
        { shape: "box", x: -0.04, z: 0.30, w: 0.34, d: 0.22, y: 0, h: 0.05, color: "#334155" },
        { shape: "box", x: 0.20, z: 0.30, w: 0.06, d: 0.14, y: 0, h: 0.05, color: "#475569" }
      ],
      symbol: [
        { shape: "rect", x: -0.24, z: -0.06, w: 0.44, d: 0.12, fill: true },
        { shape: "rect", x: 0.24, z: -0.06, w: 0.44, d: 0.12, fill: true }
      ]
    },
    {
      id: "pc_triple_monitor",
      name: { en: "Triple-Monitor NOC/SOC Console", id: "Konsol Monitoring 3 Layar (NOC/SOC)" },
      group: "tech",
      room: ["office"],
      tags: ["pc", "triple monitor", "3 screen", "noc", "soc", "cctv", "command", "workstation"],
      size: [1.75, 0.60, 0.54],
      mount: "surface",
      electric: true,
      parts: [
        { shape: "box", x: 0, z: -0.14, w: 0.18, d: 0.24, y: 0, h: 0.04, color: "#334155" },
        { shape: "box", x: 0, z: -0.16, w: 0.05, d: 0.05, y: 0.04, h: 0.38, color: "#475569" },
        // Center screen
        { shape: "box", x: 0, z: -0.10, w: 0.32, d: 0.05, y: 0.26, h: 0.70, color: "#0f172a", edges: true },
        { shape: "box", x: 0, z: -0.07, w: 0.30, d: 0.02, y: 0.30, h: 0.62, color: "#00f0ff", glow: true, screen: true },
        // Left angled screen
        { shape: "box", x: -0.33, z: -0.02, w: 0.32, d: 0.05, y: 0.26, h: 0.70, color: "#0f172a", rot: 18, edges: true },
        { shape: "box", x: -0.33, z: 0.01, w: 0.30, d: 0.02, y: 0.30, h: 0.62, color: "#22c55e", glow: true, rot: 18 },
        // Right angled screen
        { shape: "box", x: 0.33, z: -0.02, w: 0.32, d: 0.05, y: 0.26, h: 0.70, color: "#0f172a", rot: -18, edges: true },
        { shape: "box", x: 0.33, z: 0.01, w: 0.30, d: 0.02, y: 0.30, h: 0.62, color: "#38bdf8", glow: true, rot: -18 },
        // Keyboard & mouse
        { shape: "box", x: -0.03, z: 0.30, w: 0.26, d: 0.22, y: 0, h: 0.05, color: "#334155" },
        { shape: "box", x: 0.16, z: 0.30, w: 0.05, d: 0.14, y: 0, h: 0.05, color: "#475569" }
      ],
      symbol: [
        { shape: "rect", x: 0, z: -0.10, w: 0.32, d: 0.12, fill: true },
        { shape: "rect", x: -0.33, z: 0, w: 0.30, d: 0.12, fill: true },
        { shape: "rect", x: 0.33, z: 0, w: 0.30, d: 0.12, fill: true }
      ]
    },
    {
      id: "pc_all_in_one",
      name: { en: "All-in-One Desktop (AIO / iMac)", id: "PC All-in-One (AIO / iMac)" },
      group: "tech",
      room: ["office"],
      tags: ["pc", "aio", "all in one", "imac", "desktop", "komputer", "office"],
      size: [0.62, 0.42, 0.48],
      mount: "surface",
      electric: true,
      colors: [
        { id: "silver", name: { en: "Silver Aluminum", id: "Perak Aluminium" }, hex: "#e2e8f0" },
        { id: "space_grey", name: { en: "Space Grey", id: "Abu Gelap" }, hex: "#475569" }
      ],
      parts: [
        { shape: "box", x: 0, z: -0.06, w: 0.32, d: 0.34, y: 0, h: 0.03, color: "#cbd5e1", paint: true },
        { shape: "loft", x: 0, z: -0.10, w: 0.18, d: 0.10, tx: 0, tz: -0.14, tw: 0.16, td: 0.06, y: 0.03, h: 0.28, color: "#cbd5e1", paint: true },
        { shape: "box", x: 0, z: -0.08, w: 0.96, d: 0.07, y: 0.22, h: 0.78, color: "#e2e8f0", paint: true, edges: true },
        { shape: "box", x: 0, z: -0.04, w: 0.90, d: 0.02, y: 0.32, h: 0.64, color: "#38bdf8", glow: true, screen: true },
        { shape: "box", x: -0.08, z: 0.30, w: 0.56, d: 0.24, y: 0, h: 0.04, color: "#e2e8f0" },
        { shape: "box", x: 0.30, z: 0.30, w: 0.10, d: 0.16, y: 0, h: 0.04, color: "#e2e8f0" }
      ],
      symbol: [{ shape: "rect", x: 0, z: -0.08, w: 0.95, d: 0.16, fill: true }]
    },
    {
      id: "pc_laptop",
      name: { en: "Laptop / Ultrabook", id: "Laptop / Notebook" },
      group: "tech",
      room: ["office", "living"],
      tags: ["laptop", "notebook", "ultrabook", "macbook", "pc", "office"],
      size: [0.36, 0.26, 0.24],
      mount: "surface",
      electric: true,
      parts: [
        { shape: "box", x: 0, z: 0.06, w: 0.96, d: 0.84, y: 0, h: 0.08, color: "#94a3b8", edges: true },
        { shape: "box", x: 0, z: 0.04, w: 0.82, d: 0.44, y: 0.08, h: 0.02, color: "#1e293b" },
        { shape: "loft", x: 0, z: -0.34, w: 0.96, d: 0.05, tx: 0, tz: -0.44, tw: 0.96, td: 0.05, y: 0.08, h: 0.90, color: "#64748b", edges: true },
        { shape: "loft", x: 0, z: -0.31, w: 0.88, d: 0.02, tx: 0, tz: -0.41, tw: 0.88, td: 0.02, y: 0.14, h: 0.80, color: "#38bdf8", glow: true, screen: true }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 0.95, d: 0.85, fill: true }]
    },
    {
      id: "pc_mini_thin",
      name: { en: "Mini PC / Thin Client Workstation", id: "Mini PC / Thin Client" },
      group: "tech",
      room: ["office"],
      tags: ["mini pc", "thin client", "nuc", "pc", "komputer", "office"],
      size: [0.58, 0.42, 0.44],
      mount: "surface",
      electric: true,
      parts: [
        { shape: "box", x: -0.10, z: -0.06, w: 0.28, d: 0.28, y: 0, h: 0.04, color: "#334155" },
        { shape: "box", x: -0.10, z: -0.06, w: 0.76, d: 0.06, y: 0.22, h: 0.72, color: "#0f172a", edges: true },
        { shape: "box", x: -0.10, z: -0.025, w: 0.70, d: 0.02, y: 0.26, h: 0.64, color: "#38bdf8", glow: true, screen: true },
        { shape: "box", x: 0.38, z: -0.04, w: 0.22, d: 0.34, y: 0, h: 0.16, color: "#1e293b", edges: "glow" },
        { shape: "box", x: 0.38, z: 0.135, w: 0.08, d: 0.02, y: 0.06, h: 0.04, color: "#22c55e", glow: true },
        { shape: "box", x: -0.12, z: 0.32, w: 0.56, d: 0.24, y: 0, h: 0.05, color: "#334155" }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 0.95, d: 0.85, fill: true }]
    },
    {
      id: "office_printer_mfp",
      name: { en: "Multifunction Photocopier / Printer (MFP)", id: "Mesin Fotokopi / Printer MFP" },
      group: "office",
      room: ["office", "hall"],
      tags: ["printer", "photocopier", "copier", "scanner", "mfp", "fotokopi", "office"],
      size: [0.66, 0.64, 1.14],
      mount: "floor",
      electric: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 0.94, d: 0.92, y: 0.04, h: 0.54, color: "#e2e8f0", edges: true },
        { shape: "box", x: 0, z: 0.465, w: 0.78, d: 0.02, y: 0.10, h: 0.12, color: "#cbd5e1" },
        { shape: "box", x: 0, z: 0.465, w: 0.78, d: 0.02, y: 0.26, h: 0.12, color: "#cbd5e1" },
        { shape: "box", x: 0, z: 0.465, w: 0.78, d: 0.02, y: 0.42, h: 0.12, color: "#cbd5e1" },
        // Output slot recess
        { shape: "box", x: 0, z: 0.06, w: 0.86, d: 0.76, y: 0.58, h: 0.18, color: "#334155" },
        // Top scanner & ADF feeder
        { shape: "box", x: 0, z: 0, w: 0.96, d: 0.90, y: 0.76, h: 0.16, color: "#f1f5f9", edges: true },
        { shape: "box", x: -0.10, z: -0.05, w: 0.66, d: 0.62, y: 0.92, h: 0.08, color: "#94a3b8" },
        // Control touchscreen panel
        { shape: "box", x: 0.30, z: 0.48, w: 0.32, d: 0.10, y: 0.78, h: 0.12, color: "#0f172a" },
        { shape: "box", x: 0.30, z: 0.53, w: 0.24, d: 0.02, y: 0.80, h: 0.08, color: "#38bdf8", glow: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "rect", x: 0, z: 0, w: 0.65, d: 0.55 }
      ]
    },
    {
      id: "desktop_printer",
      name: { en: "Desktop Laser Printer", id: "Printer Laser Meja" },
      group: "office",
      room: ["office"],
      tags: ["printer", "laser", "desktop", "scanner", "office"],
      size: [0.42, 0.38, 0.28],
      mount: "surface",
      electric: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 0.92, y: 0, h: 0.80, color: "#e2e8f0", edges: true },
        { shape: "box", x: 0, z: 0.48, w: 0.74, d: 0.16, y: 0.04, h: 0.18, color: "#cbd5e1" },
        { shape: "box", x: 0, z: -0.02, w: 0.92, d: 0.82, y: 0.80, h: 0.18, color: "#334155" },
        { shape: "box", x: 0.28, z: 0.47, w: 0.18, d: 0.03, y: 0.58, h: 0.14, color: "#00f0ff", glow: true }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 0.9, fill: true }]
    },
    {
      id: "noc_video_wall",
      name: { en: "NOC 2x2 Video Wall Display", id: "Layar Video Wall NOC 2x2" },
      group: "media",
      room: ["office", "hall"],
      tags: ["video wall", "tv", "monitor", "noc", "soc", "cctv", "display", "screen", "office"],
      size: [2.40, 0.12, 1.38],
      mount: "wall",
      wall_y: 1.50,
      electric: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 0.85, y: 0, h: 1, color: "#0f172a", edges: "glow" },
        { shape: "box", x: -0.245, z: 0.46, w: 0.47, d: 0.10, y: 0.51, h: 0.46, color: "#0284c7", glow: true, screen: true },
        { shape: "box", x: 0.245, z: 0.46, w: 0.47, d: 0.10, y: 0.51, h: 0.46, color: "#0ea5e9", glow: true },
        { shape: "box", x: -0.245, z: 0.46, w: 0.47, d: 0.10, y: 0.03, h: 0.46, color: "#0369a1", glow: true },
        { shape: "box", x: 0.245, z: 0.46, w: 0.47, d: 0.10, y: 0.03, h: 0.46, color: "#0284c7", glow: true }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true }]
    },
    {
      id: "ceiling_projector",
      name: { en: "Ceiling Meeting Projector", id: "Proyektor Plafon Ruang Rapat" },
      group: "media",
      room: ["office"],
      tags: ["projector", "proyektor", "meeting", "conference", "office"],
      size: [0.36, 0.32, 0.22],
      mount: "ceiling",
      electric: true,
      parts: [
        { shape: "cyl", x: 0, z: 0, w: 0.14, d: 0.14, y: 0.56, h: 0.44, color: "#64748b" },
        { shape: "box", x: 0, z: 0, w: 1, d: 0.92, y: 0.04, h: 0.54, color: "#f1f5f9", edges: true },
        { shape: "cyl", axis: "z", x: 0.18, z: 0.47, w: 0.26, d: 0.10, y: 0.16, h: 0.28, color: "#0f172a" },
        { shape: "cyl", axis: "z", x: 0.18, z: 0.52, w: 0.16, d: 0.04, y: 0.22, h: 0.16, color: "#38bdf8", glow: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 0.9, fill: true },
        { shape: "circle", x: 0.18, z: 0.35, r: 0.15 }
      ]
    }
  ]
};

export const OFFICE_TABLES_CHAIRS_PACK = {
  format: "fp3dpack",
  version: 1,
  id: "office.tables_chairs",
  name: "Office Desks, Tables & Chairs",
  publisher: "Server_Monits",
  builtin: true,
  items: [
    {
      id: "office_desk_std",
      name: { en: "Standard Office Desk (120x65)", id: "Meja Kerja Kantor (120x65)" },
      group: "table",
      room: ["office"],
      tags: ["desk", "table", "meja", "kantor", "office", "workstation", "drawer"],
      size: [1.20, 0.65, 0.75],
      mount: "floor",
      colors: [
        { id: "oak", name: { en: "Natural Oak", id: "Kayu Oak" }, hex: "#c89d6c" },
        { id: "walnut", name: { en: "Dark Walnut", id: "Walnut Gelap" }, hex: "#6b4423" },
        { id: "white", name: { en: "Matte White", id: "Putih Matte" }, hex: "#e2e8f0" },
        { id: "graphite", name: { en: "Graphite Slate", id: "Abu Grafit" }, hex: "#334155" }
      ],
      parts: [
        // Tabletop
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0.94, h: 0.06, color: "#c89d6c", paint: true, edges: true },
        // Modesty back panel
        { shape: "box", x: -0.14, z: -0.42, w: 0.68, d: 0.05, y: 0.36, h: 0.58, color: "#c89d6c", paint: true },
        // Left steel frame leg
        { shape: "box", x: -0.46, z: 0, w: 0.05, d: 0.92, y: 0, h: 0.94, color: "#1e293b" },
        // Right 3-drawer pedestal cabinet
        { shape: "box", x: 0.32, z: 0.02, w: 0.34, d: 0.90, y: 0.04, h: 0.90, color: "#334155", edges: true },
        { shape: "box", x: 0.32, z: 0.475, w: 0.28, d: 0.02, y: 0.68, h: 0.20, color: "#475569" },
        { shape: "box", x: 0.32, z: 0.475, w: 0.28, d: 0.02, y: 0.40, h: 0.22, color: "#475569" },
        { shape: "box", x: 0.32, z: 0.475, w: 0.28, d: 0.02, y: 0.10, h: 0.26, color: "#475569" }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "rect", x: 0.32, z: 0, w: 0.34, d: 0.92 }
      ]
    },
    {
      id: "office_desk_l",
      name: { en: "L-Shaped Executive Corner Desk", id: "Meja Kerja L-Shape Eksekutif" },
      group: "table",
      room: ["office"],
      tags: ["desk", "l-shape", "corner", "executive", "director", "meja", "kantor", "office"],
      size: [1.80, 1.50, 0.75],
      mount: "floor",
      colors: [
        { id: "walnut", name: { en: "Executive Walnut", id: "Walnut Eksekutif" }, hex: "#6b4423" },
        { id: "oak", name: { en: "Natural Oak", id: "Kayu Oak" }, hex: "#c89d6c" },
        { id: "graphite", name: { en: "Graphite Black", id: "Hitam Grafit" }, hex: "#1e293b" },
        { id: "white", name: { en: "Modern White", id: "Putih Modern" }, hex: "#e2e8f0" }
      ],
      parts: [
        // Main top
        { shape: "box", x: 0, z: -0.25, w: 1, d: 0.50, y: 0.94, h: 0.06, color: "#6b4423", paint: true, edges: true },
        // Return wing top on right
        { shape: "box", x: 0.30, z: 0.25, w: 0.40, d: 0.50, y: 0.94, h: 0.06, color: "#6b4423", paint: true, edges: true },
        // Left panel leg + modesty panel
        { shape: "box", x: -0.47, z: -0.25, w: 0.05, d: 0.48, y: 0, h: 0.94, color: "#1e293b" },
        { shape: "box", x: -0.05, z: -0.48, w: 0.88, d: 0.04, y: 0.28, h: 0.66, color: "#6b4423", paint: true },
        // Corner support + side drawer cabinet under return
        { shape: "box", x: 0.47, z: -0.25, w: 0.05, d: 0.48, y: 0, h: 0.94, color: "#1e293b" },
        { shape: "box", x: 0.30, z: 0.28, w: 0.36, d: 0.42, y: 0.04, h: 0.90, color: "#334155", edges: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: -0.25, w: 1, d: 0.50, fill: true },
        { shape: "rect", x: 0.30, z: 0.25, w: 0.40, d: 0.50, fill: true }
      ]
    },
    {
      id: "office_desk_standing",
      name: { en: "Sit-Stand Electric Standing Desk", id: "Meja Kerja Standing Elektrik" },
      group: "table",
      room: ["office"],
      tags: ["standing desk", "sit stand", "electric", "ergonomic", "meja", "office"],
      size: [1.40, 0.72, 1.05],
      mount: "floor",
      electric: true,
      colors: [
        { id: "oak", name: { en: "Warm Oak", id: "Oak Hangat" }, hex: "#c89d6c" },
        { id: "white", name: { en: "Matte White", id: "Putih Matte" }, hex: "#f1f5f9" },
        { id: "charcoal", name: { en: "Charcoal", id: "Hitam Arang" }, hex: "#1e293b" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0.95, h: 0.05, color: "#c89d6c", paint: true, edges: true },
        // Dual T-frame feet & telescopic columns
        { shape: "box", x: -0.40, z: 0, w: 0.06, d: 0.88, y: 0, h: 0.04, color: "#1e293b" },
        { shape: "box", x: 0.40, z: 0, w: 0.06, d: 0.88, y: 0, h: 0.04, color: "#1e293b" },
        { shape: "box", x: -0.40, z: 0, w: 0.06, d: 0.12, y: 0.04, h: 0.91, color: "#334155" },
        { shape: "box", x: 0.40, z: 0, w: 0.06, d: 0.12, y: 0.04, h: 0.91, color: "#334155" },
        { shape: "box", x: 0, z: -0.04, w: 0.76, d: 0.08, y: 0.88, h: 0.07, color: "#1e293b" },
        // Control keypad
        { shape: "box", x: 0.34, z: 0.48, w: 0.10, d: 0.06, y: 0.92, h: 0.03, color: "#00f0ff", glow: true }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true }]
    },
    {
      id: "conference_table_8",
      name: { en: "Conference / Meeting Table (8-Seater)", id: "Meja Rapat / Meeting (8 Orang)" },
      group: "table",
      room: ["office"],
      tags: ["conference", "meeting", "boardroom", "table", "meja rapat", "office"],
      size: [2.60, 1.20, 0.75],
      mount: "floor",
      colors: [
        { id: "walnut", name: { en: "Walnut Wood", id: "Kayu Walnut" }, hex: "#6b4423" },
        { id: "oak", name: { en: "Light Oak", id: "Kayu Oak Terang" }, hex: "#c89d6c" },
        { id: "white", name: { en: "Conference White", id: "Putih Rapat" }, hex: "#e2e8f0" },
        { id: "slate", name: { en: "Slate Dark", id: "Abu Slate" }, hex: "#334155" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0.93, h: 0.07, color: "#6b4423", paint: true, edges: true },
        // Center recessed power/HDMI connectivity box
        { shape: "box", x: 0, z: 0, w: 0.24, d: 0.14, y: 0.99, h: 0.02, color: "#1e293b" },
        // Two architectural pedestal legs + stretcher beam
        { shape: "loft", x: -0.30, z: 0, w: 0.16, d: 0.62, tx: -0.30, tz: 0, tw: 0.10, td: 0.44, y: 0, h: 0.93, color: "#1e293b" },
        { shape: "loft", x: 0.30, z: 0, w: 0.16, d: 0.62, tx: 0.30, tz: 0, tw: 0.10, td: 0.44, y: 0, h: 0.93, color: "#1e293b" },
        { shape: "box", x: 0, z: 0, w: 0.60, d: 0.10, y: 0.44, h: 0.10, color: "#334155" }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "rect", x: 0, z: 0, w: 0.24, d: 0.14 }
      ]
    },
    {
      id: "conference_table_12",
      name: { en: "Boardroom Conference Table (12-Seater)", id: "Meja Rapat Besar (12 Orang)" },
      group: "table",
      room: ["office"],
      tags: ["boardroom", "conference", "meeting", "table", "large", "meja rapat", "office"],
      size: [3.80, 1.35, 0.75],
      mount: "floor",
      colors: [
        { id: "walnut", name: { en: "Walnut Wood", id: "Kayu Walnut" }, hex: "#5c3a21" },
        { id: "oak", name: { en: "Natural Oak", id: "Kayu Oak" }, hex: "#c89d6c" },
        { id: "white", name: { en: "Modern White", id: "Putih Modern" }, hex: "#e2e8f0" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0.93, h: 0.07, color: "#5c3a21", paint: true, edges: true },
        { shape: "box", x: -0.18, z: 0, w: 0.14, d: 0.12, y: 0.99, h: 0.02, color: "#1e293b" },
        { shape: "box", x: 0.18, z: 0, w: 0.14, d: 0.12, y: 0.99, h: 0.02, color: "#1e293b" },
        { shape: "box", x: -0.34, z: 0, w: 0.08, d: 0.56, y: 0, h: 0.93, color: "#1e293b" },
        { shape: "box", x: 0, z: 0, w: 0.08, d: 0.56, y: 0, h: 0.93, color: "#1e293b" },
        { shape: "box", x: 0.34, z: 0, w: 0.08, d: 0.56, y: 0, h: 0.93, color: "#1e293b" }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "rect", x: -0.18, z: 0, w: 0.14, d: 0.12 },
        { shape: "rect", x: 0.18, z: 0, w: 0.14, d: 0.12 }
      ]
    },
    {
      id: "reception_counter",
      name: { en: "Reception / Front Office Counter", id: "Meja Resepsionis / Front Desk" },
      group: "office",
      room: ["hall", "office"],
      tags: ["reception", "front desk", "counter", "lobby", "resepsionis", "office"],
      size: [2.20, 0.85, 1.12],
      mount: "floor",
      colors: [
        { id: "modern_white", name: { en: "Modern White", id: "Putih Modern" }, hex: "#f1f5f9" },
        { id: "oak_accent", name: { en: "Warm Oak", id: "Oak Hangat" }, hex: "#c89d6c" },
        { id: "dark_slate", name: { en: "Dark Slate", id: "Slate Gelap" }, hex: "#1e293b" }
      ],
      parts: [
        // Front tall facade
        { shape: "box", x: 0, z: 0.42, w: 1, d: 0.16, y: 0, h: 1, color: "#f1f5f9", paint: true, edges: true },
        // Recessed LED accent strip on front
        { shape: "box", x: 0, z: 0.505, w: 0.88, d: 0.02, y: 0.62, h: 0.04, color: "#00f0ff", glow: true },
        // Side returns
        { shape: "box", x: -0.46, z: 0, w: 0.08, d: 0.96, y: 0, h: 0.96, color: "#e2e8f0", paint: true },
        { shape: "box", x: 0.46, z: 0, w: 0.08, d: 0.96, y: 0, h: 0.96, color: "#e2e8f0", paint: true },
        // Top visitor counter ledge
        { shape: "box", x: 0, z: 0.34, w: 0.96, d: 0.34, y: 0.95, h: 0.05, color: "#334155" },
        // Inner staff desk worktop
        { shape: "box", x: 0, z: -0.10, w: 0.86, d: 0.72, y: 0.64, h: 0.05, color: "#cbd5e1" }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "line", x1: -0.45, z1: 0.25, x2: 0.45, z2: 0.25 }
      ]
    },
    {
      id: "tech_workbench",
      name: { en: "Server Technician Workbench", id: "Meja Teknisi / Workbench Server" },
      group: "office",
      room: ["office", "utility", "garage"],
      tags: ["workbench", "technician", "repair", "esd", "server", "meja teknisi", "table"],
      size: [1.60, 0.80, 1.55],
      mount: "floor",
      electric: true,
      parts: [
        // ESD Anti-static mat tabletop
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0.54, h: 0.05, color: "#0284c7", edges: true },
        // 4 heavy steel legs
        { shape: "box", x: -0.46, z: -0.44, w: 0.06, d: 0.08, y: 0, h: 0.54, color: "#334155" },
        { shape: "box", x: 0.46, z: -0.44, w: 0.06, d: 0.08, y: 0, h: 0.54, color: "#334155" },
        { shape: "box", x: -0.46, z: 0.44, w: 0.06, d: 0.08, y: 0, h: 0.54, color: "#334155" },
        { shape: "box", x: 0.46, z: 0.44, w: 0.06, d: 0.08, y: 0, h: 0.54, color: "#334155" },
        // Lower storage shelf
        { shape: "box", x: 0, z: 0, w: 0.92, d: 0.86, y: 0.14, h: 0.03, color: "#475569" },
        // Rear uprights + overhead shelf + LED task bar
        { shape: "box", x: -0.46, z: -0.44, w: 0.05, d: 0.08, y: 0.59, h: 0.41, color: "#334155" },
        { shape: "box", x: 0.46, z: -0.44, w: 0.05, d: 0.08, y: 0.59, h: 0.41, color: "#334155" },
        { shape: "box", x: 0, z: -0.34, w: 0.96, d: 0.30, y: 0.86, h: 0.04, color: "#64748b" },
        { shape: "box", x: 0, z: -0.30, w: 0.82, d: 0.06, y: 0.84, h: 0.02, color: "#f8fafc", glow: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "line", x1: -0.45, z1: -0.3, x2: 0.45, z2: -0.3 }
      ]
    },
    {
      id: "chair_ergonomic",
      name: { en: "Ergonomic Mesh Office Chair", id: "Kursi Kantor Ergonomis Mesh" },
      group: "seating",
      room: ["office"],
      tags: ["chair", "ergonomic", "mesh", "swivel", "kursi", "kantor", "office"],
      size: [0.64, 0.64, 1.22],
      mount: "floor",
      colors: [
        { id: "mesh_black", name: { en: "Charcoal Mesh", id: "Hitam Mesh" }, hex: "#1e293b" },
        { id: "mesh_grey", name: { en: "Cool Grey", id: "Abu Terang" }, hex: "#64748b" },
        { id: "mesh_blue", name: { en: "Cobalt Blue", id: "Biru Kobalt" }, hex: "#2563eb" }
      ],
      parts: [
        // 5-star caster base + gas lift
        { shape: "cyl", x: 0, z: 0, w: 0.86, d: 0.86, y: 0.04, h: 0.04, color: "#334155" },
        { shape: "cyl", x: 0, z: 0, w: 0.12, d: 0.12, y: 0.06, h: 0.30, color: "#64748b" },
        // Seat cushion
        { shape: "box", x: 0, z: 0.04, w: 0.78, d: 0.74, y: 0.36, h: 0.08, color: "#1e293b", paint: true, edges: true },
        // Armrests
        { shape: "box", x: -0.42, z: 0.02, w: 0.10, d: 0.46, y: 0.54, h: 0.05, color: "#334155" },
        { shape: "box", x: 0.42, z: 0.02, w: 0.10, d: 0.46, y: 0.54, h: 0.05, color: "#334155" },
        { shape: "box", x: -0.42, z: -0.06, w: 0.06, d: 0.08, y: 0.40, h: 0.16, color: "#475569" },
        { shape: "box", x: 0.42, z: -0.06, w: 0.06, d: 0.08, y: 0.40, h: 0.16, color: "#475569" },
        // Contoured mesh backrest + headrest
        { shape: "loft", x: 0, z: -0.30, w: 0.72, d: 0.09, tx: 0, tz: -0.36, tw: 0.66, td: 0.08, y: 0.42, h: 0.44, color: "#1e293b", paint: true, edges: true },
        { shape: "box", x: 0, z: -0.35, w: 0.44, d: 0.09, y: 0.88, h: 0.11, color: "#334155", paint: true }
      ],
      symbol: [
        { shape: "circle", x: 0, z: 0, r: 0.40 },
        { shape: "rect", x: 0, z: -0.30, w: 0.70, d: 0.16, fill: true }
      ]
    },
    {
      id: "chair_executive",
      name: { en: "Executive Leather Office Chair", id: "Kursi Direktur / Eksekutif Kulit" },
      group: "seating",
      room: ["office"],
      tags: ["chair", "executive", "director", "boss", "leather", "kursi direktur", "office"],
      size: [0.70, 0.70, 1.26],
      mount: "floor",
      colors: [
        { id: "black_leather", name: { en: "Black Leather", id: "Kulit Hitam" }, hex: "#0f172a" },
        { id: "cognac", name: { en: "Cognac Brown", id: "Cokelat Kulit" }, hex: "#7c2d12" },
        { id: "cream_leather", name: { en: "Ivory Cream", id: "Krem Gading" }, hex: "#e7e5e4" }
      ],
      parts: [
        { shape: "cyl", x: 0, z: 0, w: 0.90, d: 0.90, y: 0.04, h: 0.04, color: "#94a3b8" },
        { shape: "cyl", x: 0, z: 0, w: 0.12, d: 0.12, y: 0.06, h: 0.30, color: "#cbd5e1" },
        { shape: "box", x: 0, z: 0.05, w: 0.82, d: 0.78, y: 0.36, h: 0.11, color: "#0f172a", paint: true, edges: true },
        { shape: "box", x: -0.44, z: 0.02, w: 0.12, d: 0.54, y: 0.54, h: 0.07, color: "#0f172a", paint: true },
        { shape: "box", x: 0.44, z: 0.02, w: 0.12, d: 0.54, y: 0.54, h: 0.07, color: "#0f172a", paint: true },
        { shape: "loft", x: 0, z: -0.28, w: 0.78, d: 0.16, tx: 0, tz: -0.36, tw: 0.70, td: 0.14, y: 0.44, h: 0.56, color: "#0f172a", paint: true, edges: true }
      ],
      symbol: [
        { shape: "circle", x: 0, z: 0, r: 0.42 },
        { shape: "rect", x: 0, z: -0.28, w: 0.76, d: 0.22, fill: true }
      ]
    },
    {
      id: "chair_meeting",
      name: { en: "Meeting / Conference Chair", id: "Kursi Rapat / Meeting" },
      group: "seating",
      room: ["office"],
      tags: ["chair", "meeting", "conference", "visitor", "guest", "kursi rapat", "office"],
      size: [0.56, 0.56, 0.88],
      mount: "floor",
      colors: [
        { id: "dark_grey", name: { en: "Slate Fabric", id: "Kain Abu Gelap" }, hex: "#334155" },
        { id: "navy", name: { en: "Navy Blue", id: "Biru Dongker" }, hex: "#1d4ed8" },
        { id: "black", name: { en: "Black Leather", id: "Hitam" }, hex: "#0f172a" }
      ],
      parts: [
        // Cantilever chrome sled frame
        { shape: "box", x: -0.38, z: 0, w: 0.06, d: 0.86, y: 0, h: 0.04, color: "#cbd5e1" },
        { shape: "box", x: 0.38, z: 0, w: 0.06, d: 0.86, y: 0, h: 0.04, color: "#cbd5e1" },
        { shape: "box", x: -0.38, z: 0.38, w: 0.06, d: 0.06, y: 0.04, h: 0.44, color: "#cbd5e1" },
        { shape: "box", x: 0.38, z: 0.38, w: 0.06, d: 0.06, y: 0.04, h: 0.44, color: "#cbd5e1" },
        { shape: "box", x: 0, z: 0.04, w: 0.82, d: 0.78, y: 0.46, h: 0.09, color: "#334155", paint: true, edges: true },
        { shape: "box", x: 0, z: -0.34, w: 0.80, d: 0.10, y: 0.54, h: 0.46, color: "#334155", paint: true, edges: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0.04, w: 0.82, d: 0.78 },
        { shape: "rect", x: 0, z: -0.34, w: 0.80, d: 0.14, fill: true }
      ]
    },
    {
      id: "lobby_bench_3",
      name: { en: "Lobby Waiting Bench (3-Seater)", id: "Kursi Tunggu Lobby (3 Dudukan)" },
      group: "seating",
      room: ["hall", "office"],
      tags: ["bench", "waiting", "lobby", "guest", "kursi tunggu", "office"],
      size: [1.80, 0.62, 0.80],
      mount: "floor",
      parts: [
        // Stainless beam & legs
        { shape: "box", x: 0, z: 0, w: 0.94, d: 0.14, y: 0.36, h: 0.08, color: "#64748b" },
        { shape: "box", x: -0.42, z: 0, w: 0.06, d: 0.86, y: 0, h: 0.42, color: "#cbd5e1" },
        { shape: "box", x: 0.42, z: 0, w: 0.06, d: 0.86, y: 0, h: 0.42, color: "#cbd5e1" },
        // 3 seats + backrests
        { shape: "box", x: -0.32, z: 0.06, w: 0.28, d: 0.66, y: 0.44, h: 0.08, color: "#334155", edges: true },
        { shape: "box", x: 0, z: 0.06, w: 0.28, d: 0.66, y: 0.44, h: 0.08, color: "#334155", edges: true },
        { shape: "box", x: 0.32, z: 0.06, w: 0.28, d: 0.66, y: 0.44, h: 0.08, color: "#334155", edges: true },
        { shape: "box", x: -0.32, z: -0.30, w: 0.28, d: 0.10, y: 0.52, h: 0.48, color: "#475569", edges: true },
        { shape: "box", x: 0, z: -0.30, w: 0.28, d: 0.10, y: 0.52, h: 0.48, color: "#475569", edges: true },
        { shape: "box", x: 0.32, z: -0.30, w: 0.28, d: 0.10, y: 0.52, h: 0.48, color: "#475569", edges: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 0.9, fill: true },
        { shape: "line", x1: -0.16, z1: -0.4, x2: -0.16, z2: 0.4 },
        { shape: "line", x1: 0.16, z1: -0.4, x2: 0.16, z2: 0.4 }
      ]
    },
    {
      id: "office_sofa_3",
      name: { en: "Office Lounge Sofa (3-Seater)", id: "Sofa Tamu Kantor (3 Dudukan)" },
      group: "sofa",
      room: ["hall", "office", "living"],
      tags: ["sofa", "lounge", "guest", "lobby", "tamu", "office"],
      size: [2.10, 0.86, 0.80],
      mount: "floor",
      colors: [
        { id: "slate_fabric", name: { en: "Slate Grey", id: "Abu Slate" }, hex: "#475569" },
        { id: "espresso", name: { en: "Espresso Leather", id: "Kulit Espresso" }, hex: "#3f2718" },
        { id: "navy", name: { en: "Corporate Navy", id: "Biru Korporat" }, hex: "#1e3a8a" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0.04, w: 0.96, d: 0.88, y: 0.14, h: 0.34, color: "#475569", paint: true, edges: true },
        { shape: "box", x: 0, z: -0.34, w: 0.96, d: 0.22, y: 0.44, h: 0.56, color: "#475569", paint: true, edges: true },
        { shape: "box", x: -0.44, z: 0.02, w: 0.12, d: 0.90, y: 0.14, h: 0.62, color: "#334155", paint: true },
        { shape: "box", x: 0.44, z: 0.02, w: 0.12, d: 0.90, y: 0.14, h: 0.62, color: "#334155", paint: true },
        { shape: "cyl", x: -0.42, z: -0.36, w: 0.04, d: 0.04, y: 0, h: 0.14, color: "#cbd5e1" },
        { shape: "cyl", x: 0.42, z: -0.36, w: 0.04, d: 0.04, y: 0, h: 0.14, color: "#cbd5e1" },
        { shape: "cyl", x: -0.42, z: 0.38, w: 0.04, d: 0.04, y: 0, h: 0.14, color: "#cbd5e1" },
        { shape: "cyl", x: 0.42, z: 0.38, w: 0.04, d: 0.04, y: 0, h: 0.14, color: "#cbd5e1" }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 0.92, fill: true },
        { shape: "line", x1: -0.42, z1: -0.22, x2: 0.42, z2: -0.22 }
      ]
    },
    {
      id: "server_stool",
      name: { en: "High Technician / Counter Stool", id: "Kursi Tinggi Teknisi / Stool" },
      group: "seating",
      room: ["office", "utility"],
      tags: ["stool", "chair", "high", "technician", "lab", "kursi", "office"],
      size: [0.44, 0.44, 0.78],
      mount: "floor",
      parts: [
        { shape: "cyl", x: 0, z: 0, w: 0.88, d: 0.88, y: 0, h: 0.05, color: "#64748b" },
        { shape: "cyl", x: 0, z: 0, w: 0.14, d: 0.14, y: 0.05, h: 0.82, color: "#cbd5e1" },
        { shape: "cyl", x: 0, z: 0, w: 0.72, d: 0.72, y: 0.32, h: 0.04, color: "#94a3b8" },
        { shape: "cyl", x: 0, z: 0, w: 0.84, d: 0.84, y: 0.87, h: 0.13, color: "#1e293b", edges: true }
      ],
      symbol: [{ shape: "circle", x: 0, z: 0, r: 0.42 }]
    },
    // ── Additional Office Workstations, Tables & Seating ─────────────────────
    {
      id: "cubicle_cluster_4",
      name: { en: "4-Person Office Cubicle Cluster Desk", id: "Meja Kubikel Kantor (4 Orang)" },
      group: "table",
      room: ["office"],
      tags: ["cubicle", "cluster", "workstation", "4 person", "bench", "desk", "meja kubikel", "office"],
      size: [2.40, 1.35, 1.25],
      mount: "floor",
      colors: [
        { id: "oak_grey", name: { en: "Oak & Acoustic Grey", id: "Oak & Abu Akustik" }, hex: "#c89d6c" },
        { id: "white_blue", name: { en: "White & Slate", id: "Putih & Slate" }, hex: "#e2e8f0" },
        { id: "walnut", name: { en: "Walnut", id: "Walnut" }, hex: "#6b4423" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0.58, h: 0.04, color: "#c89d6c", paint: true, edges: true },
        { shape: "box", x: -0.48, z: 0, w: 0.03, d: 0.94, y: 0, h: 0.58, color: "#1e293b" },
        { shape: "box", x: 0, z: 0, w: 0.03, d: 0.94, y: 0, h: 0.58, color: "#1e293b" },
        { shape: "box", x: 0.48, z: 0, w: 0.03, d: 0.94, y: 0, h: 0.58, color: "#1e293b" },
        { shape: "box", x: 0, z: 0, w: 0.98, d: 0.04, y: 0.62, h: 0.36, color: "#475569", edges: true },
        { shape: "box", x: 0, z: 0, w: 0.025, d: 0.96, y: 0.62, h: 0.36, color: "#475569", edges: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "line", x1: -0.5, z1: 0, x2: 0.5, z2: 0 },
        { shape: "line", x1: 0, z1: -0.5, x2: 0, z2: 0.5 }
      ]
    },
    {
      id: "meeting_pod_phone",
      name: { en: "Acoustic Office Phone / Meeting Pod", id: "Booth Telepon / Meeting Pod Kedap Suara" },
      group: "office",
      room: ["office", "hall"],
      tags: ["pod", "booth", "phone booth", "acoustic", "meeting pod", "soundproof", "office"],
      size: [1.15, 1.15, 2.25],
      mount: "floor",
      electric: true,
      colors: [
        { id: "charcoal_pod", name: { en: "Charcoal Acoustic", id: "Abu Gelap Akustik" }, hex: "#334155" },
        { id: "white_pod", name: { en: "Nordic White", id: "Putih Nordik" }, hex: "#f1f5f9" },
        { id: "navy_pod", name: { en: "Navy Acoustic", id: "Biru Dongker" }, hex: "#1e3a8a" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 0.04, color: "#1e293b" },
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0.95, h: 0.05, color: "#334155", paint: true, edges: true },
        { shape: "box", x: 0, z: -0.46, w: 1, d: 0.08, y: 0.04, h: 0.91, color: "#334155", paint: true, edges: true },
        { shape: "box", x: -0.46, z: 0, w: 0.08, d: 0.92, y: 0.04, h: 0.91, color: "#334155", paint: true, edges: true },
        { shape: "box", x: 0.46, z: 0, w: 0.08, d: 0.92, y: 0.04, h: 0.91, color: "#334155", paint: true, edges: true },
        { shape: "box", x: 0, z: 0.47, w: 0.84, d: 0.03, y: 0.04, h: 0.90, color: "#bae6fd" },
        { shape: "box", x: 0, z: -0.26, w: 0.82, d: 0.34, y: 0.44, h: 0.03, color: "#c89d6c" },
        { shape: "box", x: 0, z: 0, w: 0.46, d: 0.46, y: 0.93, h: 0.02, color: "#f8fafc", glow: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "rect", x: 0, z: -0.26, w: 0.78, d: 0.30 }
      ]
    },
    {
      id: "round_meeting_table",
      name: { en: "Round Huddle / Discussion Table (4-Seater)", id: "Meja Diskusi Bulat (4 Orang)" },
      group: "table",
      room: ["office", "hall", "dining"],
      tags: ["round table", "huddle", "meeting", "discussion", "meja bulat", "meja diskusi", "office"],
      size: [1.15, 1.15, 0.75],
      mount: "floor",
      colors: [
        { id: "oak", name: { en: "Natural Oak", id: "Kayu Oak" }, hex: "#c89d6c" },
        { id: "white", name: { en: "Matte White", id: "Putih Matte" }, hex: "#f1f5f9" },
        { id: "walnut", name: { en: "Dark Walnut", id: "Walnut Gelap" }, hex: "#6b4423" }
      ],
      parts: [
        { shape: "cyl", x: 0, z: 0, w: 0.50, d: 0.50, y: 0, h: 0.04, color: "#94a3b8" },
        { shape: "cyl", x: 0, z: 0, w: 0.12, d: 0.12, y: 0.04, h: 0.90, color: "#cbd5e1" },
        { shape: "cyl", x: 0, z: 0, w: 1, d: 1, y: 0.94, h: 0.06, color: "#c89d6c", paint: true, edges: true }
      ],
      symbol: [{ shape: "circle", x: 0, z: 0, r: 0.48 }]
    },
    {
      id: "coffee_table_office",
      name: { en: "Office Lounge Coffee Table", id: "Meja Tamu / Coffee Table Kantor" },
      group: "table",
      room: ["hall", "office", "living"],
      tags: ["coffee table", "lounge", "lobby", "guest", "meja tamu", "office"],
      size: [1.20, 0.65, 0.44],
      mount: "floor",
      colors: [
        { id: "walnut", name: { en: "Walnut", id: "Walnut" }, hex: "#6b4423" },
        { id: "oak", name: { en: "Oak", id: "Oak" }, hex: "#c89d6c" },
        { id: "dark_glass", name: { en: "Smoked Glass", id: "Kaca Gelap" }, hex: "#334155" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0.90, h: 0.10, color: "#6b4423", paint: true, edges: true },
        { shape: "box", x: 0, z: 0, w: 0.88, d: 0.84, y: 0.28, h: 0.06, color: "#475569" },
        { shape: "box", x: -0.45, z: -0.44, w: 0.05, d: 0.08, y: 0, h: 0.90, color: "#1e293b" },
        { shape: "box", x: 0.45, z: -0.44, w: 0.05, d: 0.08, y: 0, h: 0.90, color: "#1e293b" },
        { shape: "box", x: -0.45, z: 0.44, w: 0.05, d: 0.08, y: 0, h: 0.90, color: "#1e293b" },
        { shape: "box", x: 0.45, z: 0.44, w: 0.05, d: 0.08, y: 0, h: 0.90, color: "#1e293b" }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true }]
    },
    {
      id: "chair_gaming_noc",
      name: { en: "NOC 24/7 Operator High-Back Chair", id: "Kursi Operator NOC 24/7" },
      group: "seating",
      room: ["office"],
      tags: ["chair", "operator", "noc", "gaming", "racing", "ergonomic", "kursi operator", "office"],
      size: [0.68, 0.68, 1.32],
      mount: "floor",
      colors: [
        { id: "cyan_accent", name: { en: "Black & Cyan", id: "Hitam & Sian" }, hex: "#06b6d4" },
        { id: "red_accent", name: { en: "Black & Red", id: "Hitam & Merah" }, hex: "#ef4444" },
        { id: "stealth", name: { en: "Stealth Black", id: "Hitam Stealth" }, hex: "#1e293b" }
      ],
      parts: [
        { shape: "cyl", x: 0, z: 0, w: 0.90, d: 0.90, y: 0.04, h: 0.04, color: "#1e293b" },
        { shape: "cyl", x: 0, z: 0, w: 0.12, d: 0.12, y: 0.06, h: 0.28, color: "#475569" },
        { shape: "box", x: 0, z: 0.04, w: 0.80, d: 0.78, y: 0.34, h: 0.10, color: "#0f172a", edges: true },
        { shape: "box", x: -0.44, z: 0.02, w: 0.10, d: 0.50, y: 0.52, h: 0.05, color: "#334155" },
        { shape: "box", x: 0.44, z: 0.02, w: 0.10, d: 0.50, y: 0.52, h: 0.05, color: "#334155" },
        { shape: "loft", x: 0, z: -0.28, w: 0.76, d: 0.14, tx: 0, tz: -0.36, tw: 0.56, td: 0.12, y: 0.42, h: 0.58, color: "#0f172a", edges: true },
        { shape: "box", x: -0.34, z: -0.28, w: 0.08, d: 0.14, y: 0.48, h: 0.42, color: "#06b6d4", paint: true },
        { shape: "box", x: 0.34, z: -0.28, w: 0.08, d: 0.14, y: 0.48, h: 0.42, color: "#06b6d4", paint: true }
      ],
      symbol: [
        { shape: "circle", x: 0, z: 0, r: 0.42 },
        { shape: "rect", x: 0, z: -0.28, w: 0.74, d: 0.20, fill: true }
      ]
    },
    {
      id: "office_sofa_1",
      name: { en: "Office Lounge Armchair (1-Seater)", id: "Sofa Single Tamu Kantor (1 Dudukan)" },
      group: "sofa",
      room: ["hall", "office", "living"],
      tags: ["sofa", "armchair", "single", "lounge", "guest", "tamu", "office"],
      size: [0.86, 0.84, 0.80],
      mount: "floor",
      colors: [
        { id: "slate_fabric", name: { en: "Slate Grey", id: "Abu Slate" }, hex: "#475569" },
        { id: "espresso", name: { en: "Espresso Leather", id: "Kulit Espresso" }, hex: "#3f2718" },
        { id: "navy", name: { en: "Corporate Navy", id: "Biru Korporat" }, hex: "#1e3a8a" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0.04, w: 0.94, d: 0.88, y: 0.14, h: 0.34, color: "#475569", paint: true, edges: true },
        { shape: "box", x: 0, z: -0.34, w: 0.94, d: 0.22, y: 0.44, h: 0.56, color: "#475569", paint: true, edges: true },
        { shape: "box", x: -0.42, z: 0.02, w: 0.16, d: 0.90, y: 0.14, h: 0.62, color: "#334155", paint: true },
        { shape: "box", x: 0.42, z: 0.02, w: 0.16, d: 0.90, y: 0.14, h: 0.62, color: "#334155", paint: true }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 0.94, d: 0.92, fill: true }]
    },
    {
      id: "office_sofa_2",
      name: { en: "Office Lounge Sofa (2-Seater)", id: "Sofa Tamu Kantor (2 Dudukan)" },
      group: "sofa",
      room: ["hall", "office", "living"],
      tags: ["sofa", "loveseat", "2 seater", "lounge", "guest", "tamu", "office"],
      size: [1.54, 0.84, 0.80],
      mount: "floor",
      colors: [
        { id: "slate_fabric", name: { en: "Slate Grey", id: "Abu Slate" }, hex: "#475569" },
        { id: "espresso", name: { en: "Espresso Leather", id: "Kulit Espresso" }, hex: "#3f2718" },
        { id: "navy", name: { en: "Corporate Navy", id: "Biru Korporat" }, hex: "#1e3a8a" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0.04, w: 0.96, d: 0.88, y: 0.14, h: 0.34, color: "#475569", paint: true, edges: true },
        { shape: "box", x: 0, z: -0.34, w: 0.96, d: 0.22, y: 0.44, h: 0.56, color: "#475569", paint: true, edges: true },
        { shape: "box", x: -0.44, z: 0.02, w: 0.14, d: 0.90, y: 0.14, h: 0.62, color: "#334155", paint: true },
        { shape: "box", x: 0.44, z: 0.02, w: 0.14, d: 0.90, y: 0.14, h: 0.62, color: "#334155", paint: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 0.92, fill: true },
        { shape: "line", x1: 0, z1: -0.22, x2: 0, z2: 0.42 }
      ]
    }
  ]
};

export const OFFICE_STORAGE_EXTRAS_PACK = {
  format: "fp3dpack",
  version: 1,
  id: "office.storage_extras",
  name: "Office Storage, Partitions & Pantry",
  publisher: "Server_Monits",
  builtin: true,
  items: [
    {
      id: "filing_cabinet_4",
      name: { en: "4-Drawer Steel Filing Cabinet", id: "Lemari Arsip Besi 4 Laci" },
      group: "storage",
      room: ["office"],
      tags: ["filing", "cabinet", "arsip", "lemari", "drawer", "storage", "office"],
      size: [0.48, 0.62, 1.32],
      mount: "floor",
      colors: [
        { id: "office_grey", name: { en: "Office Grey", id: "Abu Kantor" }, hex: "#94a3b8" },
        { id: "matte_black", name: { en: "Matte Black", id: "Hitam Matte" }, hex: "#1e293b" },
        { id: "white", name: { en: "Clean White", id: "Putih Bersih" }, hex: "#e2e8f0" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 1, color: "#94a3b8", paint: true, edges: true },
        { shape: "box", x: 0, z: 0.505, w: 0.86, d: 0.02, y: 0.76, h: 0.20, color: "#64748b" },
        { shape: "box", x: 0, z: 0.505, w: 0.86, d: 0.02, y: 0.52, h: 0.20, color: "#64748b" },
        { shape: "box", x: 0, z: 0.505, w: 0.86, d: 0.02, y: 0.28, h: 0.20, color: "#64748b" },
        { shape: "box", x: 0, z: 0.505, w: 0.86, d: 0.02, y: 0.04, h: 0.20, color: "#64748b" }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "line", x1: -0.35, z1: 0.4, x2: 0.35, z2: 0.4 }
      ]
    },
    {
      id: "office_cupboard",
      name: { en: "Tall Office Storage Cupboard", id: "Lemari Arsip Tinggi (Kaca/Besi)" },
      group: "storage",
      room: ["office"],
      tags: ["cupboard", "cabinet", "bookshelf", "storage", "lemari", "arsip", "office"],
      size: [0.90, 0.45, 1.85],
      mount: "floor",
      colors: [
        { id: "light_grey", name: { en: "Steel Grey", id: "Abu Baja" }, hex: "#cbd5e1" },
        { id: "oak", name: { en: "Oak Wood", id: "Kayu Oak" }, hex: "#c89d6c" },
        { id: "charcoal", name: { en: "Charcoal", id: "Abu Gelap" }, hex: "#334155" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 1, color: "#cbd5e1", paint: true, edges: true },
        // Upper glass display panels
        { shape: "box", x: -0.23, z: 0.49, w: 0.42, d: 0.03, y: 0.46, h: 0.48, color: "#38bdf8" },
        { shape: "box", x: 0.23, z: 0.49, w: 0.42, d: 0.03, y: 0.46, h: 0.48, color: "#38bdf8" },
        // Lower solid doors
        { shape: "box", x: -0.23, z: 0.49, w: 0.44, d: 0.03, y: 0.04, h: 0.38, color: "#94a3b8" },
        { shape: "box", x: 0.23, z: 0.49, w: 0.44, d: 0.03, y: 0.04, h: 0.38, color: "#94a3b8" }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true }]
    },
    {
      id: "locker_cabinet",
      name: { en: "Employee Locker Cabinet (6-Door)", id: "Loker Karyawan (6 Pintu)" },
      group: "storage",
      room: ["office", "hall"],
      tags: ["locker", "loker", "cabinet", "employee", "storage", "office"],
      size: [0.90, 0.45, 1.85],
      mount: "floor",
      colors: [
        { id: "steel_blue", name: { en: "Steel Blue", id: "Biru Baja" }, hex: "#3b82f6" },
        { id: "office_grey", name: { en: "Office Grey", id: "Abu Kantor" }, hex: "#94a3b8" },
        { id: "dark_slate", name: { en: "Dark Slate", id: "Hitam Slate" }, hex: "#334155" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 1, color: "#64748b", edges: true },
        { shape: "box", x: -0.32, z: 0.50, w: 0.29, d: 0.03, y: 0.51, h: 0.45, color: "#3b82f6", paint: true, edges: true },
        { shape: "box", x: 0, z: 0.50, w: 0.29, d: 0.03, y: 0.51, h: 0.45, color: "#3b82f6", paint: true, edges: true },
        { shape: "box", x: 0.32, z: 0.50, w: 0.29, d: 0.03, y: 0.51, h: 0.45, color: "#3b82f6", paint: true, edges: true },
        { shape: "box", x: -0.32, z: 0.50, w: 0.29, d: 0.03, y: 0.04, h: 0.45, color: "#3b82f6", paint: true, edges: true },
        { shape: "box", x: 0, z: 0.50, w: 0.29, d: 0.03, y: 0.04, h: 0.45, color: "#3b82f6", paint: true, edges: true },
        { shape: "box", x: 0.32, z: 0.50, w: 0.29, d: 0.03, y: 0.04, h: 0.45, color: "#3b82f6", paint: true, edges: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "line", x1: -0.17, z1: -0.45, x2: -0.17, z2: 0.45 },
        { shape: "line", x1: 0.17, z1: -0.45, x2: 0.17, z2: 0.45 }
      ]
    },
    {
      id: "cubicle_partition",
      name: { en: "Office Cubicle Partition / Divider", id: "Partisi Kubikel Kantor" },
      group: "architecture",
      room: ["office"],
      tags: ["partition", "cubicle", "divider", "screen", "partisi", "kubikel", "office"],
      size: [1.40, 0.06, 1.35],
      mount: "floor",
      stretch: true,
      colors: [
        { id: "fabric_grey", name: { en: "Acoustic Grey", id: "Abu Akustik" }, hex: "#64748b" },
        { id: "fabric_blue", name: { en: "Ocean Blue", id: "Biru Laut" }, hex: "#2563eb" },
        { id: "fabric_teal", name: { en: "Teal Green", id: "Hijau Toska" }, hex: "#0d9488" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 0.76, color: "#64748b", paint: true, edges: true },
        { shape: "box", x: 0, z: 0, w: 0.96, d: 0.50, y: 0.76, h: 0.21, color: "#bae6fd" },
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0.97, h: 0.03, color: "#94a3b8" }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true }]
    },
    {
      id: "whiteboard_stand",
      name: { en: "Rolling Office Whiteboard", id: "Papan Tulis Whiteboard Beroda" },
      group: "office",
      room: ["office"],
      tags: ["whiteboard", "board", "papan tulis", "meeting", "standing", "office"],
      size: [1.50, 0.55, 1.85],
      mount: "floor",
      parts: [
        { shape: "box", x: -0.46, z: 0, w: 0.04, d: 0.94, y: 0.02, h: 0.03, color: "#475569" },
        { shape: "box", x: 0.46, z: 0, w: 0.04, d: 0.94, y: 0.02, h: 0.03, color: "#475569" },
        { shape: "box", x: -0.46, z: 0, w: 0.04, d: 0.08, y: 0.05, h: 0.90, color: "#64748b" },
        { shape: "box", x: 0.46, z: 0, w: 0.04, d: 0.08, y: 0.05, h: 0.90, color: "#64748b" },
        { shape: "box", x: 0, z: 0, w: 0.92, d: 0.08, y: 0.40, h: 0.56, color: "#f8fafc", edges: true },
        { shape: "box", x: 0, z: 0.08, w: 0.76, d: 0.14, y: 0.38, h: 0.03, color: "#94a3b8" }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 0.25, fill: true }]
    },
    {
      id: "whiteboard_wall",
      name: { en: "Wall-Mounted Glass Whiteboard", id: "Whiteboard Kaca Dinding" },
      group: "office",
      room: ["office"],
      tags: ["whiteboard", "glass board", "papan tulis", "meeting", "wall", "office"],
      size: [1.80, 0.04, 1.10],
      mount: "wall",
      wall_y: 1.45,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 0.65, y: 0.05, h: 0.95, color: "#f8fafc", edges: "glow" },
        { shape: "box", x: 0, z: 0.35, w: 0.85, d: 0.50, y: 0, h: 0.05, color: "#94a3b8" }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true }]
    },
    {
      id: "water_dispenser",
      name: { en: "Office Water Dispenser (Hot/Cold)", id: "Dispenser Air Minum Galon" },
      group: "appliance",
      room: ["office", "kitchen", "hall"],
      tags: ["dispenser", "water", "cooler", "galon", "pantry", "office"],
      size: [0.34, 0.34, 1.28],
      mount: "floor",
      electric: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 0.70, color: "#f1f5f9", edges: true },
        { shape: "box", x: 0, z: 0.44, w: 0.74, d: 0.16, y: 0.42, h: 0.20, color: "#1e293b" },
        { shape: "box", x: -0.16, z: 0.49, w: 0.10, d: 0.08, y: 0.56, h: 0.06, color: "#ef4444" },
        { shape: "box", x: 0.16, z: 0.49, w: 0.10, d: 0.08, y: 0.56, h: 0.06, color: "#38bdf8" },
        // Top water gallon bottle
        { shape: "cyl", x: 0, z: 0, w: 0.76, d: 0.76, y: 0.70, h: 0.30, color: "#38bdf8", glow: true }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "circle", x: 0, z: 0, r: 0.34 }
      ]
    },
    {
      id: "pantry_coffee_bar",
      name: { en: "Office Pantry & Coffee Station", id: "Meja Pantry & Mesin Kopi" },
      group: "kitchen",
      room: ["office", "kitchen"],
      tags: ["pantry", "coffee", "espresso", "counter", "kitchen", "kopi", "office"],
      size: [1.40, 0.62, 1.32],
      mount: "floor",
      electric: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 0.96, y: 0, h: 0.66, color: "#475569", edges: true },
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0.66, h: 0.04, color: "#c89d6c" },
        // Coffee machine on counter
        { shape: "box", x: -0.26, z: -0.06, w: 0.26, d: 0.52, y: 0.70, h: 0.28, color: "#1e293b", edges: true },
        { shape: "box", x: -0.26, z: 0.21, w: 0.14, d: 0.04, y: 0.88, h: 0.06, color: "#f59e0b", glow: true },
        // Small sink basin on right
        { shape: "box", x: 0.26, z: 0, w: 0.32, d: 0.56, y: 0.69, h: 0.03, color: "#94a3b8" }
      ],
      symbol: [
        { shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true },
        { shape: "rect", x: 0.26, z: 0, w: 0.30, d: 0.52 }
      ]
    },
    {
      id: "office_plant_tall",
      name: { en: "Office Potted Plant / Planter", id: "Tanaman Hias Kantor (Pot)" },
      group: "plant",
      room: ["office", "hall", "living"],
      tags: ["plant", "tanaman", "pot", "greenery", "deco", "office"],
      size: [0.46, 0.46, 1.48],
      mount: "floor",
      parts: [
        { shape: "loft", x: 0, z: 0, w: 0.60, d: 0.60, tx: 0, tz: 0, tw: 0.84, td: 0.84, y: 0, h: 0.34, color: "#e2e8f0", edges: true },
        { shape: "cyl", x: 0, z: 0, w: 0.14, d: 0.14, y: 0.30, h: 0.34, color: "#78350f" },
        { shape: "loft", x: 0, z: 0, w: 0.96, d: 0.96, tx: 0, tz: 0, tw: 0.42, td: 0.42, y: 0.48, h: 0.32, color: "#15803d" },
        { shape: "loft", x: 0, z: 0, w: 0.74, d: 0.74, tx: 0, tz: 0, tw: 0.20, td: 0.20, y: 0.72, h: 0.28, color: "#22c55e" }
      ],
      symbol: [{ shape: "circle", x: 0, z: 0, r: 0.46 }]
    },
    {
      id: "paper_shredder",
      name: { en: "Office Paper Shredder / Bin", id: "Mesin Penghancur Kertas / Bin" },
      group: "office",
      room: ["office"],
      tags: ["shredder", "trash", "bin", "waste", "sampah", "office"],
      size: [0.38, 0.30, 0.62],
      mount: "floor",
      electric: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 0.96, d: 0.96, y: 0, h: 0.84, color: "#1e293b", edges: true },
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0.84, h: 0.16, color: "#334155", edges: true },
        { shape: "box", x: 0, z: 0, w: 0.68, d: 0.10, y: 0.99, h: 0.02, color: "#0f172a" },
        { shape: "box", x: 0.32, z: 0.48, w: 0.12, d: 0.04, y: 0.90, h: 0.04, color: "#22c55e", glow: true }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true }]
    },
    // ── Additional Office Storage, Security, Lobby & Pantry Essentials ───────
    {
      id: "safe_box_office",
      name: { en: "Fireproof Office Safe (Vault / Brankas)", id: "Brankas Besi Tahan Api Kantor" },
      group: "storage",
      room: ["office", "utility"],
      tags: ["safe", "vault", "brankas", "fireproof", "security", "storage", "office"],
      size: [0.58, 0.56, 0.84],
      mount: "floor",
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 1, color: "#334155", edges: true },
        { shape: "box", x: 0, z: 0.505, w: 0.86, d: 0.04, y: 0.06, h: 0.88, color: "#1e293b", edges: true },
        { shape: "cyl", axis: "z", x: 0.14, z: 0.535, w: 0.24, d: 0.06, y: 0.46, h: 0.18, color: "#cbd5e1" },
        { shape: "box", x: -0.18, z: 0.53, w: 0.24, d: 0.03, y: 0.60, h: 0.18, color: "#0f172a" },
        { shape: "box", x: -0.18, z: 0.545, w: 0.14, d: 0.01, y: 0.68, h: 0.05, color: "#22c55e", glow: true }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true }]
    },
    {
      id: "bookshelf_office",
      name: { en: "5-Tier Open Office Bookshelf / Binder Rack", id: "Rak Buku / Ordneer Kantor 5 Tingkat" },
      group: "storage",
      room: ["office"],
      tags: ["bookshelf", "shelf", "binder", "rack", "rak buku", "ordneer", "storage", "office"],
      size: [1.00, 0.38, 1.85],
      mount: "floor",
      colors: [
        { id: "oak_black", name: { en: "Oak & Black Steel", id: "Oak & Baja Hitam" }, hex: "#c89d6c" },
        { id: "white_steel", name: { en: "White", id: "Putih" }, hex: "#e2e8f0" }
      ],
      parts: [
        { shape: "box", x: -0.48, z: 0, w: 0.04, d: 0.96, y: 0, h: 1, color: "#1e293b" },
        { shape: "box", x: 0.48, z: 0, w: 0.04, d: 0.96, y: 0, h: 1, color: "#1e293b" },
        { shape: "box", x: 0, z: 0, w: 0.94, d: 0.94, y: 0.04, h: 0.03, color: "#c89d6c", paint: true },
        { shape: "box", x: 0, z: 0, w: 0.94, d: 0.94, y: 0.24, h: 0.03, color: "#c89d6c", paint: true },
        { shape: "box", x: 0, z: 0, w: 0.94, d: 0.94, y: 0.44, h: 0.03, color: "#c89d6c", paint: true },
        { shape: "box", x: 0, z: 0, w: 0.94, d: 0.94, y: 0.64, h: 0.03, color: "#c89d6c", paint: true },
        { shape: "box", x: 0, z: 0, w: 0.94, d: 0.94, y: 0.84, h: 0.03, color: "#c89d6c", paint: true },
        { shape: "box", x: -0.22, z: 0, w: 0.36, d: 0.72, y: 0.47, h: 0.14, color: "#2563eb" },
        { shape: "box", x: 0.18, z: 0, w: 0.32, d: 0.72, y: 0.67, h: 0.14, color: "#0ea5e9" }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true }]
    },
    {
      id: "low_credenza",
      name: { en: "Executive Credenza / Sideboard Cabinet", id: "Lemari Credenza / Sideboard Kantor" },
      group: "storage",
      room: ["office", "hall"],
      tags: ["credenza", "sideboard", "cabinet", "lemari rendah", "storage", "office"],
      size: [1.60, 0.46, 0.78],
      mount: "floor",
      colors: [
        { id: "walnut", name: { en: "Dark Walnut", id: "Walnut Gelap" }, hex: "#6b4423" },
        { id: "oak", name: { en: "Natural Oak", id: "Oak" }, hex: "#c89d6c" },
        { id: "white", name: { en: "Modern White", id: "Putih Modern" }, hex: "#e2e8f0" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0.12, h: 0.88, color: "#6b4423", paint: true, edges: true },
        { shape: "box", x: -0.44, z: 0, w: 0.04, d: 0.86, y: 0, h: 0.12, color: "#1e293b" },
        { shape: "box", x: 0.44, z: 0, w: 0.04, d: 0.86, y: 0, h: 0.12, color: "#1e293b" }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true }]
    },
    {
      id: "podium_lectern",
      name: { en: "Presentation Podium / Lectern", id: "Podium Presentasi / Mimbar Rapat" },
      group: "office",
      room: ["office", "hall"],
      tags: ["podium", "lectern", "presentation", "mimbar", "meeting", "conference", "office"],
      size: [0.64, 0.52, 1.18],
      mount: "floor",
      parts: [
        { shape: "box", x: 0, z: 0, w: 0.94, d: 0.94, y: 0, h: 0.06, color: "#1e293b" },
        { shape: "box", x: 0, z: 0.06, w: 0.74, d: 0.56, y: 0.06, h: 0.80, color: "#6b4423", edges: true },
        { shape: "loft", x: 0, z: 0, w: 0.98, d: 0.92, tx: 0, tz: 0.06, tw: 0.98, td: 0.82, y: 0.86, h: 0.10, color: "#334155" },
        { shape: "cyl", x: 0.24, z: 0.14, w: 0.04, d: 0.04, y: 0.94, h: 0.06, color: "#00f0ff", glow: true }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 0.96, d: 0.92, fill: true }]
    },
    {
      id: "projector_screen_wall",
      name: { en: "Motorized Projection Screen (120-inch)", id: "Layar Proyektor Motorized (120 inci)" },
      group: "media",
      room: ["office", "hall"],
      tags: ["projector screen", "screen", "layar proyektor", "meeting", "conference", "office"],
      size: [2.60, 0.10, 1.55],
      mount: "wall",
      wall_y: 1.55,
      electric: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0.92, h: 0.08, color: "#e2e8f0", edges: true },
        { shape: "box", x: 0, z: 0.10, w: 0.96, d: 0.18, y: 0.04, h: 0.88, color: "#f8fafc", edges: true },
        { shape: "box", x: 0, z: 0.10, w: 0.96, d: 0.26, y: 0, h: 0.04, color: "#1e293b" }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true }]
    },
    {
      id: "digital_signage_kiosk",
      name: { en: "Standing Digital Signage / Lobby Kiosk", id: "Kios Digital Signage / TV Standing Lobby" },
      group: "media",
      room: ["hall", "office"],
      tags: ["signage", "kiosk", "totem", "display", "lobby", "tv standing", "office"],
      size: [0.72, 0.48, 1.88],
      mount: "floor",
      electric: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 0.05, color: "#334155" },
        { shape: "box", x: 0, z: 0, w: 0.86, d: 0.22, y: 0.05, h: 0.95, color: "#0f172a", edges: "glow" },
        { shape: "box", x: 0, z: 0.12, w: 0.78, d: 0.04, y: 0.24, h: 0.70, color: "#0ea5e9", glow: true, screen: true }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 0.8, fill: true }]
    },
    {
      id: "attendance_kiosk",
      name: { en: "Face / RFID Attendance Terminal (Absensi)", id: "Mesin Absensi Wajah / Kartu RFID" },
      group: "tech",
      room: ["hall", "office"],
      tags: ["attendance", "absensi", "face", "rfid", "fingerprint", "biometric", "access", "office"],
      size: [0.16, 0.05, 0.26],
      mount: "wall",
      wall_y: 1.48,
      electric: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 1, color: "#0f172a", edges: "glow" },
        { shape: "box", x: 0, z: 0.50, w: 0.82, d: 0.08, y: 0.24, h: 0.62, color: "#38bdf8", glow: true },
        { shape: "box", x: 0, z: 0.50, w: 0.40, d: 0.08, y: 0.08, h: 0.10, color: "#22c55e", glow: true }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true }]
    },
    {
      id: "mini_fridge_office",
      name: { en: "Office Pantry Mini Fridge / Cooler", id: "Kulkas Mini Pantry Kantor" },
      group: "appliance",
      room: ["office", "kitchen"],
      tags: ["fridge", "mini fridge", "cooler", "kulkas", "pantry", "office"],
      size: [0.54, 0.56, 0.88],
      mount: "floor",
      electric: true,
      colors: [
        { id: "stainless", name: { en: "Stainless Silver", id: "Perak Stainless" }, hex: "#cbd5e1" },
        { id: "matte_black", name: { en: "Matte Black", id: "Hitam Matte" }, hex: "#1e293b" }
      ],
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 1, color: "#cbd5e1", paint: true, edges: true },
        { shape: "box", x: 0.38, z: 0.51, w: 0.06, d: 0.06, y: 0.58, h: 0.30, color: "#475569" }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true }]
    },
    {
      id: "microwave_counter",
      name: { en: "Office Pantry Microwave Oven", id: "Microwave Pantry Kantor" },
      group: "appliance",
      room: ["office", "kitchen"],
      tags: ["microwave", "oven", "pantry", "kitchen", "office"],
      size: [0.52, 0.40, 0.32],
      mount: "surface",
      electric: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 1, color: "#cbd5e1", edges: true },
        { shape: "box", x: -0.12, z: 0.505, w: 0.64, d: 0.03, y: 0.14, h: 0.72, color: "#0f172a" },
        { shape: "box", x: 0.34, z: 0.505, w: 0.22, d: 0.03, y: 0.14, h: 0.72, color: "#1e293b" },
        { shape: "box", x: 0.34, z: 0.52, w: 0.14, d: 0.01, y: 0.66, h: 0.12, color: "#22c55e", glow: true }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true }]
    },
    {
      id: "vending_machine",
      name: { en: "Office Snack & Drink Vending Machine", id: "Mesin Vending Minuman & Snack" },
      group: "appliance",
      room: ["hall", "office", "kitchen"],
      tags: ["vending", "snack", "drink", "machine", "pantry", "lobby", "office"],
      size: [0.96, 0.82, 1.92],
      mount: "floor",
      electric: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 1, color: "#1e293b", edges: true },
        { shape: "box", x: -0.10, z: 0.505, w: 0.68, d: 0.03, y: 0.26, h: 0.66, color: "#38bdf8", glow: true },
        { shape: "box", x: 0.36, z: 0.505, w: 0.18, d: 0.03, y: 0.44, h: 0.34, color: "#0f172a" },
        { shape: "box", x: 0.36, z: 0.52, w: 0.10, d: 0.01, y: 0.68, h: 0.06, color: "#22c55e", glow: true },
        { shape: "box", x: -0.10, z: 0.505, w: 0.64, d: 0.04, y: 0.06, h: 0.14, color: "#0f172a" }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true }]
    },
    {
      id: "first_aid_cabinet",
      name: { en: "Wall First Aid Cabinet (P3K)", id: "Kotak P3K Dinding Kantor" },
      group: "deco",
      room: ["office", "hall", "utility"],
      tags: ["first aid", "p3k", "medical", "safety", "kotak p3k", "office"],
      size: [0.34, 0.14, 0.44],
      mount: "wall",
      wall_y: 1.55,
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 1, color: "#f8fafc", edges: true },
        { shape: "box", x: 0, z: 0.51, w: 0.44, d: 0.04, y: 0.44, h: 0.14, color: "#dc2626" },
        { shape: "box", x: 0, z: 0.51, w: 0.16, d: 0.04, y: 0.32, h: 0.38, color: "#dc2626" }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true }]
    },
    {
      id: "turnstile_gate",
      name: { en: "Lobby Security Flap Turnstile Gate", id: "Gerbang Akses Turnstile Lobby" },
      group: "tech",
      room: ["hall", "office"],
      tags: ["turnstile", "gate", "flap barrier", "access", "security", "lobby", "rfid", "office"],
      size: [0.32, 1.35, 1.02],
      mount: "floor",
      electric: true,
      parts: [
        { shape: "box", x: 0, z: 0, w: 0.90, d: 1, y: 0, h: 0.96, color: "#cbd5e1", edges: true },
        { shape: "box", x: 0, z: 0, w: 0.94, d: 0.98, y: 0.96, h: 0.04, color: "#1e293b" },
        { shape: "box", x: 0, z: 0.42, w: 0.56, d: 0.10, y: 0.98, h: 0.03, color: "#22c55e", glow: true },
        { shape: "box", x: 0.72, z: 0, w: 0.62, d: 0.04, y: 0.28, h: 0.62, color: "#ef4444", glow: true }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true }]
    },
    {
      id: "coat_umbrella_stand",
      name: { en: "Office Coat Rack & Umbrella Stand", id: "Gantungan Jas & Tempat Payung" },
      group: "office",
      room: ["office", "hall"],
      tags: ["coat rack", "umbrella", "stand", "hanger", "gantungan jas", "lobby", "office"],
      size: [0.46, 0.46, 1.78],
      mount: "floor",
      parts: [
        { shape: "cyl", x: 0, z: 0, w: 0.84, d: 0.84, y: 0, h: 0.04, color: "#1e293b" },
        { shape: "cyl", x: 0, z: 0, w: 0.12, d: 0.12, y: 0.04, h: 0.92, color: "#334155" },
        { shape: "cyl", x: 0, z: 0, w: 0.54, d: 0.54, y: 0.34, h: 0.03, color: "#64748b" },
        { shape: "box", x: 0, z: 0, w: 0.78, d: 0.08, y: 0.88, h: 0.04, color: "#475569" },
        { shape: "box", x: 0, z: 0, w: 0.08, d: 0.78, y: 0.88, h: 0.04, color: "#475569" }
      ],
      symbol: [{ shape: "circle", x: 0, z: 0, r: 0.40 }]
    },
    {
      id: "planter_box_divider",
      name: { en: "Long Office Planter Divider Box", id: "Pot Tanaman Partisi Panjang Kantor" },
      group: "plant",
      room: ["office", "hall"],
      tags: ["planter", "plant", "divider", "greenery", "pot panjang", "tanaman", "office"],
      size: [1.20, 0.36, 0.98],
      mount: "floor",
      parts: [
        { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 0.54, color: "#e2e8f0", edges: true },
        { shape: "box", x: 0, z: 0, w: 0.92, d: 0.82, y: 0.54, h: 0.24, color: "#15803d" },
        { shape: "box", x: 0, z: 0, w: 0.84, d: 0.68, y: 0.74, h: 0.24, color: "#22c55e" }
      ],
      symbol: [{ shape: "rect", x: 0, z: 0, w: 1, d: 1, fill: true }]
    }
  ]
};

export function getOfficeFacilityPacks(lang = "en") {
  const isId = String(lang || "en").toLowerCase().startsWith("id");
  const namesId = {
    "office.hvac_power": "AC, Pendingin & Daya Listrik",
    "office.networking": "Access Point Wi-Fi & Jaringan",
    "office.computers": "Komputer PC, Workstation & IT Kantor",
    "office.tables_chairs": "Meja Kerja, Rapat & Kursi Kantor",
    "office.storage_extras": "Lemari Arsip, Partisi & Pantry Kantor",
  };
  return OFFICE_FACILITY_PACKS.map((p) => ({
    ...p,
    name: isId && namesId[p.id] ? namesId[p.id] : p.name,
  }));
}

export const OFFICE_FACILITY_PACKS = [
  OFFICE_HVAC_POWER_PACK,
  OFFICE_NETWORKING_PACK,
  OFFICE_COMPUTERS_PACK,
  OFFICE_TABLES_CHAIRS_PACK,
  OFFICE_STORAGE_EXTRAS_PACK,
];
