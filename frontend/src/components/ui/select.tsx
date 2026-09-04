import * as React from 'react';

import { fieldClass } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean | string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, error, children, ...props }, ref) => {
    return (
      <select
        className={cn(
          fieldClass,
          Boolean(error) &&
            'border-[#ba1a1a] hover:border-[#ba1a1a] focus:border-[#ba1a1a] focus:ring-[#ba1a1a]/20',
          className,
        )}
        ref={ref}
        {...props}
      >
        {children}
      </select>
    );
  },
);

Select.displayName = 'Select';
