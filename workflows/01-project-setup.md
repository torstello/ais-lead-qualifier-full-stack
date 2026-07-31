# 01 — Project setup

**Preconditions:** Node 20+, a Trigger.dev account, a Vercel account, a GitHub repo.
**Done when:** `npm run dev` serves the app locally and `npx trigger.dev@latest dev` connects
and shows the task registered.

## Steps

1. **Scaffold Next.js in place** (App Router, TypeScript, Tailwind):

   ```bash
   npx create-next-app@latest . --ts --app --tailwind --eslint --src-dir=false
   ```

   **It will refuse** — it rejects any directory containing files it considers conflicting
   (`CLAUDE.md`, `prompts.log`, `tools/`, `workflows/`). Scaffold into a temp directory and
   copy in, excluding the template's own `CLAUDE.md`, `AGENTS.md`, and `.git`:

   ```bash
   npx create-next-app@latest /tmp/scaffold --ts --app --tailwind --eslint \
     --no-src-dir --import-alias "@/*" --use-npm --yes --skip-install
   cp -r /tmp/scaffold/{app,public,*.mjs,*.ts,*.json,.gitignore} .
   ```

   The template ships its own `CLAUDE.md` and `AGENTS.md`. **Never let them overwrite ours.**
   Afterwards, fix `package.json`'s `name` — it inherits the temp directory's name.

2. **Initialise Trigger.dev in the same repo:**

   ```bash
   npx trigger.dev@latest init -p proj_ikmgaioarfcsslwrhgri -y \
     --runtime node-22 --skip-package-install
   ```

   `-y` skips all prompts (requires `-p`). `--skip-package-install` is right only because
   step 3 already installed the SDK; drop it otherwise. Requires being logged in — check
   with `npx trigger.dev@latest whoami`, and if not, run `npx trigger.dev@latest login`
   yourself (it opens a browser).

   This writes `trigger.config.ts`, creates `src/trigger/` with an `example.ts`, adds
   `.trigger` to `.gitignore`, and registers the config in `tsconfig.json`.

   Afterwards, confirm `trigger.config.ts` contains:

   ```ts
   project: "proj_ikmgaioarfcsslwrhgri",
   runtime: "node-22",
   dirs: ["./src/trigger"],
   ```

3. **Install the runtime deps:**

   ```bash
   npm install openai zod
   npm install @trigger.dev/sdk @trigger.dev/react-hooks
   ```

   `@trigger.dev/react-hooks` is what gives the frontend `useRealtimeRun`.

4. **Create `.env.example`** (committed) and `.env.local` (gitignored):

   ```
   TRIGGER_SECRET_KEY=
   OPENAI_API_KEY=
   OPENAI_BASE_URL=
   OPENAI_MODEL=
   ```

   The `OPENAI_*` vars are only needed locally so the Trigger.dev dev server can run the
   task on your machine. In production they live in Trigger.dev's env vars, not Vercel's.

5. **Confirm `.gitignore` covers** `.env*.local`, `.next/`, `node_modules/`, `.trigger/`.

6. **Two terminals to develop:**

   ```bash
   npm run dev                    # Next.js on :3000
   npx trigger.dev@latest dev     # task runner, connected to your Trigger.dev project
   ```

   Both must be running. Without the second, triggered runs queue and never execute.

## Verified versions (2026-07-31)

| Package                     | Version   | Note                                        |
| --------------------------- | --------- | ------------------------------------------- |
| `next`                      | 16.2.12   | App Router, React 19.2                      |
| `@trigger.dev/sdk`          | 4.5.9     | **v4** — import from the package root       |
| `@trigger.dev/react-hooks`  | 4.5.9     |                                             |
| `openai`                    | 7.3.0     | points at an OpenAI-compatible gateway      |
| `zod`                       | 4.4.3     | v4; `zodResponseFormat` handles it natively |
| node                        | 22.23.1   | matches `runtime: "node-22"`                |

## Gotchas

- **Import from `@trigger.dev/sdk`, not `@trigger.dev/sdk/v3`.** The CLI's generated
  `example.ts` still uses the `/v3` subpath — it works (kept for back-compat), but v4
  exports `task`, `schemaTask`, `tasks`, and `logger` from the package root. Use the root
  in our code.
- Do **not** add a monorepo tool (Turborepo, pnpm workspaces). One app, one repo. The
  Trigger.dev CLI reads tasks from the same tree Next.js builds from.
- Do not put the model call in a Next.js route handler "just to test it". Serverless
  timeouts will bite, and it splits the secret across two platforms.
