import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  createSaveBackup,
  discoverSaveDirectories,
  listSaveBackups,
  restoreSaveBackup,
  verifyBackupIntegrity,
} from "./core/backups.js";
import {
  BODY_PRESETS,
  BODY_SLIDERS,
  buildBodyCode,
  decodeBodyCode,
} from "./core/body.js";
import { ERROR_CATALOG, diagnosePs5Error } from "./core/errors.js";
import {
  FORMAT_SPEC,
  validateShareCode,
  validateVehicleShareJson,
} from "./core/formats.js";
import { runTransferPreflight } from "./core/preflight.js";
import {
  deletePreset,
  exportVehiclePresetsToSgFile,
  importVehicleShareFile,
  listPresets,
  savePreset,
} from "./core/presets.js";
import { searchWardrobeRecipes } from "./core/wardrobe.js";

export const SERVER_NAME = "save-garage-mcp";
export const SERVER_VERSION = "0.1.0";

function jsonResult(data: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(data, null, 2),
      },
    ],
  };
}

function errorResult(message: string) {
  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: message,
      },
    ],
  };
}

export function createSaveGarageMcpServer(): McpServer {
  const server = new McpServer({
    name: SERVER_NAME,
    version: SERVER_VERSION,
  });

  // ---------------------------------------------------------------------------
  // Tool 1: diagnose_ps5_error
  // ---------------------------------------------------------------------------
  server.tool(
    "diagnose_ps5_error",
    "Diagnose PS5 Data Transfer and Save Garage errors (such as CE-120064-3, CE-107174-0, NW-* LAN failures, or transfers stalling at File 0 of N) and return exact console recovery steps.",
    {
      query: z
        .string()
        .min(1)
        .describe(
          "PS5 error code (e.g. 'CE-120064-3') or symptom description (e.g. 'stuck at File 0 of 5', 'PS5 didn't take the save')."
        ),
      filesTransferred: z
        .number()
        .int()
        .min(0)
        .optional()
        .describe("Number of files transferred so far (e.g. 0 if stuck at File 0 of 5)."),
      totalFiles: z
        .number()
        .int()
        .min(0)
        .optional()
        .describe("Total number of files reported by Save Garage (e.g. 5)."),
      autoSyncDisabled: z
        .boolean()
        .optional()
        .describe("Whether PS Plus Auto-Sync for GTA VI is already turned off."),
      deletedConsoleSave: z
        .boolean()
        .optional()
        .describe("Whether the existing GTA VI save has already been deleted from PS5 Console Storage."),
    },
    async ({ query, filesTransferred, totalFiles, autoSyncDisabled, deletedConsoleSave }) => {
      const matches = diagnosePs5Error(query, {
        filesTransferred,
        totalFiles,
        autoSyncDisabled,
        deletedConsoleSave,
      });

      if (matches.length === 0) {
        return jsonResult({
          matched: false,
          message:
            "No exact match found in the local error catalog. Check the full catalog below or run preflight_transfer_check.",
          availableIds: ERROR_CATALOG.map((e) => ({ id: e.id, title: e.title })),
        });
      }

      return jsonResult({
        matched: true,
        matchCount: matches.length,
        diagnostics: matches,
      });
    }
  );

  // ---------------------------------------------------------------------------
  // Tool 2: preflight_transfer_check
  // ---------------------------------------------------------------------------
  server.tool(
    "preflight_transfer_check",
    "Run a pre-flight check before transferring GTA VI saves between PS5 and Save Garage: inspects local IPv4 LAN/VPN interfaces, checks local backup presence, and verifies PS5 console readiness.",
    {
      direction: z
        .enum(["ps5-to-pc", "pc-to-ps5"])
        .default("pc-to-ps5")
        .describe("Transfer direction: 'pc-to-ps5' (sending edited save back) or 'ps5-to-pc' (initial download)."),
      gameClosed: z
        .boolean()
        .optional()
        .describe("Whether Grand Theft Auto VI is completely closed on the PS5."),
      autoSyncDisabled: z
        .boolean()
        .optional()
        .describe("Whether PS Plus Auto-Sync for GTA VI is disabled."),
      consoleSaveDeleted: z
        .boolean()
        .optional()
        .describe("Whether the existing GTA VI save has been deleted from PS5 Console Storage (required for pc-to-ps5)."),
      sameNetworkConfirmed: z
        .boolean()
        .optional()
        .describe("Whether the PS5 and this computer are on the same non-guest home network."),
    },
    async (args) => {
      const report = await runTransferPreflight(args);
      return jsonResult(report);
    }
  );

  // ---------------------------------------------------------------------------
  // Tool 3: discover_save_directories
  // ---------------------------------------------------------------------------
  server.tool(
    "discover_save_directories",
    "Scan standard OS paths (plus SAVE_GARAGE_DIR or a custom path) to locate Save Garage data folders, local save files, and .sgvehicle.json files.",
    {
      customPath: z
        .string()
        .optional()
        .describe("Optional explicit path to inspect alongside default Save Garage locations."),
    },
    async ({ customPath }) => {
      const directories = await discoverSaveDirectories(customPath);
      const found = directories.filter((d) => d.exists);
      return jsonResult({
        foundCount: found.length,
        found,
        checkedCandidates: directories,
      });
    }
  );

  // ---------------------------------------------------------------------------
  // Tool 4: create_save_backup
  // ---------------------------------------------------------------------------
  server.tool(
    "create_save_backup",
    "Create a timestamped, SHA-256 checksummed immutable backup snapshot of a local Save Garage save directory before editing or deleting your PS5 console save.",
    {
      sourceDir: z
        .string()
        .min(1)
        .describe("Absolute or relative path to the local Save Garage save directory to back up."),
      label: z
        .string()
        .optional()
        .describe("Short human-readable label (e.g. 'clean-before-lucia-outfit')."),
      notes: z
        .string()
        .optional()
        .describe("Optional notes about progress, patch version, or planned edits."),
    },
    async ({ sourceDir, label, notes }) => {
      try {
        const manifest = await createSaveBackup({ sourceDir, label, notes });
        return jsonResult({
          created: true,
          backup: manifest,
        });
      } catch (err) {
        return errorResult(
          `Failed to create save backup: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }
  );

  // ---------------------------------------------------------------------------
  // Tool 5: list_save_backups
  // ---------------------------------------------------------------------------
  server.tool(
    "list_save_backups",
    "List all managed Save Garage backup snapshots, optionally running SHA-256 integrity verification on each snapshot.",
    {
      verifyIntegrity: z
        .boolean()
        .default(false)
        .describe("When true, recomputes SHA-256 hashes for every backed-up file to verify zero corruption."),
    },
    async ({ verifyIntegrity }) => {
      const backups = await listSaveBackups();
      if (!verifyIntegrity) {
        return jsonResult({ count: backups.length, backups });
      }

      const verified = await Promise.all(
        backups.map(async (b) => ({
          ...b,
          integrity: await verifyBackupIntegrity(b.id),
        }))
      );
      return jsonResult({ count: verified.length, backups: verified });
    }
  );

  // ---------------------------------------------------------------------------
  // Tool 6: restore_save_backup
  // ---------------------------------------------------------------------------
  server.tool(
    "restore_save_backup",
    "Verify a backup's SHA-256 integrity and safely restore it to its original or custom target directory (automatically creating a pre-restore safety snapshot first).",
    {
      backupId: z
        .string()
        .min(1)
        .describe("Backup ID returned by list_save_backups or create_save_backup."),
      targetDir: z
        .string()
        .optional()
        .describe("Optional target directory; defaults to the original sourceDir recorded in the backup manifest."),
      createSafetyBackup: z
        .boolean()
        .default(true)
        .describe("Automatically snapshot the current targetDir before overwriting it (recommended)."),
    },
    async ({ backupId, targetDir, createSafetyBackup }) => {
      try {
        const result = await restoreSaveBackup({
          backupId,
          targetDir,
          createSafetyBackup,
        });
        return jsonResult({ restored: true, ...result });
      } catch (err) {
        return errorResult(
          `Failed to restore backup: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }
  );

  // ---------------------------------------------------------------------------
  // Tool 7: validate_share_code
  // ---------------------------------------------------------------------------
  server.tool(
    "validate_share_code",
    "Validate and classify a Save Garage share code (SG2-L / SG2-J outfits, SGP3 Car Editor Studio presets, SGV2 parked vehicles, legacy codes) or a .sgvehicle.json file payload, flagging format issues and malicious script scams.",
    {
      shareCode: z
        .string()
        .optional()
        .describe("Save Garage share code string (e.g. 'SG2-L-ABCD-1234' or 'SGP3-...')."),
      vehicleShareJson: z
        .string()
        .optional()
        .describe("Raw UTF-8 JSON contents of a .sgvehicle.json file to validate against Save Garage's v1 spec."),
    },
    async ({ shareCode, vehicleShareJson }) => {
      if (!shareCode && !vehicleShareJson) {
        return errorResult(
          "Provide at least one of 'shareCode' or 'vehicleShareJson' to validate."
        );
      }

      const output: Record<string, unknown> = {};
      if (shareCode) {
        output.shareCodeValidation = validateShareCode(shareCode);
      }
      if (vehicleShareJson) {
        output.vehicleShareValidation = validateVehicleShareJson(vehicleShareJson);
      }
      return jsonResult(output);
    }
  );

  // ---------------------------------------------------------------------------
  // Tool 8: manage_outfit_presets
  // ---------------------------------------------------------------------------
  server.tool(
    "manage_outfit_presets",
    "Manage your local library of GTA VI Lucia/Jason wardrobe presets (SG2- codes, store item recipes) and vehicle presets (SGP3-/SGV2-), including importing/exporting Save Garage .sgvehicle.json files.",
    {
      action: z
        .enum(["list", "save", "delete", "export_vehicles", "import_vehicles"])
        .describe("Operation to perform on the local preset library."),
      id: z.string().optional().describe("Preset ID (for updating or deleting a specific preset)."),
      name: z.string().optional().describe("Preset display name (required for 'save')."),
      character: z
        .enum(["lucia", "jason", "vehicle"])
        .optional()
        .describe("Character or vehicle target."),
      category: z
        .enum(["outfit", "car-studio", "parked-vehicle", "wardrobe-recipe"])
        .optional()
        .describe("Preset category."),
      shareCode: z
        .string()
        .optional()
        .describe("Optional Save Garage share code (validated automatically on save)."),
      vehicleModel: z
        .string()
        .optional()
        .describe("Vehicle model ID (used when exporting .sgvehicle.json)."),
      items: z
        .array(
          z.object({
            store: z.string().optional(),
            item: z.string(),
            variant: z.string().optional(),
          })
        )
        .optional()
        .describe("Optional ordered list of wardrobe items/stores."),
      tags: z.array(z.string()).optional().describe("Tags for organizing and searching presets."),
      patchTested: z
        .string()
        .optional()
        .describe("GTA VI patch version tested against (e.g. '1.0.3.1')."),
      notes: z.string().optional().describe("Additional notes or limitations."),
      query: z.string().optional().describe("Search query when action is 'list'."),
      tag: z.string().optional().describe("Filter tag when action is 'list'."),
      presetIds: z
        .array(z.string())
        .optional()
        .describe("Specific vehicle preset IDs to include in 'export_vehicles'."),
      outputPath: z
        .string()
        .optional()
        .describe("Optional destination .sgvehicle.json path for 'export_vehicles'."),
      jsonContent: z
        .string()
        .optional()
        .describe("Raw .sgvehicle.json content for 'import_vehicles'."),
    },
    async (args) => {
      try {
        switch (args.action) {
          case "list": {
            const presets = await listPresets({
              character: args.character,
              category: args.category,
              tag: args.tag,
              query: args.query,
            });
            return jsonResult({ count: presets.length, presets });
          }
          case "save": {
            if (!args.name || !args.character || !args.category) {
              return errorResult(
                "Action 'save' requires 'name', 'character', and 'category'."
              );
            }
            const result = await savePreset({
              id: args.id,
              name: args.name,
              character: args.character,
              category: args.category,
              shareCode: args.shareCode,
              vehicleModel: args.vehicleModel,
              items: args.items,
              tags: args.tags,
              patchTested: args.patchTested,
              notes: args.notes,
            });
            return jsonResult({ saved: true, ...result });
          }
          case "delete": {
            if (!args.id) {
              return errorResult("Action 'delete' requires 'id'.");
            }
            const deleted = await deletePreset(args.id);
            return jsonResult({ deleted, id: args.id });
          }
          case "export_vehicles": {
            const exported = await exportVehiclePresetsToSgFile({
              presetIds: args.presetIds,
              outputPath: args.outputPath,
            });
            return jsonResult({ exported: true, ...exported });
          }
          case "import_vehicles": {
            if (!args.jsonContent) {
              return errorResult(
                "Action 'import_vehicles' requires 'jsonContent'."
              );
            }
            const imported = await importVehicleShareFile({
              jsonContent: args.jsonContent,
              tags: args.tags,
            });
            return jsonResult({ imported: true, ...imported });
          }
        }
      } catch (err) {
        return errorResult(
          `Preset operation failed: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }
  );

  // ---------------------------------------------------------------------------
  // Tool 9: lookup_wardrobe_workaround
  // ---------------------------------------------------------------------------
  server.tool(
    "lookup_wardrobe_workaround",
    "Look up documented GTA VI Story Mode wardrobe workflows for Lucia and Jason — comparing Save Garage's Wardrobe & Gear injection vs. post-Patch 1.0.3.1 in-game wardrobe workarounds and limitations.",
    {
      query: z
        .string()
        .optional()
        .describe("Keyword or phrase (e.g. 'lucia', 'wardrobe', 'patch 1.0.3.1', 'save garage')."),
      character: z
        .enum(["lucia", "jason", "both"])
        .optional()
        .describe("Filter by character."),
      method: z
        .enum(["save-garage", "in-game-glitch"])
        .optional()
        .describe("Filter by method ('save-garage' or 'in-game-glitch')."),
    },
    async ({ query, character, method }) => {
      const recipes = searchWardrobeRecipes({ query, character, method });
      return jsonResult({
        count: recipes.length,
        storyModeOnly: true,
        recipes,
      });
    }
  );

  // ---------------------------------------------------------------------------
  // Tool 10: build_body_code
  // ---------------------------------------------------------------------------
  server.tool(
    "build_body_code",
    "Generate, customize, or decode verified Save Garage SGBODY1- body slider codes for Jason and Lucia using Save Garage's bodysliders.json table (supports built-in presets like jason_shredded/jason_massive/lucia_athletic plus custom slider overrides).",
    {
      action: z
        .enum(["build", "decode", "list_presets", "list_sliders"])
        .default("build")
        .describe("Operation: 'build' generates an SGBODY1- code, 'decode' inspects an existing SGBODY1- code, 'list_presets' lists built-in physiques, 'list_sliders' lists all valid slider names and ranges."),
      preset: z
        .string()
        .optional()
        .describe("Optional starting preset key (e.g. 'jason_shredded', 'jason_massive', 'jason_lean', 'lucia_athletic', 'lucia_fighter', 'lucia_curvy')."),
      sliders: z
        .record(z.number())
        .optional()
        .describe("Optional map of slider names to amounts (e.g. {'Muscle: chest': 1.0, 'Weight: belly': -0.3}). Snaps automatically to nearest valid Save Garage step."),
      code: z
        .string()
        .optional()
        .describe("Existing SGBODY1-... code to decode when action is 'decode'."),
    },
    async ({ action, preset, sliders, code }) => {
      try {
        if (action === "list_presets") {
          const items = Object.entries(BODY_PRESETS).map(([key, p]) => ({
            key,
            character: p.character,
            label: p.label,
            description: p.description,
            code: buildBodyCode({ preset: key }).code,
          }));
          return jsonResult({ count: items.length, presets: items });
        }
        if (action === "list_sliders") {
          return jsonResult({
            count: BODY_SLIDERS.length,
            sliders: BODY_SLIDERS.map((s) => ({
              id: s.id,
              name: s.name,
              min: s.opts[0]?.[0],
              max: s.opts[s.opts.length - 1]?.[0],
              steps: s.opts.length,
            })),
          });
        }
        if (action === "decode") {
          if (!code) return errorResult("Action 'decode' requires 'code'.");
          return jsonResult(decodeBodyCode(code));
        }
        const built = buildBodyCode({ preset, sliders });
        return jsonResult({ built: true, ...built });
      } catch (err) {
        return errorResult(
          `Body code operation failed: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }
  );

  // ---------------------------------------------------------------------------
  // MCP Resources
  // ---------------------------------------------------------------------------
  server.resource(
    "error-catalog",
    "savegarage://errors/catalog",
    {
      description:
        "Complete JSON catalog of PS5 Data Transfer and Save Garage error codes (CE-120064-3, CE-107174-0, NW-*, load failures) with step-by-step console recovery paths.",
      mimeType: "application/json",
    },
    async () => ({
      contents: [
        {
          uri: "savegarage://errors/catalog",
          mimeType: "application/json",
          text: JSON.stringify(ERROR_CATALOG, null, 2),
        },
      ],
    })
  );

  server.resource(
    "format-spec",
    "savegarage://formats/spec",
    {
      description:
        "Save Garage share code formats (SG2-, SGP3-, SGV2-, legacy codes), .sgvehicle.json schema specification, and official security guidance.",
      mimeType: "application/json",
    },
    async () => ({
      contents: [
        {
          uri: "savegarage://formats/spec",
          mimeType: "application/json",
          text: JSON.stringify(FORMAT_SPEC, null, 2),
        },
      ],
    })
  );

  server.resource(
    "preset-library",
    "savegarage://presets/library",
    {
      description:
        "The user's local library of saved Lucia/Jason outfits, wardrobe recipes, and vehicle presets.",
      mimeType: "application/json",
    },
    async () => {
      const presets = await listPresets();
      return {
        contents: [
          {
            uri: "savegarage://presets/library",
            mimeType: "application/json",
            text: JSON.stringify({ count: presets.length, presets }, null, 2),
          },
        ],
      };
    }
  );

  // ---------------------------------------------------------------------------
  // MCP Prompts
  // ---------------------------------------------------------------------------
  server.prompt(
    "troubleshoot-transfer",
    "Diagnose a failed or stalled PS5 Data Transfer in Save Garage and walk through recovery safely.",
    {
      errorOrSymptom: z
        .string()
        .describe("Error code or symptom shown on screen (e.g. 'CE-120064-3' or 'File 0 of 5')."),
    },
    ({ errorOrSymptom }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              `My Save Garage PS5 Data Transfer failed with: "${errorOrSymptom}".`,
              "Please call diagnose_ps5_error and preflight_transfer_check, verify whether I have a safe local backup via list_save_backups, and give me an exact, concise checklist to recover without losing my clean GTA VI save.",
            ].join("\n"),
          },
        },
      ],
    })
  );

  server.prompt(
    "safe-save-edit-workflow",
    "Run a safe end-to-end backup, wardrobe/preset prep, and pre-flight check before transferring an edited GTA VI Story Mode save to PS5.",
    {
      goal: z
        .string()
        .describe("What you want to customize (e.g. 'Add Lucia outfits and transfer safely back to PS5')."),
    },
    ({ goal }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              `I want to safely complete this Save Garage workflow: ${goal}`,
              "1. Call discover_save_directories and create a SHA-256 backup of my clean save before any edits.",
              "2. Check any relevant presets (manage_outfit_presets) or wardrobe guidance (lookup_wardrobe_workaround).",
              "3. Run preflight_transfer_check for pc-to-ps5 so I avoid CE-120064-3 and PS Plus Auto-Sync conflicts.",
            ].join("\n"),
          },
        },
      ],
    })
  );

  return server;
}
