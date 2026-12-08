import { describe, expect, it } from 'vitest';
import { loadEnv } from './env';

const required = {
  PORT: '4005',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/notification_db',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  INTERNAL_API_TOKEN: 'b'.repeat(16),
};

describe('loadEnv', () => {
  it('treats an empty RESEND_API_KEY (as docker compose passes it) as unset', () => {
    expect(loadEnv({ ...required, RESEND_API_KEY: '' }).RESEND_API_KEY).toBeUndefined();
  });

  it('accepts a real Resend key', () => {
    expect(loadEnv({ ...required, RESEND_API_KEY: 're_test_123' }).RESEND_API_KEY).toBe(
      're_test_123',
    );
  });

  it('still rejects a key that is not a Resend key', () => {
    expect(() => loadEnv({ ...required, RESEND_API_KEY: 'sk_live_123' })).toThrow(/RESEND_API_KEY/);
  });
});
