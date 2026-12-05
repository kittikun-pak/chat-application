<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Definition of done: lint must pass

Before you finish any task (or say it is done), run the linter from the repo root:

```sh
npm run lint
```

- It must exit with code `0` (no errors). A task is not done while lint fails.
- If it fails, fix the reported problems in the code. Run `npm run lint -- --fix` for the auto-fixable ones, then run `npm run lint` again until it exits `0`.
- Don't silence rules to get a pass (`eslint-disable` comments, removing rules from `eslint.config.mjs`, or adding paths to `globalIgnores`) unless the user explicitly agrees.
- In your final message, say that lint passed. If you couldn't get it to pass, say so and include the remaining errors.
