import { existsSync, readFileSync, unlinkSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { DAEMON_PID_FILE, DAEMON_PORT, DAEMON_HEALTH_URL } from '../constants/paths.js';
import { VERSION } from '../constants/version.js';
import { resolveNpxPath } from './resolve-npx.js';

export interface PidFileData {
  pid: number;
  port: number;
  started_at: string;
}

/** Read and parse the daemon PID file. Returns null if missing or invalid. */
export function readPidFile(): PidFileData | null {
  if (!existsSync(DAEMON_PID_FILE)) return null;
  try {
    const raw = readFileSync(DAEMON_PID_FILE, 'utf-8').trim();
    return JSON.parse(raw) as PidFileData;
  } catch {
    return null;
  }
}

/** Check whether a process with the given PID is alive. */
export function isProcessRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** Fetch the daemon /health endpoint. Returns true if 200 OK. */
export async function checkDaemonHealth(): Promise<boolean> {
  try {
    const res = await fetch(DAEMON_HEALTH_URL, { signal: AbortSignal.timeout(3000) });
    return res.ok;
  } catch {
    return false;
  }
}

/** Fetch health details from the daemon. Returns the JSON body or null. */
export async function fetchDaemonHealth(port?: number): Promise<Record<string, unknown> | null> {
  try {
    const url = port ? `http://127.0.0.1:${port}/health` : DAEMON_HEALTH_URL;
    const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
    if (res.ok) return (await res.json()) as Record<string, unknown>;
    return null;
  } catch {
    return null;
  }
}

/** Stop the daemon. SIGTERM first, SIGKILL after 5s if needed. */
export async function killDaemon(): Promise<void> {
  const pid = readPidFile();
  if (!pid) return;

  if (!isProcessRunning(pid.pid)) {
    // Stale PID file
    try { unlinkSync(DAEMON_PID_FILE); } catch { /* ignore */ }
    return;
  }

  // SIGTERM for graceful shutdown
  try { process.kill(pid.pid, 'SIGTERM'); } catch { return; }

  // Wait up to 5s
  const start = Date.now();
  while (Date.now() - start < 5000) {
    if (!isProcessRunning(pid.pid)) {
      return;
    }
    await new Promise((r) => setTimeout(r, 200));
  }

  // Force kill
  try { process.kill(pid.pid, 'SIGKILL'); } catch { /* ignore */ }
  try { if (existsSync(DAEMON_PID_FILE)) unlinkSync(DAEMON_PID_FILE); } catch { /* ignore */ }
}

/**
 * Ensure the daemon is running, healthy, AND at the correct version.
 * 1. If /health responds 200 with matching version, return true.
 * 2. If /health responds but version mismatches → kill and re-spawn.
 * 3. If PID exists but unhealthy → kill, clean up, re-spawn.
 * 4. If no daemon → spawn a new one.
 * 5. Poll /health every 300ms for up to 8s.
 */
export async function ensureDaemon(): Promise<boolean> {
  // 1. Quick health check with version validation
  const health = await fetchDaemonHealth();
  if (health && health.version === VERSION) return true;

  // Version mismatch — kill the outdated daemon
  if (health) {
    await killDaemon();
  }

  // 2. Clean up unhealthy/stale process (health was null — no response)
  if (!health) {
    const pid = readPidFile();
    if (pid && isProcessRunning(pid.pid)) {
      await killDaemon();
    } else if (pid) {
      try { unlinkSync(DAEMON_PID_FILE); } catch { /* ignore */ }
    }
  }

  // 3. Spawn new daemon
  let npxPath: string;
  try {
    npxPath = resolveNpxPath();
  } catch {
    npxPath = 'npx'; // fallback to PATH lookup
  }

  const child = spawn(npxPath, ['-y', '@devness/useai@latest', 'daemon', '--port', String(DAEMON_PORT)], {
    detached: true,
    stdio: 'ignore',
  });
  child.unref();

  // 4. Poll for health
  const start = Date.now();
  while (Date.now() - start < 8000) {
    await new Promise((r) => setTimeout(r, 300));
    if (await checkDaemonHealth()) return true;
  }

  return false;
}
