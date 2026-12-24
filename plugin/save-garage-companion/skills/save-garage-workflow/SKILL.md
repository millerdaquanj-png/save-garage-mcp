---
name: save-garage-workflow
description: Safe end-to-end GTA VI Story Mode Save Garage workflow — local SHA-256 save backups, PS5 Data Transfer error diagnostics (CE-120064-3, CE-107174-0, NW-*), Lucia/Jason outfit preset management (SG2-), and .sgvehicle.json validation.
---

# Save Garage Companion Workflow

Use this skill whenever the user is working with **Save Garage** (`savegarage.dev`), troubleshooting a PS5 Data Transfer error (such as `CE-120064-3` or stalling at `File 0 of N`), managing Lucia/Jason outfit presets (`SG2-`), or backing up and restoring local GTA VI Story Mode saves.

## 1. Troubleshooting a Failed or Stalled PS5 Transfer

1. Call `diagnose_ps5_error` with the user's error code or symptom (and include `filesTransferred`, `totalFiles`, `autoSyncDisabled`, and `deletedConsoleSave` if known).
2. Call `preflight_transfer_check` (`direction: "pc-to-ps5"`) to inspect active LAN/VPN interfaces and verify whether a managed backup exists.
3. Present the exact PS5 menu paths cleanly, emphasizing:
   - Close GTA VI completely.
   - Disable PS Plus Auto-Sync **first**.
   - Delete the existing GTA VI save from Console Storage.
   - Keep Save Garage open and start **Data Transfer** again on the PS5.

## 2. Backing Up & Restoring Local Saves

1. Call `discover_save_directories` to find Save Garage folders (or pass the user's custom folder path).
2. Before any experimental edit (wardrobe injection, body sliders, NPC swaps) or deleting a console save, call `create_save_backup` to create an immutable, SHA-256 verified snapshot.
3. If an edited save crashes or fails to load in Story Mode, call `list_save_backups` with `verifyIntegrity: true` and then `restore_save_backup` to safely restore a clean snapshot (a pre-restore safety snapshot is automatically created).

## 3. Outfits, Wardrobe Recipes & Share Codes

1. Always validate user-supplied share codes (`SG2-L-...`, `SG2-J-...`, `SGP3-...`, `SGV2-...`) or `.sgvehicle.json` files with `validate_share_code` before saving or sharing them.
2. Use `manage_outfit_presets` to organize Lucia/Jason outfit codes, wardrobe item sequences, and vehicle builds, or to import/export `.sgvehicle.json` bundles.
3. Use `lookup_wardrobe_workaround` when comparing Save Garage's **Wardrobe and Gear** tab against documented in-game wardrobe workarounds and patch limitations.
