# useai

**Track your AI-assisted development workflow.** Local-first MCP server that records usage metrics across all your AI coding tools — with zero network calls.

[![npm version](https://img.shields.io/npm/v/@devness/useai.svg)](https://www.npmjs.com/package/@devness/useai)

## What is useai?

useai is a lightweight [MCP (Model Context Protocol)](https://modelcontextprotocol.io/) server that tracks how you use AI coding tools — Cursor, Claude Code, Windsurf, GitHub Copilot, and more.

It records **how much** you use AI tools, never **what** you use them for. Think of it like a fitness tracker for your development workflow — it knows you coded for 2 hours, not what you built.

### Local-first by design

- **Zero network calls** — the MCP server writes everything to `~/.useai/` on your machine
- **Ed25519 signed hash chain** — every record is cryptographically signed for tamper evidence
- **Stats auto-sync** — daily aggregate stats sync automatically in the background (opt-out via `useai config --no-sync`)
- **Milestones are manual** — only published when you run `useai publish`

### What gets tracked (locally)
- Which AI tool you're using (Cursor, Claude Code, etc.)
- Session duration
- Task type (coding, testing, debugging, etc.)
- Programming languages used
- File count (number only, never names)
- Milestones (generic descriptions of completed work)

### What is NEVER tracked
- Your code, prompts, or responses
- File names or paths
- Repository or project names
- Any private or sensitive data

> Milestone descriptions are also privacy-filtered — the AI is instructed to use only generic terms like "Implemented user authentication", never project-specific details.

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
      "args": ["-y", "@devness/useai"]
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
      "args": ["-y", "@devness/useai"]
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
        "args": ["-y", "@devness/useai"]
      }
    }
  }
}
```

> **Note:** No token or API key needed for the MCP server. It runs 100% locally. Authentication is only required when you want to sync stats to useai.dev via the CLI.

## MCP Tools

All tools are 100% local. Zero network calls.

| Tool | Description |
|------|-------------|
| `useai_session_start` | Start tracking a session. Records tool and task type to local chain. |
| `useai_heartbeat` | Periodic ping during long sessions. Local only. |
| `useai_session_end` | End session, capture milestones, create cryptographically sealed summary. |

## Data Architecture

```
~/.useai/
├── keystore.json          # Encrypted Ed25519 signing key
├── config.json            # Settings (milestone_tracking, auto_sync)
├── data/
│   ├── active/            # Running session chains (one per MCP instance)
│   │   └── {session_id}.jsonl
│   ├── sealed/            # Completed session chains (moved here on session end)
│   │   └── {session_id}.jsonl
│   ├── sessions.json      # Sealed session summaries
│   └── milestones.json    # Local milestones (publish via CLI)
```

## CLI Commands (sync & publish)

Network operations and local dashboards are handled by the CLI, not the MCP server:

```bash
useai stats              # Local stats: streak, hours, tools, languages
useai status             # Transparency dashboard: see everything stored
useai sync               # Force an immediate sync (normally automatic daily)
useai publish            # Publish selected milestones to your profile
useai publish --attach   # Attach screenshots/videos during publish
useai config --no-sync   # Disable auto-sync
useai serve              # Start local web UI on localhost:3456
```

## Your Profile

Once you sync, visit your profile at **useai.dev/@username** to see:

- Activity heatmap (GitHub-style)
- AI-paired coding hours (🟢 Verified or 🟡 Unverified)
- Tool distribution
- Streak and global rank
- Published milestones with verified build times
- Product showcases (screenshots/videos)

## Privacy

useai is designed with privacy as its core architecture — not just a policy:

- **Local-first** — MCP server makes zero network calls. Everything stays on your machine.
- **Open source** — audit exactly what is recorded
- **Cryptographic chain** — Ed25519 signed records for tamper evidence
- **Auto-sync is opt-out** — stats sync daily in background; disable with `useai config --no-sync`
- **Milestones require explicit publish** — only shared when you run `useai publish`
- **Privacy-filtered milestones** — AI is instructed to use generic descriptions only, no project-specific details
- **Full transparency** — `useai status` shows everything stored on your machine
- **You own your data** — export or delete everything at any time

## Links

- Website: [useai.dev](https://useai.dev)
- npm: [@devness/useai](https://www.npmjs.com/package/@devness/useai)
- Alias: [useai-dev](https://www.npmjs.com/package/useai-dev) (also available as `npx useai-dev`)

## License

MIT
