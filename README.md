# useai

**Track your AI-assisted development workflow.** MCP server that records usage metrics across all your AI coding tools.

[![npm version](https://img.shields.io/npm/v/@devness/useai.svg)](https://www.npmjs.com/package/@devness/useai)

## What is useai?

useai is a lightweight [MCP (Model Context Protocol)](https://modelcontextprotocol.io/) server that tracks how you use AI coding tools — Cursor, Claude Code, Windsurf, GitHub Copilot, and more.

It records **how much** you use AI tools, never **what** you use them for. Think of it like a fitness tracker for your development workflow — it knows you coded for 2 hours, not what you built.

### What gets tracked
- Which AI tool you're using (Cursor, Claude Code, etc.)
- Session duration
- Task type (coding, testing, debugging, etc.)
- Programming languages used
- File count (number only, never names)

### What is NEVER tracked
- Your code, prompts, or responses
- File names or paths
- Repository or project names
- Any private or sensitive data

## Quick Start

### Install in Claude Code

```bash
claude mcp add useai -- npx -y @devness/useai
```

### Install in Cursor

Add to your Cursor MCP settings (`.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "useai": {
      "command": "npx",
      "args": ["-y", "@devness/useai"],
      "env": {
        "USEAI_TOKEN": "your-token-from-useai.dev"
      }
    }
  }
}
```

### Install in Windsurf

Add to your Windsurf MCP config:

```json
{
  "mcpServers": {
    "useai": {
      "command": "npx",
      "args": ["-y", "@devness/useai"],
      "env": {
        "USEAI_TOKEN": "your-token-from-useai.dev"
      }
    }
  }
}
```

### Install in VS Code

Add to your VS Code MCP settings:

```json
{
  "mcp": {
    "servers": {
      "useai": {
        "command": "npx",
        "args": ["-y", "@devness/useai"],
        "env": {
          "USEAI_TOKEN": "your-token-from-useai.dev"
        }
      }
    }
  }
}
```

## MCP Tools

| Tool | Description |
|------|-------------|
| `useai_checkin` | Start tracking a session. Records which tool and task type. |
| `useai_heartbeat` | Periodic ping during long sessions. |
| `useai_session_end` | End session with summary metrics. |
| `useai_stats` | View your streak, hours, rank, and tool breakdown. |
| `useai_share` | Generate a shareable workflow card for social media. |

## Your Profile

Once connected, visit your profile at **useai.dev/@username** to see:

- Activity heatmap (GitHub-style)
- AI-paired coding hours
- Tool distribution
- Streak and global rank
- Shareable workflow card

## Privacy

useai is designed with privacy as a core principle:

- **Open source** — audit exactly what data is sent
- **Opt-in only** — nothing is tracked without your explicit setup
- **No code access** — the MCP server never reads your files or prompts
- **Transparent metrics** — only timestamps, durations, and counts
- **You own your data** — delete your account and all data is removed

## Links

- Website: [useai.dev](https://useai.dev)
- npm: [@devness/useai](https://www.npmjs.com/package/@devness/useai)
- Alias: [useai-dev](https://www.npmjs.com/package/useai-dev) (also available as `npx useai-dev`)

## License

MIT
