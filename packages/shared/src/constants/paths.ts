import { join } from 'node:path';
import { homedir } from 'node:os';

export const USEAI_DIR = join(homedir(), '.useai');
export const DATA_DIR = join(USEAI_DIR, 'data');
export const ACTIVE_DIR = join(DATA_DIR, 'active');
export const SEALED_DIR = join(DATA_DIR, 'sealed');
export const KEYSTORE_FILE = join(USEAI_DIR, 'keystore.json');
export const CONFIG_FILE = join(USEAI_DIR, 'config.json');
export const SESSIONS_FILE = join(DATA_DIR, 'sessions.json');
export const MILESTONES_FILE = join(DATA_DIR, 'milestones.json');
