/**
 * MCP Session ID → UseAI Session ID mapping file.
 *
 * Persists the relationship between MCP transport session IDs and UseAI
 * session IDs so that after a daemon restart, stale `useai_end` calls
 * can be recovered and the session properly sealed with milestones/evaluation.
 */
import { join } from 'node:path';
import { DATA_DIR, readJson, writeJson } from '@useai/shared';

const MCP_MAP_FILE = join(DATA_DIR, 'mcp-map.json');

type McpMap = Record<string, string>; // mcpSessionId → useaiSessionId

export function readMcpMap(): McpMap {
  return readJson<McpMap>(MCP_MAP_FILE, {});
}

export function writeMcpMapping(mcpSessionId: string | null, useaiSessionId: string): void {
  if (!mcpSessionId) return;
  const map = readMcpMap();
  map[mcpSessionId] = useaiSessionId;
  writeJson(MCP_MAP_FILE, map);
}

export function removeMcpMapping(mcpSessionId: string | null): void {
  if (!mcpSessionId) return;
  const map = readMcpMap();
  if (mcpSessionId in map) {
    delete map[mcpSessionId];
    writeJson(MCP_MAP_FILE, map);
  }
}

/** Remove all MCP map entries pointing to the given UseAI session ID. */
export function removeMcpMappingByUseaiId(useaiSessionId: string): void {
  const map = readMcpMap();
  let changed = false;
  for (const [mcpId, sessionId] of Object.entries(map)) {
    if (sessionId === useaiSessionId) {
      delete map[mcpId];
      changed = true;
    }
  }
  if (changed) writeJson(MCP_MAP_FILE, map);
}
