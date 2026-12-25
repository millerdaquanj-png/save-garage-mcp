import fs from "node:fs";

export interface BodySliderDef {
  id: string;
  name: string;
  opts: Array<[number, string]>;
}

interface BodySlidersFile {
  v: number;
  sliders: BodySliderDef[];
}

const rawSliders = JSON.parse(
  fs.readFileSync(new URL("../data/bodysliders.json", import.meta.url), "utf8")
) as BodySlidersFile;

export const BODY_SLIDERS: BodySliderDef[] = rawSliders.sliders;

export const BODY_PRESETS: Record<
  string,
  { character: "jason" | "lucia"; label: string; description: string; sliders: Record<string, number> }
> = {
  jason_shredded: {
    character: "jason",
    label: "Shredded Heavy Bulk",
    description: "Max muscle definition across upper body & abs with fuller chest/shoulders/arms and a tight lean waist.",
    sliders: {
      "Chest: lift": 0.2, "Chest: volume": 0.5,
      "Muscle: back": 1.0, "Muscle: belly": 1.0, "Muscle: biceps": 1.0, "Muscle: butt": 0.8,
      "Muscle: calf": 1.0, "Muscle: chest": 1.0, "Muscle: forearm": 1.0, "Muscle: hip": 0.6,
      "Muscle: neck": 1.0, "Muscle: obliques": 1.0, "Muscle: shoulder": 1.0, "Muscle: thigh": 1.0,
      "Muscle: triceps": 1.0, "Muscle: upper arm": 1.0, "Thigh: upper width": 0.4,
      "Weight: back": 0.5, "Weight: belly": -0.3, "Weight: calf": 0.3, "Weight: chest": 0.5,
      "Weight: forearm": 0.4, "Weight: hip": -0.1, "Weight: neck": 0.4, "Weight: obliques": -0.2,
      "Weight: shoulder": 0.6, "Weight: thigh": 0.4, "Weight: upper arm": 0.6,
    },
  },
  jason_massive: {
    character: "jason",
    label: "Massive Bodybuilder",
    description: "Max muscle with heavy upper-body mass (+0.8 to +0.9).",
    sliders: {
      "Chest: lift": 0.2, "Chest: volume": 0.8,
      "Muscle: back": 1.0, "Muscle: belly": 1.0, "Muscle: biceps": 1.0, "Muscle: butt": 0.8,
      "Muscle: calf": 1.0, "Muscle: chest": 1.0, "Muscle: forearm": 1.0, "Muscle: hip": 0.6,
      "Muscle: neck": 1.0, "Muscle: obliques": 1.0, "Muscle: shoulder": 1.0, "Muscle: thigh": 1.0,
      "Muscle: triceps": 1.0, "Muscle: upper arm": 1.0, "Thigh: upper width": 0.6,
      "Weight: back": 0.8, "Weight: belly": -0.2, "Weight: calf": 0.5, "Weight: chest": 0.8,
      "Weight: forearm": 0.7, "Weight: hip": 0.1, "Weight: neck": 0.7, "Weight: obliques": 0.0,
      "Weight: shoulder": 0.9, "Weight: thigh": 0.6, "Weight: upper arm": 0.9,
    },
  },
  jason_lean: {
    character: "jason",
    label: "Lean Athletic",
    description: "Defined 0.8 muscle on a lighter, cut athletic frame.",
    sliders: {
      "Muscle: back": 0.8, "Muscle: belly": 0.8, "Muscle: biceps": 0.8, "Muscle: calf": 0.6,
      "Muscle: chest": 0.8, "Muscle: forearm": 0.8, "Muscle: neck": 0.6, "Muscle: obliques": 0.8,
      "Muscle: shoulder": 0.8, "Muscle: thigh": 0.6, "Muscle: triceps": 0.8, "Muscle: upper arm": 0.8,
      "Weight: back": -0.2, "Weight: belly": -0.5, "Weight: chest": -0.1, "Weight: hip": -0.3,
      "Weight: obliques": -0.4, "Weight: shoulder": 0.1, "Weight: thigh": -0.2, "Weight: upper arm": 0.0,
    },
  },
  jason_brawler: {
    character: "jason",
    label: "Heavy Brawler",
    description: "Broad shoulders, thick neck/forearms, powerful build.",
    sliders: {
      "Chest: volume": 0.7,
      "Muscle: back": 0.8, "Muscle: belly": 0.6, "Muscle: biceps": 0.8, "Muscle: calf": 0.8,
      "Muscle: chest": 0.8, "Muscle: forearm": 1.0, "Muscle: neck": 1.0, "Muscle: obliques": 0.6,
      "Muscle: shoulder": 1.0, "Muscle: thigh": 0.8, "Muscle: triceps": 1.0, "Muscle: upper arm": 1.0,
      "Weight: back": 0.7, "Weight: belly": 0.2, "Weight: calf": 0.4, "Weight: chest": 0.7,
      "Weight: forearm": 0.6, "Weight: hip": 0.3, "Weight: neck": 0.7, "Weight: obliques": 0.3,
      "Weight: shoulder": 0.8, "Weight: thigh": 0.5, "Weight: upper arm": 0.8,
    },
  },
  lucia_athletic: {
    character: "lucia",
    label: "Athletic Sculpted",
    description: "Toned core/arms/legs with a slim waist and balanced proportions.",
    sliders: {
      "Butt: shape": 0.6, "Chest: lift": 0.2, "Chest: volume": 0.2,
      "Muscle: back": 0.6, "Muscle: belly": 0.8, "Muscle: biceps": 0.6, "Muscle: butt": 0.8,
      "Muscle: calf": 0.6, "Muscle: forearm": 0.4, "Muscle: obliques": 0.6, "Muscle: shoulder": 0.6,
      "Muscle: thigh": 0.8, "Muscle: triceps": 0.6, "Muscle: upper arm": 0.6,
      "Thigh: upper width": 0.3, "Weight: belly": -0.3, "Weight: butt": 0.3, "Weight: hip": 0.2,
      "Weight: obliques": -0.3, "Weight: thigh": 0.2,
    },
  },
  lucia_fighter: {
    character: "lucia",
    label: "Fit Fighter",
    description: "High shoulder, back, and core definition on a lean frame.",
    sliders: {
      "Butt: shape": 0.5, "Chest: lift": 0.2,
      "Muscle: back": 1.0, "Muscle: belly": 1.0, "Muscle: biceps": 0.8, "Muscle: butt": 0.8,
      "Muscle: calf": 0.8, "Muscle: chest": 0.6, "Muscle: forearm": 0.8, "Muscle: neck": 0.4,
      "Muscle: obliques": 0.8, "Muscle: shoulder": 1.0, "Muscle: thigh": 0.8, "Muscle: triceps": 0.8,
      "Muscle: upper arm": 0.8,
      "Weight: back": 0.2, "Weight: belly": -0.4, "Weight: obliques": -0.3, "Weight: shoulder": 0.3,
      "Weight: upper arm": 0.3,
    },
  },
  lucia_curvy: {
    character: "lucia",
    label: "Curvy Silhouette",
    description: "Fuller hips, butt, and chest volume with a slim waist.",
    sliders: {
      "Butt: shape": 0.9, "Chest: lift": 0.4, "Chest: volume": 0.6, "Hip: height": 0.2,
      "Muscle: belly": 0.4, "Muscle: butt": 0.6, "Muscle: thigh": 0.4, "Thigh: upper width": 0.6,
      "Weight: belly": -0.4, "Weight: butt": 0.7, "Weight: chest": 0.4, "Weight: hip": 0.6,
      "Weight: obliques": -0.4, "Weight: thigh": 0.5,
    },
  },
  lucia_slim: {
    character: "lucia",
    label: "Slim Lean",
    description: "Light, narrow frame with subtle muscle tone.",
    sliders: {
      "Muscle: belly": 0.4, "Muscle: calf": 0.2, "Muscle: thigh": 0.2,
      "Weight: back": -0.4, "Weight: belly": -0.5, "Weight: butt": -0.2, "Weight: calf": -0.3,
      "Weight: chest": -0.2, "Weight: forearm": -0.3, "Weight: hip": -0.2, "Weight: neck": -0.3,
      "Weight: obliques": -0.5, "Weight: shoulder": -0.3, "Weight: thigh": -0.4, "Weight: upper arm": -0.4,
    },
  },
};

function findSlider(nameOrId: string): BodySliderDef | undefined {
  const norm = nameOrId.trim().toLowerCase();
  return BODY_SLIDERS.find(
    (s) => s.name.toLowerCase() === norm || s.id.toLowerCase() === norm
  );
}

function nearestOpt(slider: BodySliderDef, target: number): [number, string] {
  let best = slider.opts[0];
  let bestDist = Math.abs(best[0] - target);
  for (const opt of slider.opts) {
    const dist = Math.abs(opt[0] - target);
    if (dist < bestDist) {
      best = opt;
      bestDist = dist;
    }
  }
  return best;
}

export function buildBodyCode(options: {
  preset?: string;
  sliders?: Record<string, number>;
}): {
  code: string;
  sliderCount: number;
  applied: Array<{ name: string; requested: number; snapped: number; kit: string }>;
  unknownSliders: string[];
  presetUsed?: string;
} {
  const merged: Record<string, number> = {};
  let presetUsed: string | undefined;

  if (options.preset) {
    const p = BODY_PRESETS[options.preset.trim().toLowerCase()];
    if (!p) {
      throw new Error(
        `Unknown body preset "${options.preset}". Available presets: ${Object.keys(BODY_PRESETS).join(", ")}`
      );
    }
    Object.assign(merged, p.sliders);
    presetUsed = options.preset.trim().toLowerCase();
  }

  if (options.sliders) {
    for (const [k, v] of Object.entries(options.sliders)) {
      if (typeof v !== "number" || Number.isNaN(v)) continue;
      merged[k] = v;
    }
  }

  const byLayer = new Map<
    string,
    { slider: BodySliderDef; requested: number; snapped: number; kit: string }
  >();
  const unknownSliders: string[] = [];

  for (const [key, val] of Object.entries(merged)) {
    const sl = findSlider(key);
    if (!sl) {
      unknownSliders.push(key);
      continue;
    }
    const [snapped, kit] = nearestOpt(sl, val);
    byLayer.set(sl.id, { slider: sl, requested: val, snapped, kit });
  }

  const kits: string[] = [];
  const applied: Array<{ name: string; requested: number; snapped: number; kit: string }> = [];
  for (const sl of BODY_SLIDERS) {
    const pick = byLayer.get(sl.id);
    if (!pick) continue;
    kits.push(pick.kit);
    applied.push({
      name: sl.name,
      requested: pick.requested,
      snapped: pick.snapped,
      kit: pick.kit,
    });
  }

  if (kits.length === 0) {
    throw new Error("No valid body sliders were provided. Pass a preset name or at least one valid slider.");
  }

  return {
    code: `SGBODY1-${kits.join(".")}`,
    sliderCount: kits.length,
    applied,
    unknownSliders,
    ...(presetUsed ? { presetUsed } : {}),
  };
}

export function decodeBodyCode(rawCode: string): {
  valid: boolean;
  normalizedCode: string;
  sliders: Array<{ id: string; name: string; amount: number; kit: string }>;
  errors: string[];
} {
  const cleaned = rawCode
    .replace(/\s+/g, "")
    .replace(/^(SGBODY1-)(.*)$/i, (_, h, rest) => `SGBODY1-${rest.replace(/o/gi, "0").toLowerCase()}`);

  const m = /^SGBODY1-([0-9a-f]{8}(?:\.[0-9a-f]{8})*)$/i.exec(cleaned);
  if (!m) {
    return {
      valid: false,
      normalizedCode: cleaned,
      sliders: [],
      errors: ["Invalid SGBODY1- format. Expected SGBODY1- followed by dot-separated 8-hex-digit kit hashes."],
    };
  }

  const kitMap = new Map<string, { slider: BodySliderDef; amount: number }>();
  for (const sl of BODY_SLIDERS) {
    for (const [amount, kit] of sl.opts) {
      kitMap.set(kit.toLowerCase(), { slider: sl, amount });
    }
  }

  const kits = m[1].toLowerCase().split(".");
  const seenLayers = new Set<string>();
  const sliders: Array<{ id: string; name: string; amount: number; kit: string }> = [];
  const errors: string[] = [];

  for (const kit of kits) {
    const match = kitMap.get(kit);
    if (!match) {
      errors.push(`Unknown body slider kit hash "${kit}".`);
      continue;
    }
    if (seenLayers.has(match.slider.id)) {
      errors.push(`Slider "${match.slider.name}" appears more than once in the code.`);
      continue;
    }
    seenLayers.add(match.slider.id);
    sliders.push({
      id: match.slider.id,
      name: match.slider.name,
      amount: match.amount,
      kit,
    });
  }

  return {
    valid: errors.length === 0 && sliders.length > 0,
    normalizedCode: cleaned,
    sliders,
    errors,
  };
}
