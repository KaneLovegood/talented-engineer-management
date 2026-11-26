import { Button as ButtonPrimitive } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const buttonVariants = cva(
  "group/button focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg border border-transparent text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:ring-1 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:ring-1 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        'drive-primary':
          'text-accent-on border-(--theme-button-border) bg-(--theme-button-bg) shadow-2xs hover:bg-(--theme-button-hover)',
        'drive-outline':
          'border-line-strong bg-drive-surface text-fg hover:bg-surface-2 hover:text-fg dark:hover:bg-surface-3 bg-clip-padding shadow-2xs transition-colors',
        'drive-outline-accent':
          'text-accent hover:text-accent-strong hover:bg-accent-soft hover:border-accent/40 dark:bg-drive-surface dark:hover:bg-drive-card active:bg-accent-soft/80 border-slate-300/80 bg-white bg-clip-padding shadow-2xs transition-all hover:shadow-xs',
        'drive-tonal': 'bg-accent-soft text-accent hover:bg-accent-soft/80 shadow-2xs',
        'drive-ghost':
          'text-fg-subtle hover:bg-surface-2 hover:text-accent dark:hover:bg-surface-3',
        default:
          'bg-primary text-primary-foreground border-(--theme-button-border) hover:bg-(--theme-button-hover)',
        navy: 'text-accent-on border-(--theme-button-border) bg-(--theme-button-bg) hover:bg-(--theme-button-hover)',
        outline:
          'border-border bg-background hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50 bg-clip-padding',
        secondary:
          'bg-secondary text-secondary-foreground aria-expanded:bg-secondary aria-expanded:text-secondary-foreground border-(--theme-secondary-border) hover:bg-[color-mix(in_oklch,var(--theme-secondary-hover),var(--theme-secondary-hover)_0%)]',
        ghost:
          'hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50',
        destructive:
          'bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30 dark:focus-visible:ring-destructive/40',
        link: 'text-(--theme-link) underline-offset-4 hover:underline',
      },
      size: {
        'pill-sm': 'h-9 gap-1.5 px-4 text-xs font-semibold',
        pill: 'h-9 gap-1.5 px-4 text-xs font-semibold sm:h-10 sm:px-5 sm:text-sm',
        default:
          'h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2',
        xs: "h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: 'h-9 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2',
        icon: 'size-8',
        'icon-xs':
          "size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3",
        'icon-sm':
          'size-7 rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg',
        'icon-lg': 'size-9',
      },
      shape: {
        default: '',
        pill: 'rounded-full',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

function Button({
  className,
  variant = 'default',
  size = 'default',
  shape = 'default',
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, shape, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
