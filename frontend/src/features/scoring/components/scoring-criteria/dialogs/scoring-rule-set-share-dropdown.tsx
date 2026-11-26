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
        className={`group inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-left font-medium transition-colors focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
          isTriggerBase
            ? 'text-sm text-slate-900 hover:bg-slate-100 hover:text-blue-600'
            : 'text-xs text-slate-700 hover:bg-slate-100 hover:text-slate-900'
        } ${isOpen ? 'bg-slate-100' : ''}`}
      >
        <span className="truncate">{selectedOption?.label || ''}</span>
        <ChevronDown
          className={`shrink-0 text-slate-500 transition-transform duration-150 group-hover:text-slate-700 ${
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
          <Menu.Popup className="animate-in fade-in-50 zoom-in-95 max-h-[min(18rem,calc(100vh-16px))] min-w-[200px] overflow-y-auto rounded-xl border border-slate-200/90 bg-white p-1.5 shadow-xl ring-1 ring-black/5 duration-100 outline-none">
            {options.map((opt) => {
              const isSelected = opt.value === value;
              const isDestructive = opt.isDestructive;

              return (
                <React.Fragment key={opt.value}>
                  {isDestructive && <div className="-mx-1.5 my-1 h-px bg-slate-100" />}
                  <Menu.Item
                    onClick={() => handleSelect(opt.value)}
                    className={`flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors outline-none select-none ${
                      isDestructive
                        ? 'font-medium text-rose-600 hover:bg-rose-50 hover:text-rose-700'
                        : isSelected
                          ? 'bg-blue-50/70 font-semibold text-blue-700'
                          : 'font-normal text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="grid size-4 shrink-0 place-items-center">
                      {isSelected && !isDestructive && (
                        <Check className="size-3.5 stroke-[2.5] text-blue-600" />
                      )}
                      {isDestructive && <Trash2 className="size-3 text-rose-500" />}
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
