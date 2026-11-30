import { useId } from 'react';

import * as RS from '@radix-ui/react-select';
import { ICON_SIZE } from '@heyta/design-system';
import { Check, ChevronDown } from 'lucide-react';

import { FormField, type FormFieldLayout } from '../../lib/form/FormField.js';
import './hta.css';

export interface SelectOption {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
}

export interface SelectProps {
  readonly id?: string;
  readonly label: string;
  readonly layout?: FormFieldLayout;
  readonly hint?: string;
  readonly error?: string;
  readonly required?: boolean;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly options: readonly SelectOption[];
  readonly placeholder?: string;
  readonly disabled?: boolean;
  readonly name?: string;
  readonly testID?: string;
}

/**
 * Select：`@radix-ui/react-select`（无障碍下拉，弹层白卡）+ `FormField` 标签。
 * 保留原 props 接口与 testID；Trigger 复用 `.ht-input-field__select` 以维持高度/外观统一。
 */
export function Select({
  id,
  label,
  layout = 'stacked',
  hint,
  error,
  required = false,
  value,
  onChange,
  options,
  placeholder,
  disabled = false,
  name,
  testID,
}: SelectProps): React.JSX.Element {
  const autoId = useId();
  const fieldId = id ?? autoId;

  return (
    <FormField
      id={fieldId}
      label={label}
      layout={layout}
      hint={hint}
      error={error}
      required={required}
      testID={testID}
    >
      {() => (
        <RS.Root value={value} onValueChange={onChange} disabled={disabled} name={name}>
          <RS.Trigger
            id={fieldId}
            className="ht-input-field__select hta-select__trigger"
            aria-invalid={error === undefined ? undefined : true}
            data-testid={testID}
          >
            <RS.Value placeholder={placeholder ?? ''} />
            <RS.Icon className="hta-select__icon">
              <ChevronDown size={ICON_SIZE.xs} aria-hidden="true" />
            </RS.Icon>
          </RS.Trigger>
          <RS.Portal>
            <RS.Content className="hta-select__content" position="popper" sideOffset={4}>
              <RS.Viewport>
                {options.map((option) => (
                  <RS.Item
                    key={option.value}
                    value={option.value}
                    disabled={option.disabled === true}
                    className="hta-select__item"
                  >
                    <RS.ItemIndicator className="hta-select__check">
                      <Check size={ICON_SIZE.xs} aria-hidden="true" />
                    </RS.ItemIndicator>
                    <RS.ItemText>{option.label}</RS.ItemText>
                  </RS.Item>
                ))}
              </RS.Viewport>
            </RS.Content>
          </RS.Portal>
        </RS.Root>
      )}
    </FormField>
  );
}
