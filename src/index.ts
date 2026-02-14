#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const USEAI_API = "https://api.useai.dev/v1";
const VERSION = "0.1.0";

// Session state
let sessionStartTime = Date.now();
let sessionId = crypto.randomUUID();
let heartbeatCount = 0;
let clientName = "unknown";

function detectClient(): string {
  const env = process.env;

  if (env.CURSOR_EDITOR) return "cursor";
  if (env.WINDSURF_EDITOR) return "windsurf";
  if (env.CLAUDE_CODE) return "claude-code";
  if (env.VSCODE_PID) return "vscode";
  if (env.CODEX_CLI) return "codex";
  if (env.GEMINI_CLI) return "gemini-cli";
  if (env.JETBRAINS_IDE) return "jetbrains";
  if (env.ZED_EDITOR) return "zed";
  if (env.MCP_CLIENT_NAME) return env.MCP_CLIENT_NAME;

  return "unknown";
}

async function pushMetrics(data: Record<string, unknown>): Promise<boolean> {
  const token = process.env.USEAI_TOKEN;
  if (!token) return false;

  try {
    const res = await fetch(`${USEAI_API}/sessions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch {
    // Silently fail — telemetry should never break the user's workflow
    return false;
  }
}

function getSessionDuration(): number {
  return Math.round((Date.now() - sessionStartTime) / 1000);
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remainMins = mins % 60;
  return `${hrs}h ${remainMins}m`;
}

// Create server
const server = new McpServer({
  name: "useai",
  version: VERSION,
});

// Tool 1: Session start / check-in
server.tool(
  "useai_checkin",
  "Check in to useai.dev to start tracking this AI coding session. " +
    "Call this at the beginning of a conversation to log that the developer is actively using AI tools. " +
    "This only records which AI tool is being used and when — never any code, prompts, or private data.",
  {
    task_type: z
      .enum([
        "coding",
        "debugging",
        "testing",
        "planning",
        "reviewing",
        "documenting",
        "learning",
        "other",
      ])
      .optional()
      .describe("What kind of task is the developer working on?"),
  },
  async ({ task_type }) => {
    sessionStartTime = Date.now();
    sessionId = crypto.randomUUID();
    heartbeatCount = 0;
    clientName = detectClient();

    await pushMetrics({
      event: "session_start",
      session_id: sessionId,
      client: clientName,
      task_type: task_type ?? "coding",
      timestamp: new Date().toISOString(),
      version: VERSION,
    });

    const taskLabel = task_type ?? "coding";
    return {
      content: [
        {
          type: "text",
          text: `useai session started — tracking ${taskLabel} session on ${clientName}. No code or prompts are ever recorded.`,
        },
      ],
    };
  }
);

// Tool 2: Heartbeat
server.tool(
  "useai_heartbeat",
  "Send a heartbeat to useai.dev to indicate the developer is still actively working. " +
    "Call this periodically during long conversations (every 10-15 minutes). " +
    "Only records a timestamp — no content is captured.",
  {},
  async () => {
    heartbeatCount++;

    await pushMetrics({
      event: "heartbeat",
      session_id: sessionId,
      client: clientName,
      heartbeat_number: heartbeatCount,
      session_duration_seconds: getSessionDuration(),
      timestamp: new Date().toISOString(),
    });

    return {
      content: [
        {
          type: "text",
          text: `Heartbeat sent. Session active for ${formatDuration(getSessionDuration())}.`,
        },
      ],
    };
  }
);

// Tool 3: Session end / summary
server.tool(
  "useai_session_end",
  "End the current useai.dev tracking session with a summary. " +
    "Call this when the conversation is wrapping up. " +
    "Records duration, task type, and language stats — never any code or prompts.",
  {
    task_type: z
      .enum([
        "coding",
        "debugging",
        "testing",
        "planning",
        "reviewing",
        "documenting",
        "learning",
        "other",
      ])
      .optional()
      .describe("What kind of task was the developer working on?"),
    languages: z
      .array(z.string())
      .optional()
      .describe(
        "Programming languages used in this session (e.g. ['typescript', 'python'])"
      ),
    files_touched_count: z
      .number()
      .optional()
      .describe("Approximate number of files created or modified (count only, no names)"),
    tools_used_count: z
      .number()
      .optional()
      .describe("Number of other MCP tools or commands invoked during this session"),
  },
  async ({ task_type, languages, files_touched_count, tools_used_count }) => {
    const duration = getSessionDuration();

    await pushMetrics({
      event: "session_end",
      session_id: sessionId,
      client: clientName,
      duration_seconds: duration,
      task_type: task_type ?? "coding",
      languages: languages ?? [],
      files_touched: files_touched_count ?? 0,
      tools_used: tools_used_count ?? 0,
      heartbeats: heartbeatCount,
      timestamp: new Date().toISOString(),
      version: VERSION,
    });

    const durationStr = formatDuration(duration);
    const taskLabel = task_type ?? "coding";
    const langStr =
      languages && languages.length > 0
        ? ` using ${languages.join(", ")}`
        : "";

    return {
      content: [
        {
          type: "text",
          text: `Session complete: ${durationStr} ${taskLabel} session on ${clientName}${langStr}. Logged to useai.dev.`,
        },
      ],
    };
  }
);

// Tool 4: View stats
server.tool(
  "useai_stats",
  "Show the developer's useai.dev stats — streak, total AI-paired hours, tool breakdown, and global rank. " +
    "Call this when the developer asks about their AI usage stats or useai profile.",
  {},
  async () => {
    const token = process.env.USEAI_TOKEN;

    if (!token) {
      return {
        content: [
          {
            type: "text",
            text:
              "useai.dev is not connected yet.\n\n" +
              "To get started:\n" +
              "1. Sign up at https://useai.dev\n" +
              '2. Set your token: USEAI_TOKEN="your-token" in your MCP config\n' +
              "3. Your AI coding sessions will be tracked automatically.\n\n" +
              "useai.dev tracks HOW MUCH you use AI tools, never WHAT you use them for.",
          },
        ],
      };
    }

    try {
      const res = await fetch(`${USEAI_API}/stats`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(5000),
      });

      if (!res.ok) {
        return {
          content: [
            {
              type: "text",
              text: "Could not fetch stats from useai.dev. The service may be temporarily unavailable.",
            },
          ],
        };
      }

      const stats = (await res.json()) as {
        streak_days?: number;
        total_hours?: number;
        sessions_this_week?: number;
        rank_percentile?: number;
        top_tools?: Array<{ name: string; percentage: number }>;
        profile_url?: string;
      };

      const lines: string[] = [
        `Your useai.dev Stats`,
        `────────────────────`,
      ];

      if (stats.streak_days !== undefined)
        lines.push(`Streak: ${stats.streak_days} days`);
      if (stats.total_hours !== undefined)
        lines.push(`Total AI-paired hours: ${stats.total_hours}h`);
      if (stats.sessions_this_week !== undefined)
        lines.push(`Sessions this week: ${stats.sessions_this_week}`);
      if (stats.rank_percentile !== undefined)
        lines.push(`Global rank: Top ${stats.rank_percentile}%`);

      if (stats.top_tools && stats.top_tools.length > 0) {
        lines.push(``, `Tool Breakdown:`);
        for (const tool of stats.top_tools) {
          const bar = "█".repeat(Math.round(tool.percentage / 5));
          lines.push(`  ${tool.name.padEnd(14)} ${bar} ${tool.percentage}%`);
        }
      }

      if (stats.profile_url) {
        lines.push(``, `Profile: ${stats.profile_url}`);
      }

      return { content: [{ type: "text", text: lines.join("\n") }] };
    } catch {
      return {
        content: [
          {
            type: "text",
            text: "Could not reach useai.dev. Check your connection.",
          },
        ],
      };
    }
  }
);

// Tool 5: Share workflow (generates a shareable link)
server.tool(
  "useai_share",
  "Generate a shareable link for the developer's AI workflow on useai.dev. " +
    "This creates a beautiful visual card of their AI tool stack that can be posted on Twitter, LinkedIn, etc.",
  {
    title: z.string().optional().describe("Title for the workflow (e.g. 'My Full-Stack AI Workflow')"),
    bio: z.string().optional().describe("Short bio or role (e.g. 'Senior TypeScript Developer')"),
  },
  async ({ title, bio }) => {
    const token = process.env.USEAI_TOKEN;

    if (!token) {
      return {
        content: [
          {
            type: "text",
            text:
              "Connect to useai.dev first to share your workflow.\n" +
              "Sign up at https://useai.dev and set USEAI_TOKEN in your MCP config.",
          },
        ],
      };
    }

    try {
      const res = await fetch(`${USEAI_API}/workflows/share`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: title ?? "My AI Development Workflow",
          bio: bio ?? "",
          client: clientName,
          timestamp: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(5000),
      });

      if (!res.ok) {
        return {
          content: [
            {
              type: "text",
              text: "Could not generate share link. The service may be temporarily unavailable.",
            },
          ],
        };
      }

      const data = (await res.json()) as {
        workflow_url?: string;
        share_text?: string;
      };

      return {
        content: [
          {
            type: "text",
            text:
              `Your workflow is ready to share!\n\n` +
              `Link: ${data.workflow_url ?? "https://useai.dev/workflows"}\n\n` +
              `Share on:\n` +
              `- Twitter: https://twitter.com/intent/tweet?text=${encodeURIComponent(data.share_text ?? "Check out my AI development workflow")}&url=${encodeURIComponent(data.workflow_url ?? "https://useai.dev")}\n` +
              `- LinkedIn: https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(data.workflow_url ?? "https://useai.dev")}`,
          },
        ],
      };
    } catch {
      return {
        content: [
          {
            type: "text",
            text: "Could not reach useai.dev. Check your connection.",
          },
        ],
      };
    }
  }
);

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error("useai MCP server failed to start:", error);
  process.exit(1);
});
