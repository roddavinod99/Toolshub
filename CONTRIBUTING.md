# Contributing

Thanks for helping improve DevstackIO Tools. This repository is private: only collaborators with access can create issues or pull requests here. Website visitors can use the [contact page](https://www.devstackio.com/contact.html).

## Before you start

- Search existing issues and pull requests to avoid duplicate work.
- For a larger change, describe the problem and intended behavior before implementing it.
- Do **not** put credentials, personal information, or vulnerability details in an issue or pull request; follow [SECURITY.md](SECURITY.md) instead.
- Follow the [code of conduct](CODE_OF_CONDUCT.md).

## Make a change

1. Install Node.js 24 or newer, run `npm ci`, then `npm run dev`. See [README.md](README.md) for the project layout.
2. Keep changes scoped and follow the patterns in nearby files. For a new tool, use the existing registry, tool-page, script and shared toolkit conventions described in [AGENTS.md](AGENTS.md) and [upgrade.md](upgrade.md).
3. Add or update focused tests for changed behavior. Run `npm run test:unit`; run `npm run test:e2e` when a browser-visible change needs verification. The E2E suite uses Chromium and may take several minutes.
4. If packaging or page inventory changed, run `npm run package` followed by `npm run package:check`. Do not add repository-only files to the public release.
5. Open a pull request with the reason for the change, test results, affected pages or APIs, and any remaining risks. Use the repository's pull request template.

Never commit `opencode.jsonc`, `.env` files, keys, `node_modules/`, `dist/`, or test artifacts. Check `git diff --check` and inspect the files you are staging. Maintainers review and decide whether to merge; submitting a PR does not schedule a deployment.

To report a bug, include the page/tool URL, browser and version, steps to reproduce, expected versus actual results, and safe-to-share logs or screenshots. Remove tokens and personal data first.
