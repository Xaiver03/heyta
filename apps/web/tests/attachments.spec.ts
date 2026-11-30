import { describe, expect, it } from 'vitest';

import {
  composeModelText,
  isTextLikeFile,
  parseTextFile,
  fileKindOf,
  MAX_TEXT_ATTACH_BYTES,
  MAX_TEXT_ATTACH_CHARS,
  type TextAttachment,
} from '../src/features/ai/attachments.js';

function makeFile(content: string, name: string, type: string): File {
  return new File([content], name, { type });
}

describe('isTextLikeFile', () => {
  it('按扩展名认出常见文本文件（哪怕 MIME 为空）', () => {
    expect(isTextLikeFile(makeFile('a', 'notes.txt', ''))).toBe(true);
    expect(isTextLikeFile(makeFile('a', 'README.md', ''))).toBe(true);
    expect(isTextLikeFile(makeFile('a', 'rows.csv', ''))).toBe(true);
    expect(isTextLikeFile(makeFile('a', 'data.json', 'application/json'))).toBe(true);
    expect(isTextLikeFile(makeFile('a', 'page.html', ''))).toBe(true);
  });

  it('二进制 / 未知类型不算文本', () => {
    expect(isTextLikeFile(makeFile('a', 'doc.pdf', 'application/pdf'))).toBe(false);
    expect(isTextLikeFile(makeFile('a', 'pic.png', 'image/png'))).toBe(false);
    expect(isTextLikeFile(makeFile('a', 'blob.bin', ''))).toBe(false);
  });
});

describe('parseTextFile', () => {
  it('读出文本并给出字符数 / 体积 / 未截断', async () => {
    const result = await parseTextFile(makeFile('hello\nworld', 'n.txt', 'text/plain'));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.attachment.kind).toBe('text');
    expect(result.attachment.name).toBe('n.txt');
    expect(result.attachment.text).toBe('hello\nworld');
    expect(result.attachment.chars).toBe('hello\nworld'.length);
    expect(result.attachment.truncated).toBe(false);
    expect(result.attachment.bytes).toBeGreaterThan(0);
  });

  it('超长文本按上限截断并标 truncated', async () => {
    const long = 'a'.repeat(MAX_TEXT_ATTACH_CHARS + 500);
    const result = await parseTextFile(makeFile(long, 'big.txt', 'text/plain'));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.attachment.truncated).toBe(true);
    expect(result.attachment.chars).toBe(MAX_TEXT_ATTACH_CHARS);
    expect(result.attachment.text.length).toBe(MAX_TEXT_ATTACH_CHARS);
  });

  it('空文件 ⇒ empty', async () => {
    const result = await parseTextFile(makeFile('   \n  ', 'blank.txt', 'text/plain'));
    expect(result).toEqual({ ok: false, error: 'empty' });
  });

  it('非文本类型 ⇒ unsupported-type', async () => {
    const result = await parseTextFile(makeFile('x', 'a.pdf', 'application/pdf'));
    expect(result).toEqual({ ok: false, error: 'unsupported-type' });
  });

  it('超过字节上限 ⇒ unsupported-type（不读进内存）', async () => {
    const file = makeFile('x', 'huge.txt', 'text/plain');
    Object.defineProperty(file, 'size', { value: MAX_TEXT_ATTACH_BYTES + 1 });
    const result = await parseTextFile(file);
    expect(result).toEqual({ ok: false, error: 'unsupported-type' });
  });
});

describe('composeModelText', () => {
  const file: TextAttachment = {
    kind: 'text',
    id: 'a1',
    name: 'notes.txt',
    mediaType: 'text/plain',
    bytes: 10,
    text: 'line one\nline two',
    chars: 16,
    truncated: false,
  };

  it('没有文件时原样返回用户那句话', () => {
    expect(composeModelText('帮我总结', [])).toBe('帮我总结');
  });

  it('有文件时把文件名与原文围进显眼围栏', () => {
    const out = composeModelText('帮我总结', [file]);
    expect(out).toContain('帮我总结');
    expect(out).toContain('=== 文件：notes.txt');
    expect(out).toContain('line one\nline two');
    expect(out).toContain('=== 文件结束 ===');
  });

  it('截断的文件在围栏里注明已截断', () => {
    const out = composeModelText('', [{ ...file, truncated: true }]);
    expect(out).toContain('已截断');
  });
});

describe('fileKindOf', () => {
  it('按扩展名分到正确的文件类型', () => {
    expect(fileKindOf('a.pdf').kind).toBe('pdf');
    expect(fileKindOf('报告.docx').kind).toBe('doc');
    expect(fileKindOf('预算.xlsx').kind).toBe('sheet');
    expect(fileKindOf('deck.pptx').kind).toBe('slide');
    expect(fileKindOf('photo.JPG').kind).toBe('media');
    expect(fileKindOf('clip.mp4').kind).toBe('media');
    expect(fileKindOf('main.ts').kind).toBe('code');
    expect(fileKindOf('data.json').kind).toBe('code');
    expect(fileKindOf('notes.md').kind).toBe('generic');
    expect(fileKindOf('weird').kind).toBe('generic');
  });

  it('扩展名标签：1–4 位字母数字大写，否则 FILE', () => {
    expect(fileKindOf('a.pdf').label).toBe('PDF');
    expect(fileKindOf('报告.docx').label).toBe('DOCX');
    expect(fileKindOf('a.tar.gz').label).toBe('GZ');
    expect(fileKindOf('a.verylongext').label).toBe('FILE');
    expect(fileKindOf('noext').label).toBe('FILE');
  });
});
