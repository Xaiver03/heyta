/**
 * 附件 chip 上的**文件图标**：一张纸 + 彩色扩展名小标签，按文件类型着色。
 *
 * 形状参照 WeKnora 的 `ArtifactFileIcon`（`frontend/src/views/chat/components/ArtifactFileIcon.vue`：
 * 纸张轮廓 + 折角 + 两条内容线 + 底部一枚写着扩展名的色块）。差别只在**取值**：
 * WeKnora 用一串裸 hex（#5381c4 / #419781 …）按类型写死；这里颜色一律走
 * `--ht-color-file-*`（design system 语义 token，亮暗各一套），几何（路径、描边、
 * 字号）作为 SVG 属性内联，避免在 CSS 里落裸 px。
 *
 * 为什么放在 web 壳而不是 `packages/ui`：它只服务这一个附件 chip（纯展示、无平台差异），
 * 现在没有第二个消费方。等真有第二处要用，再上提到共享层。
 */

import { fileKindOf, type FileKind } from './attachments.js';

const KIND_CLASS: Readonly<Record<FileKind, string>> = {
  doc: 'ht-attach__file-icon--doc',
  sheet: 'ht-attach__file-icon--sheet',
  slide: 'ht-attach__file-icon--slide',
  pdf: 'ht-attach__file-icon--pdf',
  media: 'ht-attach__file-icon--media',
  code: 'ht-attach__file-icon--code',
  generic: 'ht-attach__file-icon--generic',
};

export function FileKindIcon({ name }: { readonly name: string }): React.JSX.Element {
  const { kind, label } = fileKindOf(name);
  return (
    <svg
      className={`ht-attach__file-icon ${KIND_CLASS[kind]}`}
      viewBox="0 0 32 38"
      fill="none"
      aria-hidden="true"
    >
      <path
        className="file-sheet"
        d="M6 1.5h13L28.5 11v22A3.5 3.5 0 0 1 25 36.5H6A3.5 3.5 0 0 1 2.5 33V5A3.5 3.5 0 0 1 6 1.5Z"
        strokeWidth="1.2"
        strokeOpacity="0.35"
      />
      <path
        className="file-fold"
        d="M19 1.5V8a3 3 0 0 0 3 3h6.5"
        strokeWidth="1.2"
        strokeOpacity="0.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        className="file-lines"
        d="M8 14h9M8 18h14"
        strokeWidth="1.2"
        strokeOpacity="0.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="5" y="23" width="24" height="11" rx="3" fill="currentColor" />
      <text className="file-ext" x="17" y="30.8" textAnchor="middle" fontSize="7" letterSpacing="0.2">
        {label}
      </text>
    </svg>
  );
}
