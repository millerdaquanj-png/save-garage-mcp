import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { getMcpHomeDir } from "./backups.js";
import {
  buildVehicleShareJson,
  validateShareCode,
  validateVehicleShareJson,
  type VehicleShareEntry,
} from "./formats.js";

export type PresetCharacter = "lucia" | "jason" | "vehicle";

export interface SavedPreset {
  id: string;
  name: string;
  character: PresetCharacter;
  category: "outfit" | "car-studio" | "parked-vehicle" | "wardrobe-recipe";
  shareCode?: string;
  vehicleModel?: string;
  items?: Array<{ store?: string; item: string; variant?: string }>;
  tags: string[];
  patchTested?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

interface PresetLibraryFile {
  version: 1;
  presets: SavedPreset[];
}

export function getPresetLibraryPath(customPath?: string): string {
  return path.resolve(customPath ?? path.join(getMcpHomeDir(), "presets.json"));
}

async function readLibrary(libraryPath?: string): Promise<PresetLibraryFile> {
  const filePath = getPresetLibraryPath(libraryPath);
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as PresetLibraryFile;
    if (parsed && parsed.version === 1 && Array.isArray(parsed.presets)) {
      return parsed;
    }
  } catch {
    // initialize empty library
  }
  return { version: 1, presets: [] };
}

async function writeLibrary(
  lib: PresetLibraryFile,
  libraryPath?: string
): Promise<void> {
  const filePath = getPresetLibraryPath(libraryPath);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(lib, null, 2) + "\n", "utf8");
}

export async function listPresets(options: {
  character?: PresetCharacter;
  category?: SavedPreset["category"];
  tag?: string;
  query?: string;
  libraryPath?: string;
} = {}): Promise<SavedPreset[]> {
  const lib = await readLibrary(options.libraryPath);
  const q = options.query?.trim().toLowerCase() ?? "";
  const tag = options.tag?.trim().toLowerCase() ?? "";

  return lib.presets.filter((preset) => {
    if (options.character && preset.character !== options.character) return false;
    if (options.category && preset.category !== options.category) return false;
    if (tag && !preset.tags.some((t) => t.toLowerCase() === tag)) return false;
    if (q) {
      const hay = [
        preset.name,
        preset.shareCode ?? "",
        preset.notes ?? "",
        preset.vehicleModel ?? "",
        ...preset.tags,
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export async function savePreset(options: {
  id?: string;
  name: string;
  character: PresetCharacter;
  category: SavedPreset["category"];
  shareCode?: string;
  vehicleModel?: string;
  items?: Array<{ store?: string; item: string; variant?: string }>;
  tags?: string[];
  patchTested?: string;
  notes?: string;
  libraryPath?: string;
}): Promise<{ preset: SavedPreset; codeWarnings: string[] }> {
  const codeWarnings: string[] = [];
  let normalizedShareCode: string | undefined;

  if (options.shareCode) {
    const check = validateShareCode(options.shareCode);
    if (!check.valid) {
      throw new Error(
        `Invalid Save Garage share code: ${check.errors.join(" ")}`
      );
    }
    normalizedShareCode = check.normalizedCode;
    codeWarnings.push(...check.warnings);

    if (
      check.character &&
      check.character !== "unknown" &&
      options.character !== "vehicle" &&
      check.character !== options.character
    ) {
      codeWarnings.push(
        `Share code prefix targets "${check.character}", which differs from preset character "${options.character}".`
      );
    }
  }

  const lib = await readLibrary(options.libraryPath);
  const now = new Date().toISOString();

  const existingIndex = options.id
    ? lib.presets.findIndex((p) => p.id === options.id)
    : -1;

  const cleanTags = Array.from(
    new Set(
      (options.tags ?? [])
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
    )
  );

  const preset: SavedPreset = {
    id:
      existingIndex >= 0
        ? lib.presets[existingIndex].id
        : options.id?.trim() || `preset_${crypto.randomBytes(4).toString("hex")}`,
    name: options.name.trim(),
    character: options.character,
    category: options.category,
    ...(normalizedShareCode ? { shareCode: normalizedShareCode } : {}),
    ...(options.vehicleModel?.trim()
      ? { vehicleModel: options.vehicleModel.trim() }
      : {}),
    ...(options.items && options.items.length > 0 ? { items: options.items } : {}),
    tags: cleanTags,
    ...(options.patchTested?.trim()
      ? { patchTested: options.patchTested.trim() }
      : {}),
    ...(options.notes?.trim() ? { notes: options.notes.trim() } : {}),
    createdAt:
      existingIndex >= 0 ? lib.presets[existingIndex].createdAt : now,
    updatedAt: now,
  };

  if (existingIndex >= 0) {
    lib.presets[existingIndex] = preset;
  } else {
    lib.presets.unshift(preset);
  }

  await writeLibrary(lib, options.libraryPath);
  return { preset, codeWarnings };
}

export async function deletePreset(
  id: string,
  libraryPath?: string
): Promise<boolean> {
  const lib = await readLibrary(libraryPath);
  const before = lib.presets.length;
  lib.presets = lib.presets.filter((p) => p.id !== id);
  if (lib.presets.length === before) return false;
  await writeLibrary(lib, libraryPath);
  return true;
}

export async function exportVehiclePresetsToSgFile(options: {
  presetIds?: string[];
  outputPath?: string;
  libraryPath?: string;
}): Promise<{ json: string; vehicleCount: number; writtenPath?: string }> {
  const all = await listPresets({
    character: "vehicle",
    libraryPath: options.libraryPath,
  });

  const selected = options.presetIds?.length
    ? all.filter((p) => options.presetIds!.includes(p.id))
    : all;

  const entries: VehicleShareEntry[] = [];
  for (const preset of selected) {
    if (preset.vehicleModel && preset.shareCode) {
      entries.push({
        model: preset.vehicleModel,
        preset: preset.shareCode,
        name: preset.name,
        ...(preset.notes ? { notes: preset.notes } : {}),
      });
    }
  }

  if (entries.length === 0) {
    throw new Error(
      "No matching vehicle presets with both vehicleModel and shareCode were found to export."
    );
  }

  const json = buildVehicleShareJson(entries);
  const validation = validateVehicleShareJson(json);
  if (!validation.valid) {
    throw new Error(`Export validation failed: ${validation.errors.join("; ")}`);
  }

  let writtenPath: string | undefined;
  if (options.outputPath) {
    const resolved = path.resolve(options.outputPath);
    await fs.mkdir(path.dirname(resolved), { recursive: true });
    await fs.writeFile(resolved, json, "utf8");
    writtenPath = resolved;
  }

  return { json, vehicleCount: entries.length, writtenPath };
}

export async function importVehicleShareFile(options: {
  jsonContent: string;
  tags?: string[];
  libraryPath?: string;
}): Promise<{ importedCount: number; presets: SavedPreset[]; warnings: string[] }> {
  const validation = validateVehicleShareJson(options.jsonContent);
  if (!validation.valid || !validation.parsed) {
    throw new Error(
      `Invalid .sgvehicle.json payload: ${validation.errors.join("; ")}`
    );
  }

  const imported: SavedPreset[] = [];
  const warnings = [...validation.warnings];

  for (const [idx, v] of validation.parsed.vehicles.entries()) {
    const isShareCode = v.preset.trim().toUpperCase().startsWith("SG");
    const saved = await savePreset({
      name: v.name || `Imported Vehicle #${idx + 1} (${v.model})`,
      character: "vehicle",
      category: v.preset.toUpperCase().startsWith("SGP")
        ? "car-studio"
        : "parked-vehicle",
      ...(isShareCode ? { shareCode: v.preset } : {}),
      vehicleModel: v.model,
      tags: ["imported", ...(options.tags ?? [])],
      notes: isShareCode
        ? v.notes
        : [v.notes, `Raw preset: ${v.preset}`].filter(Boolean).join(" | "),
      libraryPath: options.libraryPath,
    });
    imported.push(saved.preset);
    warnings.push(...saved.codeWarnings);
  }

  return { importedCount: imported.length, presets: imported, warnings };
}
