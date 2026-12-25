# Save Garage MCP & Antigravity Plugin

An open-source **Model Context Protocol (MCP) server** and **Antigravity plugin bundle** built as a companion for [Save Garage](https://savegarage.dev) (`NotHGM/save-garage`) *Grand Theft Auto VI* Story Mode workflows on PS5 and Xbox.

It helps you safely back up local saves with SHA-256 checksums, diagnose PS5 Data Transfer errors like **`CE-120064-3` ("The PS5 didn't take the save")**, run pre-flight network and console readiness checks, validate `SG2-` / `SGP3-` / `SGV2-` share codes and `.sgvehicle.json` files, and organize Lucia & Jason wardrobe/outfit presets.

> **Important Scope & PS5 Boundaries**
> - **Offline Story Mode only:** Save Garage does not apply to GTA Online and does not unlock PlayStation trophies.
> - **Console actions stay on the PS5:** An MCP server running on macOS/Windows/Linux manages local saves, backups, presets, and diagnostics on your computer—it cannot remotely click PS5 system menus or delete saves on a stock PS5.
> - **Security note:** Official Save Garage never asks you to paste PowerShell, `curl`, or terminal commands from comments or third-party links. `validate_share_code` actively flags and rejects suspicious script payloads.

---

## Features

### 10 MCP Tools
| Tool | Purpose |
| :--- | :--- |
| `build_body_code` | Generates, customizes, or decodes verified `SGBODY1-` body slider codes for Jason & Lucia using Save Garage's `bodysliders.json` spec (8 built-in physiques + custom slider overrides). |
| `diagnose_ps5_error` | Diagnoses `CE-120064-3`, `CE-107174-0`, `NW-*` LAN discovery errors, `File 0 of N` stalls, and load failures with exact PS5 menu paths. |
| `preflight_transfer_check` | Inspects active IPv4 LAN & VPN interfaces, verifies managed backup presence, and checks PS5 readiness before clicking **Send save to PS5**. |
| `discover_save_directories` | Scans default macOS/Windows/Linux Save Garage paths (plus `SAVE_GARAGE_DIR` or a custom path) for saves and `.sgvehicle.json` files. |
| `create_save_backup` | Creates an immutable, timestamped, SHA-256 checksummed snapshot of a local save directory. |
| `list_save_backups` | Lists all managed snapshots and optionally recomputes SHA-256 hashes to verify integrity. |
| `restore_save_backup` | Verifies backup integrity, creates an automatic pre-restore safety snapshot, and restores cleanly. |
| `validate_share_code` | Validates `SG2-L-...`, `SG2-J-...`, `SGP3-...`, `SGV2-...`, legacy `SG1`/`SGP1`/`SGP2`/`SGV1` codes, and `.sgvehicle.json` payloads (<= 1 MB). |
| `manage_outfit_presets` | Saves, searches, deletes, and organizes Lucia/Jason outfits and vehicle presets locally, with `.sgvehicle.json` import/export. |
| `lookup_wardrobe_workaround` | Compares Save Garage's **Wardrobe and Gear** injection workflow with documented post-Patch `1.0.3.1` in-game wardrobe workarounds and limitations. |

### 3 MCP Resources & 2 Prompts
- **Resources:** `savegarage://errors/catalog`, `savegarage://formats/spec`, `savegarage://presets/library`
- **Prompts:** `troubleshoot-transfer`, `safe-save-edit-workflow`

---

## Quick Start

### 1. Build from Source

```bash
git clone https://github.com/millerdaquanj-png/save-garage-mcp.git
cd save-garage-mcp
npm install
npm run build
npm test
```

### 2. Use as an Antigravity Plugin

This repository ships a complete Antigravity plugin bundle under [`plugin/save-garage-companion/`](./plugin/save-garage-companion/) containing `plugin.json`, `mcp_config.json`, `skills/save-garage-workflow/SKILL.md`, `rules/AGENTS.md`, and `assets/logo.svg`.

Install locally:

```bash
cp -R plugin/save-garage-companion ~/.gemini/config/plugins/save-garage-companion
```

Before publishing to npm, update `~/.gemini/config/plugins/save-garage-companion/mcp_config.json` to run your local build:

```json
{
  "mcpServers": {
    "save-garage-companion": {
      "command": "node",
      "args": ["/absolute/path/to/save-garage-mcp/dist/index.js"]
    }
  }
}
```

### 3. Use in Claude Desktop / Cursor / Any MCP Client

```json
{
  "mcpServers": {
    "save-garage-mcp": {
      "command": "node",
      "args": ["/absolute/path/to/save-garage-mcp/dist/index.js"],
      "env": {
        "SAVE_GARAGE_DIR": "/optional/path/to/Save Garage"
      }
    }
  }
}
```

Once published to npm, replace `"command": "node"` with `"command": "npx", "args": ["-y", "save-garage-mcp"]`.

---

## Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `SAVE_GARAGE_DIR` | *(auto-detected)* | Optional path to your local Save Garage data/saves folder. |
| `SAVE_GARAGE_MCP_HOME` | `~/.save-garage-mcp` | Directory where verified backup snapshots (`backups/`) and your preset library (`presets.json`) are stored. |

---

## Publishing to GitHub

```bash
# If using GitHub CLI (gh):
gh repo create save-garage-mcp --public --source=. --remote=origin --push

# Or add an existing empty GitHub remote:
git remote add origin https://github.com/millerdaquanj-png/save-garage-mcp.git
git push -u origin main
```

---

## License

MIT — see [LICENSE](./LICENSE).
