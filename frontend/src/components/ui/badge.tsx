import * as React from 'react';

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'secondary' | 'destructive' | 'outline';
}

function Badge({ className = '', variant = 'default', ...props }: BadgeProps) {
  const variantStyles = {
    default: 'border-transparent bg-accent text-accent-on',
    secondary: 'border-transparent bg-surface-2 text-fg',
    destructive: 'border-transparent bg-danger-soft text-danger',
    outline: 'border border-line text-fg-muted',
  };

  return (
    <div
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium transition-colors ${variantStyles[variant]} ${className}`}
      {...props}
    />
  );
}

export { Badge };
