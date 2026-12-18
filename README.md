# Fun Learning — Childminder Website

[Live website](https://fun-learning.org.uk/) · [Lightweight browser version](https://fun-learning.org.uk/?view=basic)

A responsive, playful and accessible childcare website for Fun Learning Limited, developed using a lightweight vanilla web stack and a serverless enquiry workflow. This portfolio repository is a snapshot of the published v15 website (18 December 2026).

![Fun Learning](site/assets/social.webp)

## Highlights

- Responsive, mobile-first experience with animated branding, CSS scenery, scroll-driven reveals, parallax, tactile controls and a bounded starlight cursor.
- Progressive enhancement, preference-aware motion and an independently styled ES5 fallback for older browsers.
- Keyboard-accessible navigation, disclosure panels, enquiry fields and visible focus indicators.
- Transparent original branding, illustrations, optimised WebP images with PNG/JPEG alternatives, and locally hosted Poppins and Nunito fonts.
- A Cloudflare Worker-compatible backend with enquiry validation, optional Turnstile protection and Resend transactional email templates.
- A clearly labelled email-draft fallback when direct submission is not configured.

## Project layout

| Path | Purpose |
| --- | --- |
| `site/` | Authored HTML generator, stylesheets, modern and legacy JavaScript, generated page templates, assets and sitemap |
| `worker/` | Serverless request handler and generated standalone Worker bundle |
| `scripts/` | Build, local preview, validation and regression tests |
| `.env.example` | Placeholder environment configuration; no live credentials |
| `.openai/hosting.json` | Generic hosting manifest (production project binding deliberately omitted) |

## Run locally

Requires Node.js 20+ and Bash. No third-party npm dependencies are needed.

```sh
node scripts/compile.mjs
npm run dev
```

Open http://localhost:3000. Use `/?view=basic` to check the simplified experience.

## Build and test

```sh
node scripts/compile.mjs
node scripts/test.mjs
node scripts/test-motion.mjs
node scripts/test-compat.mjs
npm run build
npm run validate
```

The build generates `dist/server/index.js`. Direct email delivery is disabled by default and requires your own verified sender, Resend API key and Cloudflare Turnstile configuration. See `.env.example` for the necessary variable names. Never commit real credentials.

## Assets and rights

The brand identity and original imagery are included for portfolio demonstration. Public visibility does not grant permission to reuse the Fun Learning brand or imagery. Poppins and Nunito are distributed under their respective included font licence files. No additional open-source licence is granted for the original project materials.

© 2026 Fun Learning Limited. All rights reserved.
