import { AI_CLIENT_ENV_VARS } from '../constants/clients.js';

export function detectClient(): string {
  const env = process.env;
  for (const [envVar, clientName] of Object.entries(AI_CLIENT_ENV_VARS)) {
    if (env[envVar]) return clientName;
  }
  if (env.MCP_CLIENT_NAME) return env.MCP_CLIENT_NAME;
  return 'unknown';
}
