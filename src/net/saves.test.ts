import { describe, expect, it } from 'vitest';
import { saveUrl } from './saves';

describe('save my rabbit (the site side)', () => {
  it('saves on the relay, or wherever ?save= / ?relay= say', () => {
    expect(saveUrl('')).toMatch(/^https:\/\/relay\.gardeninsound\.website\/save\/[\w-]+$/);
    expect(saveUrl('?relay=ws://127.0.0.1:8790')).toMatch(/^http:\/\/127\.0\.0\.1:8790\/save\//);
    expect(saveUrl('?save=/__save/')).toBe('/__save');
  });
});
