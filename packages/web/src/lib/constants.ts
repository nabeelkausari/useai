export const TOOL_COLORS: Record<string, string> = {
  "claude-code": "#d4a04a",
  cursor: "#00b4d8",
  copilot: "#6e40c9",
  windsurf: "#38bdf8",
  "github-copilot": "#6e40c9",
  aider: "#4ade80",
  continue: "#f97316",
  cody: "#ff6b6b",
  tabby: "#a78bfa",
  roo: "#f472b6",
};

export const TOOL_DISPLAY_NAMES: Record<string, string> = {
  "claude-code": "Claude Code",
  cursor: "Cursor",
  copilot: "GitHub Copilot",
  windsurf: "Windsurf",
  "github-copilot": "GitHub Copilot",
  aider: "Aider",
  continue: "Continue",
  cody: "Sourcegraph Cody",
  tabby: "TabbyML",
  roo: "Roo Code",
};

export const CATEGORY_COLORS: Record<string, string> = {
  feature: "#4ade80",
  bugfix: "#f87171",
  refactor: "#a78bfa",
  test: "#38bdf8",
  docs: "#fbbf24",
  setup: "#6b655c",
  deployment: "#f97316",
  other: "#9c9588",
};

export const ALL_TOOLS = [
  {
    id: "claude-code",
    name: "Claude Code",
    description: "Anthropic's agentic CLI for coding with Claude",
  },
  {
    id: "cursor",
    name: "Cursor",
    description: "AI-powered code editor built on VS Code",
  },
  {
    id: "copilot",
    name: "GitHub Copilot",
    description: "AI pair programmer by GitHub and OpenAI",
  },
  {
    id: "windsurf",
    name: "Windsurf",
    description: "AI-native IDE by Codeium",
  },
  {
    id: "aider",
    name: "Aider",
    description: "AI pair programming in your terminal",
  },
  {
    id: "continue",
    name: "Continue",
    description: "Open-source AI code assistant for VS Code & JetBrains",
  },
  {
    id: "cody",
    name: "Sourcegraph Cody",
    description: "AI coding assistant with codebase context",
  },
  {
    id: "tabby",
    name: "TabbyML",
    description: "Self-hosted AI coding assistant",
  },
  {
    id: "roo",
    name: "Roo Code",
    description: "AI coding assistant for VS Code",
  },
];
