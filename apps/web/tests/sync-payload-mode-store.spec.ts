import { describe, expect, it } from 'vitest';

import { writeEncryptionModeFor } from '../src/features/sync/store.js';

/**
 * 普通用户不需要口令 —— 这条钉的正是它：
 * 账号是明文（readable，`payloadMode='plain'`）时必须选 `plain` 写模式；
 * 只有加密账号（`e2ee`）或模式未知时才走 vault（未知按加密 fail-closed）。
 * 把 `writeEncryptionModeFor` 改坏，这里会红。
 */
describe('writeEncryptionModeFor（载荷模式 → 写模式）', () => {
  it('🔴 readable / plain ⇒ 明文写（不需要口令）', () => {
    expect(writeEncryptionModeFor('plain')).toBe('plain');
  });
  it('e2ee ⇒ vault（需要口令）', () => {
    expect(writeEncryptionModeFor('e2ee')).toBe('vault');
  });
  it('未知 ⇒ vault（fail-closed，绝不因为没读到就写明文）', () => {
    expect(writeEncryptionModeFor(undefined)).toBe('vault');
  });
});
