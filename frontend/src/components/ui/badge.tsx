import * as React from 'react';

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'secondary' | 'destructive' | 'outline';
}

function Badge({ className = '', variant = 'default', ...props }: BadgeProps) {
  const variantStyles = {
    default: 'border-transparent bg-[#002b6b] text-white',
    secondary: 'border-transparent bg-[#f2f4f7] text-[#191c1e]',
    destructive: 'border-transparent bg-red-100 text-red-700',
    outline: 'border border-[#c4c6d2] text-[#42474e]',
  };

  return (
    <div
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium transition-colors ${variantStyles[variant]} ${className}`}
      {...props}
    />
  );
}

export { Badge };
