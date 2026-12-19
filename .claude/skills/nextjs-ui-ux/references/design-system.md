# Design system: tokens, Tailwind, shadcn/ui and component APIs

How to turn a design plan into a small system that every page draws from, so the whole app looks related and dark mode, theming and redesigns are cheap.

## Contents

1. Adopt the existing system
2. Tokens as CSS variables
3. Tailwind v4 and v3
4. Spacing, radius, shadow and z-index scales
5. Dark mode without a flash
6. shadcn/ui rules
7. Component API design
8. When to extract a component
9. Self-critique before calling it done

## 1. Adopt the existing system

- Look for `components.json` (shadcn/ui), `globals.css` with `@theme` or `:root` variables, `tailwind.config.*`, a `theme.ts`, or a design-system package in the monorepo.
- If one exists, extend it in its own naming. Add a token only when no existing token fits, and name it by role.
- If none exists, create one entry point (the global CSS file) and route every new value through it.

## 2. Tokens as CSS variables

Keep tokens in CSS variables so they work in Server Components, plain CSS, Tailwind and third-party components alike, and switch with a class or media query without JavaScript.

```css
/* app/globals.css */
:root {
  --background: oklch(0.99 0.004 85);
  --foreground: oklch(0.21 0.02 85);
  --muted: oklch(0.96 0.006 85);
  --muted-foreground: oklch(0.48 0.02 85);
  --border: oklch(0.91 0.008 85);
  --ring: oklch(0.55 0.15 40);
  --primary: oklch(0.55 0.15 40);
  --primary-foreground: oklch(0.99 0.004 85);
  --destructive: oklch(0.58 0.2 27);
  --radius: 0.625rem;
}
.dark {
  --background: oklch(0.17 0.01 85);
  --foreground: oklch(0.95 0.006 85);
  /* …every token gets a dark value… */
}
```

- Every color token has a light and a dark value, defined together.
- Pair each surface token with an `-foreground` token so text on it always has a known contrast.
- OKLCH makes lightness steps predictable across hues; HSL or hex are fine if the project already uses them.
- Typography, spacing and motion can be tokens too (`--font-display`, `--space-section`, `--ease-out`, `--duration-fast`).

## 3. Tailwind v4 and v3

**Tailwind v4** reads tokens from CSS. Map variables into utilities with `@theme inline` so `bg-background` and `text-muted-foreground` exist:

```css
@import "tailwindcss";
@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-primary: var(--primary);
  --font-display: var(--font-fraunces);
  --radius-lg: var(--radius);
}
@custom-variant dark (&:where(.dark, .dark *));
```

**Tailwind v3** maps them in `tailwind.config.js` under `theme.extend.colors` with `"hsl(var(--primary))"` or `"var(--primary)"`.

Rules for either version:

- Use semantic utilities (`bg-primary`, `text-muted-foreground`, `border-border`), never palette utilities (`bg-blue-500`) or arbitrary values (`bg-[#3b82f6]`, `p-[13px]`) in components.
- No manual `dark:` color overrides on components that already use semantic tokens; the token switches.
- Build class names conditionally with a `cn()` helper (`clsx` + `tailwind-merge`), not template-string ternaries, so later classes override earlier ones predictably.
- Prefer `gap-*` on flex/grid over `space-x-*`/`space-y-*` (which break with conditional children and wrapping).
- Use `size-*` when width equals height, and `truncate` or `line-clamp-*` instead of hand-written overflow rules.
- Never build class names from string fragments (`` `text-${color}-500` ``): Tailwind only sees complete class names in source.

## 4. Spacing, radius, shadow and z-index scales

- **Spacing:** a 4 px base (Tailwind's default). Use distinct steps so space carries meaning: inside a control (4–8), between related items (8–16), between groups (24–32), between sections (48–96). One consistent page gutter.
- **Radius:** two or three sizes tied to element size (small controls, cards, large panels). Nest them: a child's radius is the parent's minus the padding between them, never larger.
- **Shadow:** two or three elevation levels at most. Realistic shadows have two layers (a tight contact shadow and a soft ambient one). Pair a subtle semi-transparent border with a shadow for crisp edges. In dark mode, show elevation with a lighter surface instead.
- **Z-index:** a named scale (`base`, `dropdown`, `sticky`, `overlay`, `modal`, `toast`). Never ad-hoc `z-[9999]`. Library overlays (Radix, Base UI) portal and stack themselves; don't fight them.

## 5. Dark mode without a flash

- Prefer the system setting by default (`prefers-color-scheme`), with an optional user override stored in a cookie or `localStorage`.
- Apply the theme class before first paint. Use `next-themes` or an inline script in the root layout that sets the class on `<html>` before React hydrates, and put `suppressHydrationWarning` on `<html>` only (it applies one level deep).
- If the override is stored in a cookie, the server can render the right class directly, which avoids both the flash and the script.
- Set `color-scheme: light dark` (or the active one) so native controls and scrollbars match.
- Theme-dependent UI (a toggle showing the current icon) must render a neutral placeholder on the server and the real value after mount, or it will mismatch during hydration.

## 6. shadcn/ui rules

shadcn/ui copies component source into the project, so its components are yours to read and adapt. Read `components.json` first: `style`, `tailwind` version, `iconLibrary`, `aliases`, `rsc`, and which primitive base it uses (Radix or Base UI).

- **Use what exists first.** Check installed components in the `ui` folder and the registry (`npx shadcn@latest search`, `docs <component>`) before writing custom markup. A settings page is Tabs + Card + form fields; a dashboard is Sidebar + Card + Chart + Table.
- **Variants before custom styles.** `variant="outline"`, `size="sm"`. Use `className` for layout (margins, widths, grid placement), not to recolor or retype a component.
- **Full composition.** `CardHeader`/`CardTitle`/`CardDescription`/`CardContent`/`CardFooter`; items inside their groups (`SelectItem` in `SelectGroup`, `DropdownMenuItem` in a group); `TabsTrigger` inside `TabsList`.
- **Overlays need titles.** `Dialog`, `Sheet`, `Drawer` and `AlertDialog` need a title for screen readers; hide it visually with `sr-only` if the design has none.
- **Use the purpose-built component.** `Alert` for callouts, `Skeleton` for placeholders, `Separator` instead of `<hr>`, `Badge` for status, `Empty` (where available) for empty states, `Avatar` with `AvatarFallback`, `ToggleGroup` for 2–7 options, `Sonner` or the project's toast for notifications.
- **Forms** use the project's field components (`Field`/`FieldGroup`/`FieldError`, or `Form` with react-hook-form in older setups) and mark invalid fields with `aria-invalid`.
- **Icons** come from the project's `iconLibrary`; don't assume `lucide-react`.
- **Client boundaries.** Components using state, effects, event handlers or browser APIs need `"use client"` when the project is RSC; most shadcn interactive components already have it.
- **Updating components.** Use `--diff`/`--dry-run` before overwriting a component the team may have customized, and never use `--overwrite` without the user's approval.
- **Third-party registry blocks:** read every added file, fix import aliases, swap icons to the project's library and fix composition mistakes before moving on.

## 7. Component API design

Prefer composition over configuration. A component with ten boolean props is ten components wearing a trench coat.

- **No boolean prop pile-ups.** Instead of `<Composer isThread isEditing showAttachments hideToolbar />`, build explicit variants (`<ThreadComposer>`, `<EditComposer>`) from shared parts.
- **Compound components** for complex widgets: `<Select><Select.Trigger /><Select.Content>…</Select.Content></Select>`, sharing state through context.
- **Lift state into a provider** when siblings need it; the provider is the only place that knows how state is stored (useState, a store, a server cache). Expose a small interface: state, actions, meta.
- **`children` over `renderX` props** for slots, unless the slot needs data from the parent.
- **Variants with `cva`** (class-variance-authority) or an equivalent: `variant`, `size`, and nothing that a `className` could do.
- **Every interactive component** accepts and forwards `className`, `ref` (in React 19, `ref` is a normal prop; `forwardRef` is no longer needed), `...rest` props and ARIA attributes, and exposes `disabled`, loading and invalid states.
- **Polymorphism** through `asChild` (Radix Slot) or a `render` prop (Base UI) so a button can render as a `<Link>` without nesting `<a>` in `<button>`.
- **Controlled and uncontrolled:** accept `value`/`onValueChange` and `defaultValue`.

## 8. When to extract a component

Extract when the same markup and behavior appears a third time, when a piece has its own states (loading, empty, error), or when it can be named in the product's language ("InvoiceRow", "PlanPicker"). Don't extract a one-off wrapper just to shorten a file. Never define a component inside another component's body: it remounts on every render and loses state and focus.

## 9. Self-critique before calling it done

Look at screenshots first: the visual review loop in `visual-review.md` decides whether the page is good. Then score the system on four principles, and fix the lowest first:

1. **Hierarchy:** can someone tell in two seconds what the page is and what to do?
2. **Consistency:** do spacing, radius, color and type come only from the system?
3. **Restraint:** is boldness spent in one place? Remove one accessory.
4. **Resilience:** does it hold with long text, no data, slow data, errors, dark mode and keyboard-only use?
