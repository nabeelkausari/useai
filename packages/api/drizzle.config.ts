import { defineConfig } from 'drizzle-kit';
export default defineConfig({
  schema: './src/database/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL || 'postgresql://useai:useai_dev@localhost:5532/useai',
  },
});
