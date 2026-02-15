import { vi, describe, it, expect, beforeEach } from 'vitest';
import type { UseaiConfig } from '@useai/shared/types';

vi.mock('@useai/shared/utils', () => ({
  readJson: vi.fn(),
  writeJson: vi.fn(),
}));

vi.mock('@useai/shared/constants', () => ({
  CONFIG_FILE: '/mock/home/.useai/config.json',
  DEFAULT_CONFIG: {
    milestone_tracking: true,
    auto_sync: true,
  },
  DEFAULT_SYNC_INTERVAL_HOURS: 24,
}));

import { readJson, writeJson } from '@useai/shared/utils';
import { getConfig, saveConfig, updateConfig } from './config.service';

const mockedReadJson = vi.mocked(readJson);
const mockedWriteJson = vi.mocked(writeJson);

const DEFAULT_USEAI_CONFIG: UseaiConfig = {
  milestone_tracking: true,
  auto_sync: true,
  sync_interval_hours: 24,
};

describe('config.service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getConfig', () => {
    it('returns the default config when the config file is missing', () => {
      mockedReadJson.mockReturnValue(DEFAULT_USEAI_CONFIG);

      const config = getConfig();

      expect(mockedReadJson).toHaveBeenCalledWith(
        '/mock/home/.useai/config.json',
        expect.objectContaining({
          milestone_tracking: true,
          auto_sync: true,
          sync_interval_hours: 24,
        }),
      );
      expect(config).toEqual({
        milestone_tracking: true,
        auto_sync: true,
        sync_interval_hours: 24,
      });
    });

    it('returns persisted config when the config file exists', () => {
      const savedConfig: UseaiConfig = {
        milestone_tracking: false,
        auto_sync: true,
        sync_interval_hours: 12,
        auth: {
          token: 'tok_abc123',
          user: { id: 'usr_001', email: 'dev@useai.dev' },
        },
        last_sync_at: '2026-02-14T10:30:00Z',
      };
      mockedReadJson.mockReturnValue(savedConfig);

      const config = getConfig();

      expect(config).toEqual(savedConfig);
      expect(config.auth?.token).toBe('tok_abc123');
      expect(config.milestone_tracking).toBe(false);
      expect(config.sync_interval_hours).toBe(12);
    });

    it('passes the CONFIG_FILE path and default fallback to readJson', () => {
      mockedReadJson.mockReturnValue(DEFAULT_USEAI_CONFIG);

      getConfig();

      expect(mockedReadJson).toHaveBeenCalledTimes(1);
      const [path, fallback] = mockedReadJson.mock.calls[0];
      expect(path).toBe('/mock/home/.useai/config.json');
      expect(fallback).toEqual({
        milestone_tracking: true,
        auto_sync: true,
        sync_interval_hours: 24,
      });
    });
  });

  describe('saveConfig', () => {
    it('persists the full config to the CONFIG_FILE path', () => {
      const config: UseaiConfig = {
        milestone_tracking: true,
        auto_sync: false,
        sync_interval_hours: 48,
        auth: {
          token: 'tok_xyz789',
          user: { id: 'usr_002', email: 'admin@useai.dev', username: 'admin' },
        },
      };

      saveConfig(config);

      expect(mockedWriteJson).toHaveBeenCalledTimes(1);
      expect(mockedWriteJson).toHaveBeenCalledWith(
        '/mock/home/.useai/config.json',
        config,
      );
    });

    it('persists a minimal config without optional fields', () => {
      const config: UseaiConfig = {
        milestone_tracking: true,
        auto_sync: true,
        sync_interval_hours: 24,
      };

      saveConfig(config);

      expect(mockedWriteJson).toHaveBeenCalledWith(
        '/mock/home/.useai/config.json',
        {
          milestone_tracking: true,
          auto_sync: true,
          sync_interval_hours: 24,
        },
      );
    });

    it('persists config with all optional fields populated', () => {
      const config: UseaiConfig = {
        milestone_tracking: false,
        auto_sync: false,
        sync_interval_hours: 6,
        auth: {
          token: 'tok_full',
          user: { id: 'usr_003', email: 'full@useai.dev', username: 'fulluser' },
        },
        last_sync_at: '2026-02-15T08:00:00Z',
      };

      saveConfig(config);

      const writtenConfig = mockedWriteJson.mock.calls[0][1] as UseaiConfig;
      expect(writtenConfig.auth?.user.username).toBe('fulluser');
      expect(writtenConfig.last_sync_at).toBe('2026-02-15T08:00:00Z');
      expect(writtenConfig.sync_interval_hours).toBe(6);
    });
  });

  describe('updateConfig', () => {
    it('merges partial updates with the existing config', () => {
      mockedReadJson.mockReturnValue({
        milestone_tracking: true,
        auto_sync: true,
        sync_interval_hours: 24,
      });

      const result = updateConfig({ auto_sync: false });

      expect(result).toEqual({
        milestone_tracking: true,
        auto_sync: false,
        sync_interval_hours: 24,
      });
    });

    it('saves the merged config to disk', () => {
      mockedReadJson.mockReturnValue({
        milestone_tracking: true,
        auto_sync: true,
        sync_interval_hours: 24,
      });

      updateConfig({ sync_interval_hours: 12 });

      expect(mockedWriteJson).toHaveBeenCalledTimes(1);
      expect(mockedWriteJson).toHaveBeenCalledWith(
        '/mock/home/.useai/config.json',
        {
          milestone_tracking: true,
          auto_sync: true,
          sync_interval_hours: 12,
        },
      );
    });

    it('adds new optional fields to an existing config', () => {
      mockedReadJson.mockReturnValue({
        milestone_tracking: true,
        auto_sync: true,
        sync_interval_hours: 24,
      });

      const result = updateConfig({
        auth: {
          token: 'tok_new',
          user: { id: 'usr_010', email: 'new@useai.dev' },
        },
        last_sync_at: '2026-02-15T12:00:00Z',
      });

      expect(result.auth?.token).toBe('tok_new');
      expect(result.auth?.user.email).toBe('new@useai.dev');
      expect(result.last_sync_at).toBe('2026-02-15T12:00:00Z');
      expect(result.milestone_tracking).toBe(true);
      expect(result.sync_interval_hours).toBe(24);
    });

    it('overwrites existing nested fields with update values', () => {
      mockedReadJson.mockReturnValue({
        milestone_tracking: true,
        auto_sync: true,
        sync_interval_hours: 24,
        auth: {
          token: 'tok_old',
          user: { id: 'usr_010', email: 'old@useai.dev' },
        },
      });

      const result = updateConfig({
        auth: {
          token: 'tok_refreshed',
          user: { id: 'usr_010', email: 'old@useai.dev', username: 'updateduser' },
        },
      });

      expect(result.auth?.token).toBe('tok_refreshed');
      expect(result.auth?.user.username).toBe('updateduser');
    });

    it('applies multiple field updates simultaneously', () => {
      mockedReadJson.mockReturnValue({
        milestone_tracking: true,
        auto_sync: true,
        sync_interval_hours: 24,
      });

      const result = updateConfig({
        milestone_tracking: false,
        auto_sync: false,
        sync_interval_hours: 1,
      });

      expect(result).toEqual({
        milestone_tracking: false,
        auto_sync: false,
        sync_interval_hours: 1,
      });
      expect(mockedWriteJson).toHaveBeenCalledWith(
        '/mock/home/.useai/config.json',
        {
          milestone_tracking: false,
          auto_sync: false,
          sync_interval_hours: 1,
        },
      );
    });

    it('returns the updated config object', () => {
      mockedReadJson.mockReturnValue({
        milestone_tracking: true,
        auto_sync: true,
        sync_interval_hours: 24,
      });

      const result = updateConfig({ sync_interval_hours: 48 });

      expect(result.sync_interval_hours).toBe(48);
      expect(result.milestone_tracking).toBe(true);
      expect(result.auto_sync).toBe(true);
    });

    it('handles empty updates by returning the existing config unchanged', () => {
      const existingConfig: UseaiConfig = {
        milestone_tracking: false,
        auto_sync: true,
        sync_interval_hours: 8,
        last_sync_at: '2026-02-10T00:00:00Z',
      };
      mockedReadJson.mockReturnValue(existingConfig);

      const result = updateConfig({});

      expect(result).toEqual(existingConfig);
      expect(mockedWriteJson).toHaveBeenCalledWith(
        '/mock/home/.useai/config.json',
        existingConfig,
      );
    });
  });
});