'use client';

import { Menu } from '@base-ui/react/menu';
import { Check, ChevronDown, Trash2 } from 'lucide-react';
import React, { useState } from 'react';

export interface DropdownOption<T extends string> {
  value: T;
  label: string;
  isDestructive?: boolean;
}

export interface DriveDropdownProps<T extends string> {
  value: T;
  options: Array<DropdownOption<T>>;
  onChange: (value: T) => void;
  disabled?: boolean;
  align?: 'left' | 'right';
  triggerSize?: 'sm' | 'base';
  ariaLabel?: string;
}

export function DriveDropdown<T extends string>({
  value,
  options,
  onChange,
  disabled = false,
  align = 'left',
  triggerSize = 'base',
  ariaLabel,
}: DriveDropdownProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const selectedOption = options.find((opt) => opt.value === value) || options[0];
  const isTriggerBase = triggerSize === 'base';

  const handleSelect = (optionValue: T) => {
    onChange(optionValue);
    setIsOpen(false);
  };

  return (
    <Menu.Root open={isOpen} onOpenChange={setIsOpen}>
      <Menu.Trigger
        aria-label={ariaLabel || selectedOption?.label}
        disabled={disabled}
        className={`group focus-visible:ring-accent/40 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-left font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
          isTriggerBase
            ? 'text-fg hover:bg-surface-2 hover:text-accent text-sm'
            : 'text-fg-muted hover:bg-surface-2 hover:text-fg text-xs'
        } ${isOpen ? 'bg-surface-2' : ''}`}
      >
        <span className="truncate">{selectedOption?.label || ''}</span>
        <ChevronDown
          className={`text-fg-subtle group-hover:text-fg shrink-0 transition-transform duration-150 ${
            isTriggerBase ? 'size-4' : 'size-3.5'
          } ${isOpen ? 'rotate-180' : ''}`}
        />
      </Menu.Trigger>

      <Menu.Portal>
        <Menu.Positioner
          side="bottom"
          align={align === 'right' ? 'end' : 'start'}
          sideOffset={4}
          collisionPadding={8}
          collisionAvoidance={{ side: 'flip', align: 'shift', fallbackAxisSide: 'none' }}
          className="z-[220]"
        >
          <Menu.Popup className="animate-in fade-in-50 zoom-in-95 border-line bg-surface ring-line/50 max-h-[min(18rem,calc(100vh-16px))] min-w-[210px] overflow-y-auto rounded-xl border p-1.5 shadow-xl ring-1 duration-100 outline-none">
            {options.map((opt) => {
              const isSelected = opt.value === value;
              const isDestructive = opt.isDestructive;

              return (
                <React.Fragment key={opt.value}>
                  {isDestructive && <div className="bg-line -mx-1.5 my-1 h-px" />}
                  <Menu.Item
                    onClick={() => handleSelect(opt.value)}
                    className={`flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors outline-none select-none ${
                      isDestructive
                        ? 'text-danger hover:bg-danger-soft font-medium'
                        : isSelected
                          ? 'bg-accent-soft text-accent font-semibold'
                          : 'text-fg hover:bg-surface-2 font-normal'
                    }`}
                  >
                    <span className="grid size-4 shrink-0 place-items-center">
                      {isSelected && !isDestructive && (
                        <Check className="text-accent size-3.5 stroke-[2.5]" />
                      )}
                      {isDestructive && <Trash2 className="text-danger size-3" />}
                    </span>
                    <span className="flex-1 truncate">{opt.label}</span>
                  </Menu.Item>
                </React.Fragment>
              );
            })}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
