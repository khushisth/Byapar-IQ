# ByaparIQ - Visual redesign notes

This update replaces the previous green-and-white visual treatment with a distinct premium glass interface.

## Visual direction
- Midnight ink navigation rail with a restrained lavender/indigo active state.
- Cool mineral/lavender application canvas with soft ambient light.
- Frosted-glass headers, translucent surfaces, subtle blur and fine highlights.
- Indigo as the primary action colour, with muted cyan and coral chart accents. No green-led product palette.
- Manrope / DM Sans typography, tighter tracking, stronger heading hierarchy and more compact operational labels.
- Refined table rows, controls, dialogs, chips and buttons to match the same system.
- All Apps light/dark surfaces use the new indigo identity.
- Responsive table and navigation behaviour retained for smaller screens.

## Files changed
- `src/theme.ts` - MUI palette, typography and component styling.
- `src/styles.css` - global glass styling, responsive rules and motion.
- `src/components/AppShell.tsx` - dark workspace rail, glass top bar/mobile navigation, app launcher palette.
- `src/components/ui.tsx` - reusable glass panels and summary surfaces.
- `src/components/Brand.tsx` - configurable lockup colours.
- `src/components/Charts.tsx`, `src/pages/Misc.tsx`, `src/pages/Settings.tsx` - typography references aligned to Manrope.

## Run locally
1. Install dependencies with `npm install`.
2. Start the application with `npm run dev`.
3. Create a production build with `npm run build`.

Business logic and API routes were not intentionally changed as part of this visual pass.
