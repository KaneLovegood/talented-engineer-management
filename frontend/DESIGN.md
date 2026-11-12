---
name: Academic Excellence Portal
colors:
  surface: '#f7f9fc'
  surface-dim: '#d8dadd'
  surface-bright: '#f7f9fc'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f2f4f7'
  surface-container: '#eceef1'
  surface-container-high: '#e6e8eb'
  surface-container-highest: '#e0e3e6'
  on-surface: '#191c1e'
  on-surface-variant: '#434651'
  inverse-surface: '#2d3133'
  inverse-on-surface: '#eff1f4'
  outline: '#747782'
  outline-variant: '#c4c6d2'
  surface-tint: '#0b57d0'
  primary: '#0b57d0'
  on-primary: '#ffffff'
  primary-container: '#d3e3fd'
  on-primary-container: '#041e49'
  inverse-primary: '#a8c7fa'
  secondary: '#444746'
  on-secondary: '#ffffff'
  secondary-container: '#d0e7ea'
  on-secondary-container: '#53686b'
  tertiary: '#342e22'
  on-tertiary: '#ffffff'
  tertiary-container: '#4b4437'
  on-tertiary-container: '#bbb1a0'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#d3e3fd'
  primary-fixed-dim: '#a8c7fa'
  on-primary-fixed: '#041e49'
  on-primary-fixed-variant: '#0842a0'
  secondary-fixed: '#d0e7ea'
  secondary-fixed-dim: '#b4cbce'
  on-secondary-fixed: '#091f21'
  on-secondary-fixed-variant: '#364a4d'
  tertiary-fixed: '#ede1cf'
  tertiary-fixed-dim: '#d0c5b3'
  on-tertiary-fixed: '#201b10'
  on-tertiary-fixed-variant: '#4d4638'
  background: '#f7f9fc'
  on-background: '#191c1e'
  surface-variant: '#e0e3e6'
typography:
  display-lg:
    fontFamily: Hanken Grotesk
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Hanken Grotesk
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  title-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.05em
  display-lg-mobile:
    fontFamily: Hanken Grotesk
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  container-max: 1440px
  gutter: 24px
  margin-page: 32px
  card-padding: 20px
  stack-sm: 8px
  stack-md: 16px
  stack-lg: 24px
---

## Brand & Style

The design system for the "Quản lý Kỹ sư tài năng" portal is built upon a foundation of **Corporate / Modern** professionalism and **Minimalism**. It is designed to cater to a university environment—specifically for elite engineering programs—where clarity, information density, and ease of navigation are paramount.

The brand personality is **Academic, Authoritative, and Organized**. It evokes a sense of trust through structured layouts and a refined color palette, ensuring that students, faculty, and administrators can focus on critical data without visual fatigue. The aesthetic leverages high-quality typography and generous whitespace to transform complex data into digestible insights.

# Frontend implementation rules

This file is normative project guidance, not reference-only documentation. Every frontend UI change MUST follow the rules below and the design tokens in the YAML block.

## Rule priority

1. Accessibility and functional requirements.
2. Existing project architecture and `frontend/AGENTS.md`.
3. The tokens and component rules in this file.
4. Local implementation preference.

When a new requirement conflicts with this file, make the exception explicit and keep it as small as possible.

## Non-negotiable rules

- Use the defined palette. Primary actions and branding use the primary blue; semantic colors are reserved for semantic states.
- Use Hanken Grotesk for headings and Inter for body, table, and interface text.
- Use the 8px spacing rhythm and defined radius scale: cards `rounded-xl`, controls standard radius, status badges `rounded-full`.
- Keep page content inside the 1440px container and apply the desktop, tablet, and mobile gutters.
- Prefer CSS Grid for dashboard and responsive layouts; avoid fragile fixed-width or percentage math.
- Use tonal surfaces and ambient shadows; do not add heavy black shadows or unrelated decorative effects.
- Interactive elements MUST have visible keyboard focus plus relevant hover, active, disabled, loading, empty, and error states.
- Labels MUST sit above form controls. Inputs and selects use the defined 40px height and focus border.
- Tables MUST preserve readable headers, row separation, high-contrast identifiers, and semantic status badges.
- Navigation MUST retain a clear active state using the primary-blue indicator and tint.
- Use installed icon libraries where available. Do not hand-draw icon paths or use emoji as interface controls.
- Do not hardcode a new token when an equivalent color, font size, spacing, radius, or shadow token exists.
- Verify the result at desktop, tablet, and mobile widths before considering the UI complete.

## Definition of done

Before completing a frontend task, confirm that it follows this file, supports keyboard navigation and readable contrast, handles responsive overflow, reuses existing components where practical, and has no unexplained visual exceptions.

## Colors

The color strategy uses a deep **Primary Blue (#1A428A)** to anchor the identity in institutional tradition and reliability.

- **Primary Blue:** Used for headers, primary actions, and branding elements.
- **Surface Accents:** **Light Cyan (#E0F7FA)** and **Light Orange (#FFF3E0)** are utilized as semantic backgrounds for status cards or highlighted dashboard metrics to provide visual variety without breaking the professional tone.
- **Background:** A cool **Light Gray (#F5F7FA)** serves as the application canvas, providing enough contrast for white cards to pop.
- **Semantic Palette:** Standardized greens and ambers are reserved for status badges (e.g., "Đang hoạt động", "Chờ duyệt") to ensure immediate cognitive recognition of system states.

## Typography

This design system employs a pairing of **Hanken Grotesk** for headings and **Inter** for body and interface elements. This combination ensures a modern, sharp look for titles while maintaining maximum legibility for Vietnamese diacritics and dense data tables.

- **Headlines:** Use Hanken Grotesk with tighter letter spacing to create a strong visual hierarchy.
- **Body & Data:** Inter is the primary workhorse, used at 14px for standard text and 13px for data-heavy tables to balance information density with readability.
- **Labels:** Small caps or bold weights are used for category labels and table headers to distinguish them from interactive data.

## Layout & Spacing

The layout follows a **Fixed-Fluid Hybrid Grid**. The sidebar remains at a fixed width (compact icons), while the main content area expands to a maximum of 1440px.

- **Grid:** A 12-column grid system is used for dashboard layouts. Key metrics typically span 3 columns, while primary data tables span 8 or 12 columns.
- **Spacing Rhythm:** An 8px base unit drives all dimensions.
- **Responsive Behavior:**
  - **Desktop:** 32px page margins with 24px gutters.
  - **Tablet:** 24px margins; cards stack from 4 columns to 2.
  - **Mobile:** 16px margins; all cards become full-width (1 column). The sidebar transitions to a bottom bar or a hidden drawer.

## Elevation & Depth

To maintain a clean, "flat-plus" appearance, this design system uses **Tonal Layers** combined with **Ambient Shadows**.

- **Level 0 (Background):** Light Gray (#F5F7FA).
- **Level 1 (Cards/Surface):** Pure White (#FFFFFF). These elements use a subtle shadow: `0px 4px 20px rgba(0, 0, 0, 0.05)`.
- **Level 2 (Dropdowns/Modals):** Floating elements that require higher focus. They use a more pronounced shadow: `0px 8px 30px rgba(26, 66, 138, 0.12)`.
- **Interactive States:** Buttons and clickable cards exhibit a slight "lift" on hover, increasing the shadow blur and decreasing Y-offset to simulate tactility.

## Shapes

The shape language is defined as **Rounded**, reflecting a modern and approachable academic environment.

- **Primary Cards:** 16px (rounded-xl) for main dashboard containers to create a soft, contemporary feel.
- **Buttons & Inputs:** 8px (standard) to maintain a sense of structural precision.
- **Badges/Chips:** Full pill-shape (capsule) for status indicators to distinguish them clearly from rectangular data fields.

## Components

### Buttons

- **Primary:** Solid Primary Blue with white text. High contrast for main actions like "Tạo chương trình".
- **Secondary:** Outlined Blue or Light Gray backgrounds. Used for "Hủy" or "Xem chi tiết".
- **Quick Action Tiles:** Large white cards with centered icons and labels, used for the "Tác vụ nhanh" section.

### Data Tables

- **Header:** Light gray background with bold Inter 12px text.
- **Rows:** White background with subtle 1px border-bottom. High-contrast text for names and IDs.
- **Badges:** Small, pill-shaped backgrounds using the semantic palette (e.g., Light Green background with Dark Green text for "Trúng tuyển").

### Input Fields & Selects

- 40px height for standard inputs.
- 1px border (#E2E8F0) that turns Primary Blue on focus.
- Labels are always positioned above the field for clarity in form-heavy sections.

### Sidebar

- Compact, icon-focused navigation on the left.
- Active state indicated by a Primary Blue vertical bar and a subtle light-blue background tint for the icon.

### Progress Indicators

- Donut charts for "Tiến độ xét duyệt" should use a multi-colored stroke (Blue, Orange, Cyan) with a centered percentage label.

## Google Drive Material 3 (M3 Expressive) Guidelines

For screens and workspaces designed under the Google Drive M3 aesthetic (containerized surfaces, 3-layer elevation, segmented view switchers, symmetrical folder cards, unified icon squircles, and responsive layouts across 390w-1920w), refer to the full implementation playbook in [`docs/google-drive-material3-ui-guide.md`](../docs/google-drive-material3-ui-guide.md).
