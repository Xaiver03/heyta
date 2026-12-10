import { useRef, type ReactNode } from 'react';

import * as Dialog from '@radix-ui/react-dialog';

import { Button } from '../../components/hta/index.js';

export interface DangerConfirmClassNames {
  readonly overlay?: string;
  readonly dialog?: string;
  readonly actions?: string;
}

export interface DangerConfirmDialogProps {
  readonly classNames?: DangerConfirmClassNames;
  readonly children?: ReactNode;
  readonly labelledBy?: string;
  readonly modalCommitment?: boolean;
  readonly cancelLabel: string;
  readonly confirmLabel: string;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
  readonly testId: string;
}

/**
 * 危险确认（Web 侧）。用 `@radix-ui/react-dialog`（纯 Web，避开 §7 #606 的 react-native-web Modal 不挂载）。
 * 保留原契约：`${testId}` / `${testId}-cancel` / `${testId}-submit` 三枚 testID、className 槽、
 * role=dialog + aria-modal、初始焦点给安全侧「取消」、Esc/遮罩点外 = onCancel。
 */
export function DangerConfirmDialog({
  classNames,
  children,
  labelledBy,
  modalCommitment = true,
  cancelLabel,
  confirmLabel,
  onCancel,
  onConfirm,
  testId,
}: DangerConfirmDialogProps): ReactNode {
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  return (
    <Dialog.Root open modal={modalCommitment} onOpenChange={(next) => { if (!next) onCancel(); }}>
      <Dialog.Portal>
        <Dialog.Overlay
          className={classNames?.overlay ?? 'ht-sheet-danger__overlay'}
          data-testid={`${testId}-scrim`}
        />
        <Dialog.Content
          className={classNames?.dialog ?? 'ht-sheet-danger__dialog'}
          aria-labelledby={labelledBy}
          aria-modal={modalCommitment ? 'true' : undefined}
          data-testid={testId}
          onOpenAutoFocus={(event) => { event.preventDefault(); cancelRef.current?.focus(); }}
          onPointerDownOutside={(event) => { if (modalCommitment) event.preventDefault(); }}
          onInteractOutside={(event) => { if (modalCommitment) event.preventDefault(); }}
        >
          <Dialog.Title className="hta-visually-hidden">{confirmLabel}</Dialog.Title>
          {children}
          <div className={classNames?.actions ?? 'ht-sheet-danger__actions'}>
            <Button ref={cancelRef} tone="secondary" data-testid={`${testId}-cancel`} onClick={onCancel}>
              {cancelLabel}
            </Button>
            <Button tone="danger" commit data-testid={`${testId}-submit`} onClick={onConfirm}>
              {confirmLabel}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
