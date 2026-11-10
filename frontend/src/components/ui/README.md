# Shared Drive UI

Reuse these components for the rounded blue UI used by program create/detail screens. Program permissions, API calls and domain-specific labels remain in features.

## Buttons

Use the existing `Button` from `@/components/ui/button`:

```tsx
<Button variant="drive-primary" shape="pill" size="pill">Xác nhận</Button>
<Button variant="drive-outline" shape="pill" size="pill-sm">Hủy</Button>
<Button variant="drive-outline-accent" shape="pill" size="pill">Chỉnh sửa</Button>
<Button variant="drive-tonal" shape="pill" size="sm">Điền nhanh</Button>
<Button variant="drive-ghost" size="icon-xs" aria-label="Đặt lại mã">…</Button>
```

`pill-sm` is 36px high; `pill` is 36px on mobile and 40px from `sm`. The default button variants and shape are unchanged. Keep loading/disabled state in the caller. Use `buttonVariants({ variant, shape, size })` on native navigation links or composed menu triggers so they share the same styles without nesting a button in a link.

## Surfaces and controls

| Component        | Purpose                                                                                                                                                                      |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DriveSurface`   | Tonal section; `as="section"` preserves section semantics. Accepts native HTML attributes and `className`.                                                                   |
| `AttributeCard`  | White metadata tile with shared padding, border and hover treatment. Contents remain caller-owned.                                                                           |
| `IconTile`       | Decorative blue icon box, hidden from assistive technology.                                                                                                                  |
| `BreadcrumbBack` | Existing BackButton plus parent link/current breadcrumb. Supply `href`, `parentLabel`, `currentLabel`, `backLabel`.                                                          |
| `CopyButton`     | Copies `value`; optional `label` and `className`. Accessible success/failure feedback, disabled for an empty value.                                                          |
| `DriveAddButton` | Standard Drive M3 add action button (circle 32x32px icon on mobile, pill h-9 with label on desktop). Supports `onClick`, `href` (Next.js Link), tooltip and disabled states. |
| `ViewModeSwitch` | Controlled list/grid buttons with `aria-pressed`. Supply `value`, `onChange`, `label`; `compact` uses smaller controls. Caller controls responsive visibility.               |

## Colors

Color values belong in `src/app/globals.css`. Use Tailwind tokens rather than hex literals:

- `bg-drive-bg`: page or tonal section background.
- `bg-drive-surface`: white content surface.
- `bg-drive-card`, `hover:bg-drive-card-hover`: secondary card backgrounds.
- `text-drive-blue`, `bg-drive-blue`, `hover:bg-drive-blue-hover`: blue action/interaction colors.
- `text-drive-blue-on`: readable label on a primary blue button in light and dark themes.
- `bg-drive-blue-container`, `text-drive-blue-on-container`: tonal controls and selected states.
- `hover:bg-drive-blue-container-hover`: tonal hover color.
- `text-drive-text-main`, `text-drive-text-muted`, `text-drive-text-subtle`: Drive neutral text roles.

The existing `google-blue-*` names are aliases; prefer `drive-*` for new uses. Reuse existing Tailwind neutral/semantic scales for borders, required indicators and status colors. Do not change the global `primary` color to restyle one feature.

Interactive examples are available in Storybook under **UI / Drive Components**, including real program create/detail compositions.
