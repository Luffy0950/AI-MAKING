// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { generatePassword, hashPassword, passwordProblem, verifyPassword } from './password';

describe('password', () => {
  it('hashes and verifies', async () => {
    const h = hashPassword('correct horse');
    expect(h).not.toBe('correct horse');
    expect(h).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    expect(verifyPassword('correct horse', h)).toBe(true);
    expect(verifyPassword('wrong', h)).toBe(false);
    expect(verifyPassword('correct horse', 'garbage')).toBe(false);
  });

  it('salts each hash', async () => {
    expect(hashPassword('same-password')).not.toBe(hashPassword('same-password'));
  });

  it('checks length', async () => {
    expect(passwordProblem('1234567')).toBe('Use at least 8 characters.');
    expect(passwordProblem('12345678')).toBeNull();
  });

  it('generates a valid password', async () => {
    const p = generatePassword();
    expect(p).toHaveLength(12);
    expect(p).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789]+$/);
    expect(passwordProblem(p)).toBeNull();
  });
});
