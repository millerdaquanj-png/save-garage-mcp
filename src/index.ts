#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createSaveGarageMcpServer } from "./server.js";

async function main(): Promise<void> {
  const server = createSaveGarageMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("[save-garage-mcp] stdio MCP server running");
}

main().catch((err) => {
  console.error("[save-garage-mcp] Fatal startup error:", err);
  process.exit(1);
});
