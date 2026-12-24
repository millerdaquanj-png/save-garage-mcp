# Save Garage Companion (Antigravity Plugin)

This directory is a ready-to-install **Antigravity plugin bundle** that packages:

- **MCP Server (`mcp_config.json`)**: `save-garage-companion` running `save-garage-mcp` over stdio
- **Skill (`skills/save-garage-workflow/SKILL.md`)**: Guided Save Garage backup, preset, and PS5 Data Transfer troubleshooting workflow
- **Rules (`rules/AGENTS.md`)**: Always-on safety guardrails (Story Mode only, backup-first, Auto-Sync ordering, anti-scam share-code checks)

## Installing Locally in Antigravity

Copy this folder into your global Antigravity plugins directory:

```bash
cp -R plugin/save-garage-companion ~/.gemini/config/plugins/save-garage-companion
```

If you haven't published `save-garage-mcp` to npm yet, build the repo (`npm run build`) and update `~/.gemini/config/plugins/save-garage-companion/mcp_config.json` to point directly to your local `dist/index.js`:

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
