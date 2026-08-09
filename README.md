# Zettabranch Docs

Standalone source for the Zettabranch documentation site, served at
**zettabranch.ai/docs** (a subpath under the existing `zettabranch.ai` web root and
TLS cert on `zettalane@zettalane.com`; the marketing landing stays at `/`).
Astro + Starlight.

This is a separate work area — not the website repo and not the `zettabranch` deploy
repo. Publish by pulling this on the server and building there, or with the `deploy.sh`
convenience script below.

## Develop

```bash
npm install
npm run dev        # http://localhost:4321/docs
```

## Build & Publish

```bash
npm run build      # -> dist/  (verify before publishing)
```

The `base: '/docs'` path in `astro.config.mjs` matches the deploy target, so all
internal links carry the `/docs/...` prefix. Publish `dist/` to
`/var/www/zettabranch/docs/` on the server; `deploy.sh` does the build + rsync from a
workstation that can reach the host:

```bash
./deploy.sh        # build + rsync dist/ -> zettalane@zettalane.com:/var/www/zettabranch/docs/
```

## Layout

```
src/content/docs/
├── index.mdx          # docs landing (splash)
├── overview.md        # what it is, concepts, lifecycle, architecture
├── getting-started.md # deploy + first branch/fork/connect
└── cli.md             # zettab CLI reference
```

Sidebar is defined in `astro.config.mjs`. See the ZettaLane docs content playbook
(`terraform/docs/CONTENT_PLAYBOOK.md`) for the writing conventions this follows:
no emojis in body content, tables for parameter lists, `:::note/:::tip/:::caution`
callouts, and `title=`/highlight annotations on code blocks.
