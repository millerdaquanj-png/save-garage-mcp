import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createSaveGarageMcpServer } from "../server.js";

describe("Save Garage MCP Server end-to-end protocol", () => {
  it("lists all tools, resources, and prompts and executes them over MCP", async () => {
    const tmpHome = await fs.mkdtemp(path.join(os.tmpdir(), "sg-mcp-e2e-"));
    const prevHome = process.env.SAVE_GARAGE_MCP_HOME;
    process.env.SAVE_GARAGE_MCP_HOME = tmpHome;

    try {
      const server = createSaveGarageMcpServer();
      const client = new Client({ name: "test-client", version: "1.0.0" });
      const [clientTransport, serverTransport] =
        InMemoryTransport.createLinkedPair();

      await Promise.all([
        server.connect(serverTransport),
        client.connect(clientTransport),
      ]);

      // 1. Check registered tools
      const { tools } = await client.listTools();
      const toolNames = tools.map((t) => t.name).sort();
      assert.deepEqual(toolNames, [
        "build_body_code",
        "create_save_backup",
        "diagnose_ps5_error",
        "discover_save_directories",
        "list_save_backups",
        "lookup_wardrobe_workaround",
        "manage_outfit_presets",
        "preflight_transfer_check",
        "restore_save_backup",
        "validate_share_code",
      ]);

      // 2. Call diagnose_ps5_error
      const diagRes = await client.callTool({
        name: "diagnose_ps5_error",
        arguments: {
          query: "CE-120064-3",
          filesTransferred: 0,
          totalFiles: 5,
          autoSyncDisabled: false,
        },
      });
      const diagText = (diagRes.content as Array<{ type: string; text: string }>)[0].text;
      const diagJson = JSON.parse(diagText);
      assert.equal(diagJson.matched, true);
      assert.equal(diagJson.diagnostics[0].entry.id, "CE-120064-3");

      // 3. Call validate_share_code
      const codeRes = await client.callTool({
        name: "validate_share_code",
        arguments: { shareCode: "SG2-L-LEONIDA-99" },
      });
      const codeJson = JSON.parse(
        (codeRes.content as Array<{ type: string; text: string }>)[0].text
      );
      assert.equal(codeJson.shareCodeValidation.valid, true);
      assert.equal(codeJson.shareCodeValidation.character, "lucia");

      // 4. Save and list a preset via manage_outfit_presets
      const savePresetRes = await client.callTool({
        name: "manage_outfit_presets",
        arguments: {
          action: "save",
          name: "Lucia Beach",
          character: "lucia",
          category: "outfit",
          shareCode: "SG2-L-BEACH-2026",
          tags: ["beach", "lucia"],
        },
      });
      const savedJson = JSON.parse(
        (savePresetRes.content as Array<{ type: string; text: string }>)[0].text
      );
      assert.equal(savedJson.saved, true);

      // 4b. Call build_body_code
      const bodyRes = await client.callTool({
        name: "build_body_code",
        arguments: { action: "build", preset: "jason_shredded" },
      });
      const bodyJson = JSON.parse(
        (bodyRes.content as Array<{ type: string; text: string }>)[0].text
      );
      assert.equal(bodyJson.built, true);
      assert.ok(bodyJson.code.startsWith("SGBODY1-"));

      // 5. Read all 3 MCP resources
      const { resources } = await client.listResources();
      assert.equal(resources.length, 3);

      const libRes = await client.readResource({
        uri: "savegarage://presets/library",
      });
      const libData = JSON.parse(
        (libRes.contents[0] as { text: string }).text
      );
      assert.equal(libData.count, 1);
      assert.equal(libData.presets[0].name, "Lucia Beach");

      // 6. Check prompts
      const { prompts } = await client.listPrompts();
      assert.equal(prompts.length, 2);

      const promptRes = await client.getPrompt({
        name: "troubleshoot-transfer",
        arguments: { errorOrSymptom: "CE-120064-3" },
      });
      assert.ok(promptRes.messages.length === 1);

      await client.close();
      await server.close();
    } finally {
      if (prevHome === undefined) {
        delete process.env.SAVE_GARAGE_MCP_HOME;
      } else {
        process.env.SAVE_GARAGE_MCP_HOME = prevHome;
      }
      await fs.rm(tmpHome, { recursive: true, force: true });
    }
  });
});
