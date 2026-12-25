# COD YOU

Implement exactly the screenshot and nothing else

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://coddz-arabic-merchant-hub.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/e7287921-3c8f-4cda-8191-e25ba0568875).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Local checks

Run these before committing frontend work:

```sh
npx tsc --noEmit
npx eslint <changed-files>
npx vitest run <target-test-files>
npm run build
```

`npm test` runs the full suite. The PGlite SQL suites start a WebAssembly Postgres per file, so they can still be slow or time out under heavy parallel load; rerun those files individually before treating a failure as real. Hooks have a 60s timeout in `vitest.config.ts` to absorb that startup cost.

## Git and Lovable sync

- Work on `main`; a push syncs back to Lovable.
- Before every push: `git fetch origin`, then confirm `git log HEAD..origin/main` is empty.
- Never force-push, rebase, amend, or squash commits that are already pushed.
- Stage only files you changed. Other agents may have staged work in the same working tree.
- Make one logical commit per change; several commits can be pushed together in one push.

## Change boundaries

Frontend work is safe to do directly in this repo: UI, i18n, tests, local assets, accessibility, and client-side wiring through existing hooks/RPCs.

Backend work belongs in Lovable/Supabase: schema, migrations, RLS, edge-function deployment, secrets, cron, and hosted email templates. See `docs/backend-handoff.md` for the current list and `docs/email-confirmation.md` for the hosted confirmation-template activation steps. Generated files such as `src/integrations/supabase/types.ts` and `src/routeTree.gen.ts` are not hand-edited.

The app is light-mode only. Do not add a dark-mode theme or dark-mode toggle.
