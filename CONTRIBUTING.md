# Contributing

1. Fork and clone, then `npm install` (Node.js 22+).
2. `npm run dev` to work on the app, `npm run test:watch` while changing `src/core`.
3. Keep logic in `src/core` as pure functions with tests; React components should stay thin.
4. Before opening a pull request: `npm run typecheck && npm run coverage && npm run build`.
5. Use [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:` …).

New templates are plain outline data in `src/core/templates.ts`, so they're a great first contribution.
