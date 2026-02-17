export const TOOL_COLORS: Record<string, string> = {
  'claude-code': '#d4a04a',
  cursor: '#00b4d8',
  copilot: '#6e40c9',
  windsurf: '#38bdf8',
  'github-copilot': '#6e40c9',
  aider: '#4ade80',
  continue: '#f97316',
  cody: '#ff6b6b',
  tabby: '#a78bfa',
  roo: '#f472b6',
  gemini: '#4285f4',
};

export const TOOL_DISPLAY_NAMES: Record<string, string> = {
  'claude-code': 'Claude Code',
  cursor: 'Cursor',
  copilot: 'GitHub Copilot',
  windsurf: 'Windsurf',
  'github-copilot': 'GitHub Copilot',
  aider: 'Aider',
  continue: 'Continue',
  cody: 'Sourcegraph Cody',
  tabby: 'TabbyML',
  roo: 'Roo Code',
  mcp: 'MCP Client',
  gemini: 'Gemini',
};

export const TOOL_INITIALS: Record<string, string> = {
  'claude-code': 'CC',
  cursor: 'Cu',
  copilot: 'CP',
  windsurf: 'WS',
  'github-copilot': 'CP',
  aider: 'Ai',
  continue: 'Co',
  cody: 'Cy',
  tabby: 'Tb',
  roo: 'Ro',
  mcp: 'MC',
  gemini: 'Ge',
};

/** Map client keys to SVG icon paths in /public */
export const TOOL_ICONS: Record<string, string> = {
  'claude-code': '/claude.svg',
  gemini: '/gemini.svg',
};

/**
 * Normalize a raw client string to a known key.
 * Handles variants like "gemini-cli-mcp-client" → "gemini".
 */
const KNOWN_CLIENTS = Object.keys(TOOL_COLORS);
export function resolveClient(raw: string): string {
  if (TOOL_COLORS[raw]) return raw;
  // Prefix match: longest known key that the raw string starts with
  const match = KNOWN_CLIENTS
    .filter((k) => raw.startsWith(k))
    .sort((a, b) => b.length - a.length)[0];
  return match ?? raw;
}

export const CATEGORY_COLORS: Record<string, string> = {
  feature: '#4ade80',
  bugfix: '#f87171',
  refactor: '#a78bfa',
  test: '#38bdf8',
  docs: '#fbbf24',
  setup: '#6b655c',
  deployment: '#f97316',
  other: '#9c9588',
};
