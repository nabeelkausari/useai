import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { AiTool } from './tools.js';

// Mock the tools module
vi.mock('./tools.js', () => ({
  AI_TOOLS: [] as AiTool[],
  resolveTools: vi.fn(),
  USEAI_INSTRUCTIONS_TEXT: 'mock instructions text',
}));

// Mock inquirer prompts
vi.mock('@inquirer/prompts', () => ({
  checkbox: vi.fn(),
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

function createMockTool(overrides: Partial<AiTool> = {}): AiTool {
  return {
    id: 'claude',
    name: 'Claude Code',
    detect: vi.fn(() => true),
    isConfigured: vi.fn(() => false),
    getConfigPath: vi.fn(() => '/home/user/.config/claude/config.json'),
    install: vi.fn(),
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
  });

  describe('default install flow', () => {
    it('triggers installFlow when no special flags are given', async () => {
      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      vi.mocked(checkbox).mockResolvedValue(['claude']);

      await runSetup([]);

      expect(tool.detect).toHaveBeenCalled();
    });

    it('installs all unconfigured tools with auto-yes', async () => {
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

      await runSetup(['-y']);

      expect(tool1.install).toHaveBeenCalled();
      expect(tool2.install).toHaveBeenCalled();
    });

    it('re-installs already-configured tools to update instructions in auto-yes mode', async () => {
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

      await runSetup(['-y']);

      expect(configured.install).toHaveBeenCalled();
      expect(unconfigured.install).toHaveBeenCalled();
    });

    it('shows message when no AI tools are detected', async () => {
      const tool = createMockTool({
        detect: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup(['-y']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('No AI tools detected');
    });

    it('shows message when all detected tools are already configured', async () => {
      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => true),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup(['-y']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('already configured');
    });

    it('handles installation errors gracefully', async () => {
      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
        install: vi.fn(() => {
          throw new Error('Write failed');
        }),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup(['-y']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('Write failed');
    });

    it('prompts user for tool selection without -y flag', async () => {
      const tool = createMockTool({
        id: 'claude',
        name: 'Claude Code',
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      vi.mocked(checkbox).mockResolvedValue(['claude']);

      await runSetup([]);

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

    it('handles user cancelling the install prompt', async () => {
      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      vi.mocked(checkbox).mockRejectedValue(new Error('User cancelled'));

      await runSetup([]);

      expect(tool.install).not.toHaveBeenCalled();
    });

    it('shows no tools selected message when user deselects all', async () => {
      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      vi.mocked(checkbox).mockResolvedValue([]);

      await runSetup([]);

      expect(tool.install).not.toHaveBeenCalled();
      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('No tools selected');
    });

    it('reports configuring count and done message', async () => {
      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup(['-y']);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('Configuring 1 tool');
      expect(output).toContain('Done!');
    });
  });

  describe('-y / --yes auto-yes mode', () => {
    it('accepts -y as auto-yes shorthand', async () => {
      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup(['-y']);

      expect(checkbox).not.toHaveBeenCalled();
      expect(tool.install).toHaveBeenCalled();
    });

    it('accepts --yes as auto-yes long form', async () => {
      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup(['--yes']);

      expect(checkbox).not.toHaveBeenCalled();
      expect(tool.install).toHaveBeenCalled();
    });
  });

  describe('explicit tool names via resolveTools', () => {
    it('resolves explicit tool names and installs unconfigured ones', async () => {
      const tool = createMockTool({
        id: 'cursor',
        name: 'Cursor',
        isConfigured: vi.fn(() => false),
        getConfigPath: vi.fn(() => '/home/user/.cursor/config.json'),
      });

      vi.mocked(resolveTools).mockReturnValue({
        matched: [tool],
        unmatched: [],
      });

      await runSetup(['cursor']);

      expect(resolveTools).toHaveBeenCalledWith(['cursor']);
      expect(tool.install).toHaveBeenCalled();
    });

    it('updates already configured tools in explicit mode', async () => {
      const tool = createMockTool({
        id: 'claude',
        name: 'Claude Code',
        isConfigured: vi.fn(() => true),
      });

      vi.mocked(resolveTools).mockReturnValue({
        matched: [tool],
        unmatched: [],
      });

      await runSetup(['claude']);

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

    it('shortens path in install flow output', async () => {
      process.env['HOME'] = '/home/testuser';

      const tool = createMockTool({
        detect: vi.fn(() => true),
        isConfigured: vi.fn(() => false),
        getConfigPath: vi.fn(() => '/home/testuser/.cursor/mcp.json'),
      });
      (AI_TOOLS as AiTool[]).push(tool);

      await runSetup(['-y']);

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

    it('handles empty args array', async () => {
      // No tools detected → shows scanning message and "no tools detected"
      await runSetup([]);

      const output = consoleSpy.mock.calls.map((c) => c[0]).join('\n');
      expect(output).toContain('Scanning');
    });
  });

  describe('multiple tools in install/remove flow', () => {
    it('installs multiple tools and shows plural done message', async () => {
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

      await runSetup(['-y']);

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
        install: vi.fn(() => {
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