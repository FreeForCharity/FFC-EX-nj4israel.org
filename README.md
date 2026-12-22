# nj4israel.org — New Jersey Support Israel

This repository is the website of **New Jersey Support Israel, Inc.**, a 501(c)(3) humanitarian
relief organization in Fair Lawn, NJ (EIN 47-1257878). The site is free hosting on GitHub Pages,
supported by [Free For Charity](https://freeforcharity.org) (FFC).

- **Live site:** <https://nj4israel.org>
- **This repository:** <https://github.com/FreeForCharity/FFC-EX-nj4israel.org>

## How to edit this site

The "How to edit this site" link in the website footer points here. Anyone on the charity's team who
wants to change the website starts with this section.

### Site owners: the charity's staff and board

You decide what the site says. You do not need to know any code. You describe a change in plain
English to an AI assistant, check the preview, and approve it.

1. **Get access.** Create a free GitHub account with two-factor sign-in turned on, then ask FFC
   to add you to this repository. Then
   [accept the repository invitation](https://ffcadmin.org/site-owner/accept-invitation/).
2. **Set up your AI assistant once.** Follow
   [Edit your charity's website](https://ffcadmin.org/site-owner/). It covers Claude Desktop or
   Mobile and the one-time GitHub connection. When it asks which repository to use, give it
   `FreeForCharity/FFC-EX-nj4israel.org`.
3. **Take the training.** [Site owner training](https://ffcadmin.org/site-owner/training/)
   covers making a first edit, previewing it and publishing it safely.
4. **Look up common changes.** The
   [common edits cookbook](https://ffcadmin.org/site-owner/common-edits/) shows how to update
   contact details, add an event, or swap a photo.

The optional FFC helper skills give your assistant FFC's rules and steps:

- Claude: <https://github.com/FreeForCharity/FFC-IN-Claude-Plugins>
- Gemini:
  <https://github.com/FreeForCharity/FFC-IN-Gemini-Gems/releases/download/latest/free-for-charity-helper.zip>

### Site managers: volunteers who make larger changes

You work in this repository directly, with an AI coding assistant or by hand.

- [Web developer training](https://ffcadmin.org/training/web-developer/)
- [Developer environment setup](https://ffcadmin.org/developer-environment-setup/), with
  separate guides for Claude Desktop, VS Code, Codex and Google Antigravity
- [All FFC guides](https://ffcadmin.org/guides/)

### Getting help

The help section of [Edit your charity's website](https://ffcadmin.org/site-owner/) explains how to
reach FFC, including by text message. Please don't post personal details in GitHub issues; this
repository is public.

## How this site is built

The site is a faithful static copy of the charity's former WordPress (Divi) site. It was made in
December 2026 when the site moved off paid hosting.

- `public/` holds the pages, exactly as they appear on the site. To edit a page, edit its
  `public/<page>/index.html`. English pages are at the top level, and Russian pages start with
  `ru` (for example `public/ru-contact/`).
- `public/privacy-policy/`, `public/terms-of-service/` and `public/cookie-policy/` are the
  policy pages. `public/404.html` is the "page not found" page.
- The strip at the bottom of every page holds the FFC footer: policy links, "Supported by Free
  For Charity", Cookie settings and the "How to edit this site" link. Next to it is the cookie notice.
  Google Analytics (Tag Manager `GTM-K94LFHND`) loads only after a visitor clicks Accept.
- `pnpm run build` produces `out/`, which GitHub Pages serves. Every push to `main` deploys.

### Checks before a change goes live

```bash
pnpm install
pnpm run format && pnpm run lint
pnpm test                 # unit tests
pnpm run build
pnpm run test:e2e         # tests/clone-smoke.spec.ts: pages, footer, contact, policies, cookies
```

Pull requests must pass the **Test and Build** check before they can merge.

## Project files

The governance, security and contribution files ([LICENSE](./LICENSE),
[CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md), [SECURITY.md](./SECURITY.md),
[CONTRIBUTING.md](./CONTRIBUTING.md), [SUPPORT.md](./SUPPORT.md)) come from the FFC website
template and apply to this repository.
