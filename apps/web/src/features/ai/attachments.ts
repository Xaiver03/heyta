/**
 * 助手输入框的**附件**：图片之外的"文件"这一支
 * ==============================================
 *
 * ## 为什么要有这个文件
 *
 * 图片走多模态（`image-encode.ts`：压到出境预算内、base64 发给模型看图）。
 * 但用户"复制粘贴一个东西"里，**相当一部分是文本文件**（`.md` / `.txt` / `.csv` /
 * `.json` …）。旧版把它们**静默丢掉**（剪贴板只收 `image/*`，文件选择框也只 `accept` 图片），
 * 表现就是"我粘贴了/选了文件，什么反应都没有"。
 *
 * 这一支把**能读成文本的文件**读出来、随消息作为上下文发给助手 —— 也就是用户说的
 * "粘贴文件，然后它直接解析"。解析（理解/抽取/改写成任务）由模型完成；这里只负责
 * "把文件变成干净的文本 + 一条如实的元数据"。
 *
 * ## 边界（在册，不装作没有）
 *
 * · **二进制文档（PDF / DOCX / 图片以外的 Office）不在这里解析**：本仓没有、也
 *   不为一件事引入 PDF/Office 解析依赖（AGENTS §3.1 第三方可维护性门槛 + 体积）。
 *   它们会落到 `unsupported-type`，界面**如实说**"这个类型还不支持"，而不是假装收下。
 * · 文本按字符上限**截断**（`MAX_TEXT_ATTACH_CHARS`），并给用户一句"已截断"。
 *   理由是出境预算是字节（`MAX_ASSISTANT_EGRESS_BYTES = 200_000`），一张几十万字的
 *   日志/表格会把整个请求顶穿、连带把同一条消息里的提问也发不出去。
 */

import { type EncodedImage } from './image-encode.js';

/** 一条**图片**附件：多模态出境的图片（在 `EncodedImage` 之上补 id / name）。 */
export interface ImageAttachment extends EncodedImage {
  readonly kind: 'image';
  readonly id: string;
  /** 展示用文件名。剪贴板没带名字时用占位（见 `attachmentDisplayName`）。 */
  readonly name: string;
}

/** 一条**文本文件**附件：已读成文本、可直接进 prompt。 */
export interface TextAttachment {
  readonly kind: 'text';
  readonly id: string;
  readonly name: string;
  readonly mediaType: string;
  /** 原始文件字节数（服务端/界面显示用，不是截断后的长度）。 */
  readonly bytes: number;
  /** 读出来的文本（可能已按上限截断）。 */
  readonly text: string;
  /** `text` 的字符数（截断后）。 */
  readonly chars: number;
  /** 原始文本超过上限、被截断过没有。 */
  readonly truncated: boolean;
}

export type Attachment = ImageAttachment | TextAttachment;

/** 收下一个文件时可能失败的原因。**每种对应界面上一句不同的话**，不许合并。 */
export type AttachmentFileError =
  /** 文本文件读失败（权限 / 编码）。 */
  | 'read-failed'
  /** 文件是空的 / 只有空白。 */
  | 'empty'
  /** 这个扩展名/类型不在可解析的白名单里（PDF / DOCX / 音视频 …）。 */
  | 'unsupported-type';

/** 文本附件原文的字符上限（截断用）。见文件头「边界」第二条。 */
export const MAX_TEXT_ATTACH_CHARS = 16_000;

/** 单个文本文件的原始字节上限。超过直接拒（不读进内存）。 */
export const MAX_TEXT_ATTACH_BYTES = 5 * 1024 * 1024;

/** 一条消息里最多几个文本附件。图片另有 `IMAGE_BUDGET.maxImagesPerRequest` 管。 */
export const MAX_TEXT_ATTACHMENTS = 5;

/** 认作文本的 MIME（`text/*` 之外还要显式列，因为 json/xml 不挂在 `text/` 下）。 */
const TEXT_MIME_TYPES = new Set<string>([
  'application/json',
  'application/xml',
  'application/yaml',
  'application/x-yaml',
  'application/toml',
  'application/javascript',
  'application/x-javascript',
  'application/sql',
]);

/** 认作文本的扩展名。**只列"读出来是人能看懂的文本"的那一批**。 */
const TEXT_EXTENSIONS = new Set<string>([
  'txt', 'md', 'markdown', 'csv', 'tsv', 'json', 'jsonl', 'ndjson',
  'xml', 'html', 'htm', 'yaml', 'yml', 'log', 'ini', 'conf', 'toml',
  'ts', 'tsx', 'js', 'jsx', 'css', 'scss', 'sql', 'sh', 'py', 'rb', 'go', 'rs',
]);

/** 文件类型（决定附件 chip 上那枚文件图标的颜色与扩展名文字）。 */
export type FileKind = 'doc' | 'sheet' | 'slide' | 'pdf' | 'media' | 'code' | 'generic';

/** 扩展名 → 文件类型。类别对齐 WeKnora 的 getFileIcon（word/excel/ppt/pdf/image/code/sound）。 */
const KIND_BY_EXTENSION: Readonly<Record<string, FileKind>> = {
  // 文档
  doc: 'doc', docx: 'doc', rtf: 'doc', odt: 'doc', pages: 'doc', epub: 'doc',
  // 表格
  xls: 'sheet', xlsx: 'sheet', csv: 'sheet', tsv: 'sheet', ods: 'sheet', numbers: 'sheet',
  // 演示
  ppt: 'slide', pptx: 'slide', odp: 'slide', key: 'slide',
  // PDF
  pdf: 'pdf',
  // 图片 / 音视频
  png: 'media', jpg: 'media', jpeg: 'media', webp: 'media', gif: 'media', bmp: 'media',
  tiff: 'media', tif: 'media', svg: 'media', heic: 'media', avif: 'media',
  mp3: 'media', wav: 'media', m4a: 'media', flac: 'media', ogg: 'media', aac: 'media',
  mp4: 'media', mov: 'media', avi: 'media', mkv: 'media', webm: 'media',
  // 代码 / 结构化文本
  js: 'code', mjs: 'code', cjs: 'code', jsx: 'code', ts: 'code', tsx: 'code',
  json: 'code', jsonl: 'code', xml: 'code', html: 'code', htm: 'code',
  css: 'code', scss: 'code', less: 'code', yaml: 'code', yml: 'code', toml: 'code',
  ini: 'code', conf: 'code', sh: 'code', bash: 'code', zsh: 'code',
  py: 'code', rb: 'code', go: 'code', rs: 'code', java: 'code', c: 'code', cpp: 'code',
  h: 'code', cs: 'code', php: 'code', sql: 'code',
};

/**
 * 从文件名得出文件类型与图标上要写的扩展名标签。
 *
 * 标签规则与 WeKnora 一致：扩展名是 1–4 位字母数字就大写显示（PDF / MD / CSV），
 * 否则退回 `FILE` —— 不把奇怪的文件名片段塞进 7px 的小标签里。
 */
export function fileKindOf(name: string): { readonly kind: FileKind; readonly label: string } {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  const kind = KIND_BY_EXTENSION[ext] ?? 'generic';
  const label = /^[a-z0-9]{1,4}$/.test(ext) ? ext.toUpperCase() : 'FILE';
  return { kind, label };
}

/** 这个 `File` 能不能按文本解析（只做类型判定，不读内容）。 */
export function isTextLikeFile(file: File): boolean {
  if (file.type.startsWith('text/')) return true;
  if (TEXT_MIME_TYPES.has(file.type)) return true;
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return TEXT_EXTENSIONS.has(ext);
}

let attachmentSeq = 0;

/** 生成一个附件 id（仅界面内用，不落库、不惜同步；重复即可，见文件头 ADR-0005）。 */
export function nextAttachmentId(): string {
  attachmentSeq += 1;
  return `att-${String(Date.now())}-${String(attachmentSeq)}`;
}

/** `File` 的展示名：剪贴板里的图片常常没有名字，用占位而不是空字符串。 */
export function attachmentDisplayName(file: File, imagePlaceholder: string): string {
  const trimmed = file.name.trim();
  return trimmed === '' ? imagePlaceholder : trimmed;
}

/** 读一个文件为文本。用 `FileReader`（jsdom 的 Blob 没有 `.text()`）。 */
function readFileText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('read-failed'));
    reader.readAsText(file);
  });
}

export type ParseTextFileResult =
  | { readonly ok: true; readonly attachment: TextAttachment }
  | { readonly ok: false; readonly error: AttachmentFileError };

/**
 * 把一个文本文件读成 {@link TextAttachment}。
 *
 * 不抛异常：所有失败都变成 {@link AttachmentFileError}，界面据此说一句人话。
 */
export async function parseTextFile(file: File): Promise<ParseTextFileResult> {
  if (!isTextLikeFile(file)) return { ok: false, error: 'unsupported-type' };
  if (file.size > MAX_TEXT_ATTACH_BYTES) return { ok: false, error: 'unsupported-type' };

  let raw: string;
  try {
    raw = await readFileText(file);
  } catch {
    return { ok: false, error: 'read-failed' };
  }

  const text = raw.trim();
  if (text === '') return { ok: false, error: 'empty' };

  const truncated = text.length > MAX_TEXT_ATTACH_CHARS;
  const body = truncated ? text.slice(0, MAX_TEXT_ATTACH_CHARS) : text;

  return {
    ok: true,
    attachment: {
      kind: 'text',
      id: nextAttachmentId(),
      name: attachmentDisplayName(file, 'file'),
      mediaType: file.type === '' ? 'text/plain' : file.type,
      bytes: file.size,
      text: body,
      chars: body.length,
      truncated,
    },
  };
}

/**
 * 把"用户敲的字 + 随附文件文本"拼成**发给模型的那一段**。
 *
 * ⚠️ 它拼出来的是**只有模型看得到的**文本，界面气泡里显示的是用户敲的那几个字
 * （外加附件 chip），不是这一整段 —— 否则用户会以为自己打了几万字。
 *
 * 分隔用显眼的 `=== 文件：… ===` 围栏，让模型分得清"用户的话"与"文件原文"。
 */
export function composeModelText(typed: string, files: readonly TextAttachment[]): string {
  if (files.length === 0) return typed;
  const blocks = files.map((file) => {
    const meta = file.truncated
      ? `（内容较长，已截断至前 ${String(file.chars)} 字）`
      : `（共 ${String(file.chars)} 字）`;
    return `=== 文件：${file.name}${meta} ===\n${file.text}\n=== 文件结束 ===`;
  });
  const intro = '用户随消息附上了以下文件内容，请直接基于这些内容理解并完成任务：';
  return [typed, intro, ...blocks].filter((part) => part !== '').join('\n\n');
}
