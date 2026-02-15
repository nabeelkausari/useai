import React from 'react';
import type { RenderCardJobData } from '../card.processor';

export function ShareCard(data: RenderCardJobData) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        backgroundColor: '#0f172a',
        color: '#f8fafc',
        padding: '60px',
        fontFamily: 'sans-serif',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
        }}
      >
        <div
          style={{
            display: 'flex',
            fontSize: '24px',
            color: '#94a3b8',
            marginBottom: '8px',
          }}
        >
          useai.dev
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: '48px',
            fontWeight: 700,
            marginBottom: '40px',
          }}
        >
          This is how I UseAI
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            gap: '40px',
            marginBottom: '40px',
          }}
        >
          <StatBox label="Sessions" value={String(data.totalSessions)} />
          <StatBox label="Tokens" value={formatNumber(data.totalTokens)} />
          <StatBox label="Streak" value={`${data.streak} days`} />
        </div>

        <div
          style={{
            display: 'flex',
            fontSize: '20px',
            color: '#94a3b8',
          }}
        >
          @{data.username}
        </div>
      </div>
    </div>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: '#1e293b',
        borderRadius: '12px',
        padding: '24px 32px',
      }}
    >
      <div style={{ display: 'flex', fontSize: '14px', color: '#94a3b8', marginBottom: '4px' }}>
        {label}
      </div>
      <div style={{ display: 'flex', fontSize: '36px', fontWeight: 700 }}>{value}</div>
    </div>
  );
}

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}
