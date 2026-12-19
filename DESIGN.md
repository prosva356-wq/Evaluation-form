# Evaluation Management System Design

## Visual world

The authenticated application uses a restrained forest-and-lime operations world. The deep forest sidebar provides durable wayfinding, while the soft off-white canvas and white cards keep task data legible. Emerald/lime communicates active and positive states; other accent colors remain functional.

## Shell

- Desktop sidebar: deep forest `#0F2E24`, active rail items `#1E4D3D`, lime active icon `#A3E635`.
- Navigation is grouped into Overview, Evaluations, Administration, and Account while remaining role-filtered.
- Sidebar includes account/profile and Oracle DB / `PKG_EVALUATION Valid` status.
- Top bar: breadcrumb, global search, notifications, language/theme controls, Admin controls, and account avatar.
- Mobile: navigation drawer starts closed; utility/search controls reduce rather than overlap.
- Light mode is the default regardless of system preference; dark mode is enabled only by an explicit user choice.
- Canvas: off-white `#F6F8F7`; cards are white with 12–16px radii, subtle borders, and restrained shadows.

## Public entry points

- Welcome, sign-in, and registration use the same light forest-and-lime palette on an off-white canvas.
- Auth cards are white, rounded, and softly elevated; primary actions use forest green, with emerald links and focus states.
- The graduation-cap mark uses a forest tile with a lime icon; public-page atmosphere is limited to subtle emerald/lime light.
- The welcome header condenses its controls on narrow screens while retaining accessible names and navigation.
- English/Khmer and explicit theme controls remain available; the light theme is the default.

## Profile

- Keep reports and settings on white cards with emerald/lime accents.
- The competency radar uses an emerald stroke with a soft lime fill; score and activity values remain sourced from the report API.

## Color

- Forest: `#0F2E24`
- Active forest: `#1E4D3D`
- Lime accent: `#A3E635`
- Emerald accent: `#22C55E`
- Canvas: `#F6F8F7`
- Card: `#FFFFFF`
- Text: `#0F172A`
- Muted text: `#64748B`
- Primary actions use forest; interactive accents, links, and focus states use emerald with lime as a secondary tint.
- Grade semantics: A emerald, B lime, C amber, D rose, E/F red; unknown grades use slate.

## Typography

Use Inter or Plus Jakarta Sans for the application, with Khmer-capable fallbacks already used by the frontend.
