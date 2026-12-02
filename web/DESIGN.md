# Design System: TEM Board

Reading this as: internal task board (product UI, Persian RTL) for a 3-person trusted team, with a refined dark-tech "machined hardware" language, leaning toward Tailwind 4 + Motion + double-bezel surfaces.
Dials: DESIGN_VARIANCE 5, MOTION_INTENSITY 6, VISUAL_DENSITY 6. Dark is the default theme and light is a second set of values for the same tokens (`[data-theme=light]` in `app/globals.css`).

## 1. Visual Theme & Atmosphere
A calm, deep-charcoal workshop. Three lanes sit in aluminium-tray bezels, the cards inside are dense dark plates. Nothing glows: depth comes from hairline rings, a 1px inner top highlight and shadows tinted to the canvas. One faint baby-blue light falls from the top of the canvas and a barely visible film grain (3%) keeps flat darks from banding. The tone is quiet, precise and slightly tactile, never neon, never rainbow.

## 2. Color Palette & Roles
- **Canvas** (#09090B) page background (zinc-950 family, never #000).
- **Core** (#101013) inner face of every bezel (lane, modal, popovers use #141418).
- **Plate** (white 5% over Core, about #1C1C1F) task cards and recessed fields; hover 7.5%.
- **Shell** (white 3%) outer tray of a bezel, with **Hairline** (white 10%) 1px ring.
- **Ink** (#F4F4F5) primary text, 15.5:1 on a card. **Muted Steel** (#A1A1AA) secondary text, 6.6:1 on a card.
- **Baby Blue** (#89CFF0, HSL 199 77% 74%) the ONE accent: primary button, "mine" lane, selected date. It is a FILL colour. **Accent Ink** is the same blue in dark and #0B6A9A in light (5.8:1 on a light card): focus ring, workload arc, doing state, high priority, done, tinted chips. **On-accent** text #06202E (dark) / #0A2433 (light) on the fill, 9.3 to 9.8:1.
- **Alarm Red** (red-300 text, red-400 hairlines) ONLY urgent priority, overdue date, errors, delete. **Caution Amber** (amber-300) ONLY blocked status and due-soon, small text and icon, never filled.
- Lane identity is NOT a hue: monogram, name, count and workload ring in neutral + baby blue ("me" lane gets the blue monogram). The API `color` enum stays in the data contract but drives nothing visually.
- Priority ramp (icon + label always): urgent alarm red, high baby blue, medium zinc-200, low zinc-400.

## 3. Typography Rules
- **Persian:** Vazirmatn variable (required glyph coverage). Line-height 1.7 body, 1.4 headings. NEVER letter-spacing on Persian (breaks joining); tracking only on Latin runs (`PersonName`, wordmark).
- **Latin / numerals:** Geist Sans, first in the stack, so Latin falls to Geist and Persian glyphs fall through to Vazirmatn. **Mono:** Geist Mono for the keyboard hint and Latin metadata.
- Scale: wordmark 17px/600, lane name 17px/600, card title 15px/500, body 14-16px, chips 13px/500. Hierarchy by weight and colour, not size. Body max 65ch.
- Banned: Inter, serif, `leading-none` on Persian, em/en dashes anywhere.

## 4. Component Stylings
- **Radius scale (one system):** shell 32px, core 26px (= 32 - 6px padding, concentric), card 18px (= core minus 8px list padding), field 14px, interactive pills and chips fully round.
- **Lane (Double-Bezel):** shell `ring-1 ring-line bg-shell p-1.5 rounded-shell`; core own bg + `shadow-core` top highlight. Drop target: shell ring turns blue. No blur.
- **Task card:** Plate surface, hairline ring, 18px radius. Urgent: red-tinted inner top edge, red hairline, very soft red-tinted drop shadow (no halo). Checkbox recessed. Lift on hover (translate -2px), press scales 0.985.
- **Top bar:** detached floating pill (`mt-4`), 64px max, `backdrop-blur-xl`, hairline ring. Segmented filter with a shared `layoutId` pill. Primary "تسک جدید" is a baby-blue pill with a nested trailing circle (button-in-button) that nudges diagonally on hover; `active:scale-[0.98]`.
- **Inputs:** label above, error below, recessed Plate with `shadow-field`, ring white 37% (3.4:1 non-text contrast, checkbox 40%), accent-ink 2px focus outline. Option pills raised when idle, pressed (inset shadow, tinted) when selected.
- **Modal:** same bezel, `backdrop-blur-sm` overlay only. Activity timeline uses a hairline connector, time on its own muted line.
- **Loading / empty / error:** shimmer skeletons shaped like real lanes and cards (transform sweep); empty lane = one Persian line + add button; board error = inline card with retry.
- Popovers and toasts are solid (#141418), never blurred.

## 5. Layout Principles
- Container max 1480px, 16px gutter (24px at lg). Grid of lanes with `gap-4`; "me" lane is 1.15x wide for offset rhythm. Below `lg` lanes are full-width snap panes.
- Spacing on a 4/6/8 rhythm: shell 6, list 8, card 14-16, header 16-20. Touch targets 44px (hit areas extended with pseudo-elements where the visual is smaller).
- Logical properties only (`ms/me/ps/pe/start/end`, `text-start`).
- Z scale: bar 30, menus 40, modal 50, popovers 60, toasts 100, grain 110.

## 6. Motion & Interaction
- Heavy spring (stiffness 100, damping 20) for lane entrance (y 16 to 0, blur 12 to 0, staggered), modal, ring. Snappy spring (260/24) for drag, cards, menus, filter pill. CSS uses `cubic-bezier(0.32,0.72,0,1)`; no linear / ease-in-out.
- Animate only transform and opacity (blur only on entrance). Card `layout` glide and presence stay.
- Perpetual motion: ONLY the pulsing dot on `doing` cards. Changed-by-someone-else highlight is a fading baby-blue hairline overlay (opacity). Grain is static.
- `prefers-reduced-motion`: MotionConfig drops transforms, CSS animations are `motion-safe`, state feedback (highlight ring) stays static.

## 7. Anti-Patterns (Banned)
Coloured blobs or drifting backgrounds; per-lane hues; neon or outer glows; backdrop-blur on lanes, cards, popovers; glass stacked on glass (max 2 translucent layers); pure #000 / #fff; purple or blue-violet gradients; Inter; Lucide or hand-rolled SVG icons; emoji; em/en dashes; section-number eyebrows; decorative dots (only the doing pulse); version labels, footers, scroll cues; filler microcopy; letter-spacing on Persian; linear or ease-in-out easing; animating width/height/top/left; centred glass login on a blob field.
