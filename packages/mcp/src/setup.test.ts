import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { AiTool, ConfigFormat } from './tools.js';

// Mock the tools module
vi.mock('./tools.js', () => ({
  AI_TOOLS: [] as AiTool[],
  resolveTools: vi.fn(),
  MCP_HTTP_URL: 'http://127.0.0.1:19200/mcp',
  USEAI_INSTRUCTIONS_TEXT: 'mock instructions text',
}));

// Mock inquirer prompts
vi.mock('@inquirer/prompts', () => ({
  checkbox: vi.fn(),
}));

// Mock @useai/shared daemon functions
vi.mock('@useai/shared', () => ({
  DAEMON_PORT: 19200,
  ensureDaemon: vi.fn(async () => true),
  killDaemon: vi.fn(async () => {}),
  installAutostart: vi.fn(),
  removeAutostart: vi.fn(),
  isAutostartInstalled: vi.fn(() => false),
  detectPlatform: vi.fn(() => 'macos'),
}));

// Mock chalk to pass-through strings for easier assertion
vi.mock('chalk', () => {
  const passthrough = (s: string) => s;
  const handler: ProxyHandler<any> = {
    get(_target, _prop) {
      const fn: any = passthrough;
      return new Proxy(fn, {
        apply(_t, _this, args) {
          return passthrough(args[0]);
        },
        get: handler.get,
      });
    },
    apply(_target, _this, args) {
      return passthrough(args[0]);
    },
  };
  return { default: new Proxy(passthrough, handler) };
});

import { runSetup } from './setup.js';
import { AI_TOOLS, resolveTools } from './tools.js';
import { checkbox } from '@inquirer/prompts';
import { ensureDaemon, killDaemon, installAutostart, removeAutostart, isAutostartInstalled } from '@useai/shared';

function createMockTool(overrides: Partial<AiTool> = {}): AiTool {
  return {
    id: 'claude',
    name: 'Claude Code',
    configFormat: 'standard' as ConfigFormat,
    supportsUrl: true,
    detect: vi.fn(() => true),
    isConfigured: vi.fn(() => false),
    getConfigPath: vi.fn(() => '/home/user/.config/claude/config.json'),
    install: vi.fn(),
    installHttp: vi.fn(),
    remove: vi.fn(),
    getManualHint: vi.fn(() => null),
    ...overrides,
  };
}

describe('setup', () => {
  let consoleSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    // Default: AI_TOOLS is empty, resolveTools returns nothing
    (AI_TOOLS as AiTool[]).length = 0;
    vi.mocked(resolveTools).mockReturnValue({ matched: [], unmatched: [] });
    // Default: daemon starts successfully
    vi.mocked(ensureDaemon).mockResolvedValue(true);
    vi.mocked(killDaemon).mockResolvedValue();
    vi.mocked(installAutostart).mockImplementation(() => {});
    vi.mocked(removeAutostart).mockImplementation(() => {});
    vi.mocked(isAutostartInstalled).mockReturnValue(false);
  });

  afterEach(() => {
    consoleSpy.mockRestore();
    vi.restoreAllMocks();
  });

  describe('--help flag', () => {
    it('prints usage information and returns without further action', async () => {
      await runSetup(['--help']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('Usage:');
      expect(output).toContain('--remove');
      expect(output).toContain('--status');
      expect(output).toContain('--yes');
      expect(output).toContain('--help');
    });

    it('prints help with short flag -h', async () => {
      await runSetup(['-h']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('Usage:');
    });

    it('prioritizes help over other flags', async () => {
      await runSetup(['--help', '--status', '--remove']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('Usage:');
      // Should not invoke showStatus or removeFlow logic
      expect(output).not.toContain('MCP Status');
    });
  });

  describe('--status flag', () => {
    it('calls showStatus and displays header', async () => {
      const tool = createMockTool();
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup(['--status']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('AI Tool MCP Status');
    });

    it('shows configured tools with checkmark', async () => {
      const tool = createMockTool({
        isConfigured: vi.fn(() => true),
        getConfigPath: vi.fn(() => '/home/user/.config/claude/config.json'),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup(['--status']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('Configured');
    });

    it('shows unconfigured tools as not set up', async () => {
      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
        getConfigPath: vi.fn(() => '/home/user/.config/cursor/config.json'),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup(['--status']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('Not set up');
    });

    it('shows undetected tools as not found', async () => {
      const tool = createMockTool({
        detect: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup(['--status']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('Not found');
    });
  });

  describe('--remove flag', () => {
    it('triggers removeFlow and removes configured tools with auto-yes', async () => {
      const tool = createMockTool({
        isConfigured: vi.fn(() => true),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup(['--remove', '-y']);

      expect(tool.remove).toHaveBeenCalled();
      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('Removed from');
    });

    it('shows message when no tools are configured for removal', async () => {
      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup(['--remove', '-y']);

      expect(tool.remove).not.toHaveBeenCalled();
      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('not configured');
    });

    it('prompts user for selection when not using auto-yes', async () => {
      const tool = createMockTool({
        id: 'cursor',
        name: 'Cursor',
        isConfigured: vi.fn(() => true),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      vi.mocked(checkbox).mockResolvedValue(['cursor']);

      await runSetup(['--remove']);

      expect(checkbox).toHaveBeenCalled();
      expect(tool.remove).toHaveBeenCalled();
    });

    it('handles user cancelling the prompt', async () => {
      const tool = createMockTool({
        isConfigured: vi.fn(() => true),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      vi.mocked(checkbox).mockRejectedValue(new Error('User cancelled'));

      await runSetup(['--remove']);

      expect(tool.remove).not.toHaveBeenCalled();
    });

    it('handles removal errors gracefully', async () => {
      const tool = createMockTool({
        isConfigured: vi.fn(() => true),
        remove: vi.fn(() => {
          throw new Error('Permission denied');
        }),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup(['--remove', '-y']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('Permission denied');
    });

    it('stops daemon and removes autostart on --remove', async () => {
      vi.mocked(isAutostartInstalled).mockReturnValue(true);
      const tool = createMockTool({ isConfigured: vi.fn(() => true) });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup(['--remove', '-y']);

      expect(killDaemon).toHaveBeenCalled();
      expect(removeAutostart).toHaveBeenCalled();
    });
  });

  describe('default daemon-first install flow', () => {
    it('calls ensureDaemon when no special flags are given', async () => {
      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup([]);

      expect(ensureDaemon).toHaveBeenCalled();
      expect(tool.detect).toHaveBeenCalled();
    });

    it('installs HTTP config for URL-supporting tools when daemon starts', async () => {
      const tool = createMockTool({
        id: 'claude',
        name: 'Claude Code',
        supportsUrl: true,
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup([]);

      expect(tool.installHttp).toHaveBeenCalled();
      expect(tool.install).not.toHaveBeenCalled();
    });

    it('installs stdio config for tools without URL support', async () => {
      const tool = createMockTool({
        id: 'zed',
        name: 'Zed',
        supportsUrl: false,
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup([]);

      expect(tool.install).toHaveBeenCalled();
      expect(tool.installHttp).not.toHaveBeenCalled();
    });

    it('falls back to stdio when daemon fails to start', async () => {
      vi.mocked(ensureDaemon).mockResolvedValue(false);

      const tool = createMockTool({
        supportsUrl: true,
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup([]);

      expect(tool.install).toHaveBeenCalled();
      expect(tool.installHttp).not.toHaveBeenCalled();
      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('falling back to stdio');
    });

    it('installs autostart when daemon starts successfully', async () => {
      const tool = createMockTool({ detect: vi.fn(() => true) });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup([]);

      expect(installAutostart).toHaveBeenCalled();
    });

    it('skips autostart when daemon fails', async () => {
      vi.mocked(ensureDaemon).mockResolvedValue(false);
      const tool = createMockTool({ detect: vi.fn(() => true) });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup([]);

      expect(installAutostart).not.toHaveBeenCalled();
    });

    it('shows message when no AI tools are detected', async () => {
      const tool = createMockTool({
        detect: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup([]);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('No AI tools detected');
    });

    it('handles installation errors gracefully', async () => {
      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
        installHttp: vi.fn(() => {
          throw new Error('Write failed');
        }),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup([]);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('Write failed');
    });

    it('shows daemon mode in done message', async () => {
      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup([]);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('Done!');
      expect(output).toContain('daemon mode');
    });
  });

  describe('--stdio legacy install flow', () => {
    it('triggers stdio installFlow with --stdio flag', async () => {
      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      vi.mocked(checkbox).mockResolvedValue(['claude']);

      await runSetup(['--stdio']);

      expect(tool.install).toHaveBeenCalled();
      expect(ensureDaemon).not.toHaveBeenCalled();
    });

    it('installs all unconfigured tools with --stdio -y', async () => {
      const tool1 = createMockTool({
        id: 'claude',
        name: 'Claude Code',
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      const tool2 = createMockTool({
        id: 'cursor',
        name: 'Cursor',
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool1, tool2);

      await runSetup(['--stdio', '-y']);

      expect(tool1.install).toHaveBeenCalled();
      expect(tool2.install).toHaveBeenCalled();
    });

    it('re-installs already-configured tools to update instructions in --stdio -y mode', async () => {
      const configured = createMockTool({
        id: 'claude',
        name: 'Claude Code',
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => true),
      });
      const unconfigured = createMockTool({
        id: 'cursor',
        name: 'Cursor',
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(configured, unconfigured);

      await runSetup(['--stdio', '-y']);

      expect(configured.install).toHaveBeenCalled();
      expect(unconfigured.install).toHaveBeenCalled();
    });

    it('shows message when no AI tools are detected in stdio mode', async () => {
      const tool = createMockTool({
        detect: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup(['--stdio', '-y']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('No AI tools detected');
    });

    it('shows message when all detected tools are already configured in stdio mode', async () => {
      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => true),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup(['--stdio', '-y']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('already configured');
    });

    it('prompts user for tool selection without -y in stdio mode', async () => {
      const tool = createMockTool({
        id: 'claude',
        name: 'Claude Code',
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      vi.mocked(checkbox).mockResolvedValue(['claude']);

      await runSetup(['--stdio']);

      expect(checkbox).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Select tools to configure:',
          choices: expect.arrayContaining([
            expect.objectContaining({ name: 'Claude Code', value: 'claude', checked: true }),
          ]),
        }),
      );
      expect(tool.install).toHaveBeenCalled();
    });

    it('handles user cancelling the install prompt in stdio mode', async () => {
      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      vi.mocked(checkbox).mockRejectedValue(new Error('User cancelled'));

      await runSetup(['--stdio']);

      expect(tool.install).not.toHaveBeenCalled();
    });

    it('shows no tools selected message when user deselects all in stdio mode', async () => {
      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      vi.mocked(checkbox).mockResolvedValue([]);

      await runSetup(['--stdio']);

      expect(tool.install).not.toHaveBeenCalled();
      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('No tools selected');
    });

    it('reports configuring count and done message in stdio mode', async () => {
      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup(['--stdio', '-y']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('Configuring 1 tool');
      expect(output).toContain('Done!');
    });

    it('handles installation errors gracefully in stdio mode', async () => {
      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
        install: vi.fn(() => {
          throw new Error('Write failed');
        }),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup(['--stdio', '-y']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('Write failed');
    });
  });

  describe('explicit tool names via resolveTools', () => {
    it('resolves explicit tool names and installs them via daemon', async () => {
      const tool = createMockTool({
        id: 'cursor',
        name: 'Cursor',
        supportsUrl: true,
        isConfigured: vi.fn(() => false),
        getConfigPath: vi.fn(() => '/home/user/.cursor/config.json'),
      });

      vi.mocked(resolveTools).mockReturnValue({
        matched: [tool],
        unmatched: [],
      });

      await runSetup(['cursor']);

      expect(resolveTools).toHaveBeenCalledWith(['cursor']);
      expect(tool.installHttp).toHaveBeenCalled();
    });

    it('installs explicit tools via stdio with --stdio flag', async () => {
      const tool = createMockTool({
        id: 'claude',
        name: 'Claude Code',
        isConfigured: vi.fn(() => true),
      });

      vi.mocked(resolveTools).mockReturnValue({
        matched: [tool],
        unmatched: [],
      });

      await runSetup(['claude', '--stdio']);

      expect(tool.install).toHaveBeenCalled();
      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('updated');
    });

    it('handles explicit tool removal with --remove', async () => {
      const tool = createMockTool({
        id: 'cursor',
        name: 'Cursor',
        isConfigured: vi.fn(() => true),
      });

      vi.mocked(resolveTools).mockReturnValue({
        matched: [tool],
        unmatched: [],
      });

      await runSetup(['cursor', '--remove']);

      expect(tool.remove).toHaveBeenCalled();
    });

    it('skips unconfigured tools when removing in explicit mode', async () => {
      const tool = createMockTool({
        id: 'cursor',
        name: 'Cursor',
        isConfigured: vi.fn(() => false),
      });

      vi.mocked(resolveTools).mockReturnValue({
        matched: [tool],
        unmatched: [],
      });

      await runSetup(['cursor', '--remove']);

      expect(tool.remove).not.toHaveBeenCalled();
      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('not configured');
    });

    it('shows status for specific tools with --status', async () => {
      const tool = createMockTool({
        id: 'claude',
        name: 'Claude Code',
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => true),
        getConfigPath: vi.fn(() => '/home/user/.config/claude/config.json'),
      });

      vi.mocked(resolveTools).mockReturnValue({
        matched: [tool],
        unmatched: [],
      });

      await runSetup(['claude', '--status']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('AI Tool MCP Status');
      expect(output).toContain('Configured');
    });
  });

  describe('unknown tool error handling', () => {
    it('prints error for a single unknown tool and returns early', async () => {
      vi.mocked(resolveTools).mockReturnValue({
        matched: [],
        unmatched: ['nonexistent'],
      });

      await runSetup(['nonexistent']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('Unknown tool');
      expect(output).toContain('nonexistent');
      expect(output).toContain('Available:');
    });

    it('prints error for multiple unknown tools with plural label', async () => {
      vi.mocked(resolveTools).mockReturnValue({
        matched: [],
        unmatched: ['badtool1', 'badtool2'],
      });

      await runSetup(['badtool1', 'badtool2']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('Unknown tools');
      expect(output).toContain('badtool1');
      expect(output).toContain('badtool2');
    });

    it('does not proceed with install when unmatched tools exist', async () => {
      const matched = createMockTool({ id: 'claude', name: 'Claude Code' });

      vi.mocked(resolveTools).mockReturnValue({
        matched: [matched],
        unmatched: ['badtool'],
      });

      await runSetup(['claude', 'badtool']);

      expect(matched.install).not.toHaveBeenCalled();
      expect(matched.installHttp).not.toHaveBeenCalled();
    });

    it('lists available tool IDs in error message', async () => {
      const availableTools = [
        createMockTool({ id: 'claude', name: 'Claude Code' }),
        createMockTool({ id: 'cursor', name: 'Cursor' }),
      ];
      (AI_TOOLS as AiTool[]).push(...availableTools);

      vi.mocked(resolveTools).mockReturnValue({
        matched: [],
        unmatched: ['wrong'],
      });

      await runSetup(['wrong']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('claude');
      expect(output).toContain('cursor');
    });
  });

  describe('shortenPath helper', () => {
    const originalHome = process.env['HOME'];

    afterEach(() => {
      if (originalHome !== undefined) {
        process.env['HOME'] = originalHome;
      }
    });

    it('replaces HOME prefix with tilde in status output', async () => {
      process.env['HOME'] = '/home/testuser';

      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => true),
        getConfigPath: vi.fn(() => '/home/testuser/.config/claude/config.json'),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup(['--status']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('~/.config/claude/config.json');
      expect(output).not.toContain('/home/testuser/.config/claude/config.json');
    });

    it('leaves path unchanged when it does not start with HOME', async () => {
      process.env['HOME'] = '/home/testuser';

      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => true),
        getConfigPath: vi.fn(() => '/etc/config/tool.json'),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup(['--status']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('/etc/config/tool.json');
    });

    it('leaves path unchanged when HOME is empty', async () => {
      process.env['HOME'] = '';

      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => true),
        getConfigPath: vi.fn(() => '/home/someone/.config/tool.json'),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup(['--status']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('/home/someone/.config/tool.json');
    });

    it('shortens path in stdio install flow output', async () => {
      process.env['HOME'] = '/home/testuser';

      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
        getConfigPath: vi.fn(() => '/home/testuser/.cursor/mcp.json'),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup(['--stdio', '-y']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('~/.cursor/mcp.json');
    });
  });

  describe('flag parsing', () => {
    it('separates flags from tool names correctly', async () => {
      const tool = createMockTool({ id: 'claude', name: 'Claude Code' });

      vi.mocked(resolveTools).mockReturnValue({
        matched: [tool],
        unmatched: [],
      });

      await runSetup(['claude', '-y', '--status']);

      // Should pass only non-flag args to resolveTools
      expect(resolveTools).toHaveBeenCalledWith(['claude']);
    });

    it('handles empty args array (daemon mode)', async () => {
      await runSetup([]);

      // Default daemon flow: calls ensureDaemon
      expect(ensureDaemon).toHaveBeenCalled();
    });

    it('handles empty args array with --stdio flag', async () => {
      await runSetup(['--stdio']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('Scanning');
    });
  });

  describe('multiple tools in install/remove flow', () => {
    it('installs multiple tools via daemon and shows done message', async () => {
      const tool1 = createMockTool({
        id: 'claude',
        name: 'Claude Code',
        supportsUrl: true,
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      const tool2 = createMockTool({
        id: 'cursor',
        name: 'Cursor',
        supportsUrl: true,
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool1, tool2);

      await runSetup([]);

      expect(tool1.installHttp).toHaveBeenCalled();
      expect(tool2.installHttp).toHaveBeenCalled();
      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('2 tools');
    });

    it('installs multiple tools via stdio with --stdio -y', async () => {
      const tool1 = createMockTool({
        id: 'claude',
        name: 'Claude Code',
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      const tool2 = createMockTool({
        id: 'cursor',
        name: 'Cursor',
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool1, tool2);

      await runSetup(['--stdio', '-y']);

      expect(tool1.install).toHaveBeenCalled();
      expect(tool2.install).toHaveBeenCalled();
      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('2 tools');
    });

    it('removes multiple tools with auto-yes', async () => {
      const tool1 = createMockTool({
        id: 'claude',
        name: 'Claude Code',
        isConfigured: vi.fn(() => true),
      });
      const tool2 = createMockTool({
        id: 'cursor',
        name: 'Cursor',
        isConfigured: vi.fn(() => true),
      });
      (AI_TOOLS as AiTool[]).push(tool1, tool2);

      await runSetup(['--remove', '-y']);

      expect(tool1.remove).toHaveBeenCalled();
      expect(tool2.remove).toHaveBeenCalled();
      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('2 tools');
    });
  });

  describe('explicit remove error handling', () => {
    it('handles removal errors in explicit mode gracefully', async () => {
      const tool = createMockTool({
        id: 'cursor',
        name: 'Cursor',
        isConfigured: vi.fn(() => true),
        remove: vi.fn(() => {
          throw new Error('Cannot delete file');
        }),
      });

      vi.mocked(resolveTools).mockReturnValue({
        matched: [tool],
        unmatched: [],
      });

      await runSetup(['cursor', '--remove']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('Cannot delete file');
    });
  });

  describe('explicit install error handling', () => {
    it('handles install errors in explicit mode gracefully', async () => {
      const tool = createMockTool({
        id: 'cursor',
        name: 'Cursor',
        isConfigured: vi.fn(() => false),
        installHttp: vi.fn(() => {
          throw new Error('Disk full');
        }),
      });

      vi.mocked(resolveTools).mockReturnValue({
        matched: [tool],
        unmatched: [],
      });

      await runSetup(['cursor']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('Disk full');
    });
  });

  describe('remove flow no-tools-selected path', () => {
    it('shows no tools selected when user deselects all in remove prompt', async () => {
      const tool = createMockTool({
        isConfigured: vi.fn(() => true),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      vi.mocked(checkbox).mockResolvedValue([]);

      await runSetup(['--remove']);

      expect(tool.remove).not.toHaveBeenCalled();
      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('No tools selected');
    });
  });
});
