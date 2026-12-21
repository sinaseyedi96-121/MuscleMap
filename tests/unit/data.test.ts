import { describe, expect, it } from 'vitest';
import { formatIssue, runChecks } from '../../scripts/lib/checks';

// Same checks as `npm run validate`. Set MUSCLEMAP_PARTIAL=1 while content is still being written.
describe('content in data/', { timeout: 30_000 }, () => {
  it('passes every data check', () => {
    const { issues } = runChecks({ partial: process.env.MUSCLEMAP_PARTIAL === '1' });
    const errors = issues.filter((i) => i.level === 'error').map(formatIssue);
    expect(errors).toEqual([]);
  });
});
