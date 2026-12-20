# Dashboard

A single Vue page that shows the experiment results. It reads the JSON files in `public/data/`.

## Open the page

You need Node.js `^22.24.0`, `^24.24.0` or `>=26.15.1`.

```sh
cd dashboard
npm install
npm run dev
```

Open the address that `npm run dev` prints, by default http://localhost:5173.

## Update the data

`public/data/` is written by the exporter. Run it from the repository root:

```sh
uv run python -m src.dashboard.export
```

To check that `public/data/` matches the current results without writing:

```sh
uv run python -m src.dashboard.export --check
```

## Check and build

```sh
npm run build
```

`npm run build` runs the hardcoded-number check, ESLint, the Prettier check, the tests, `vite build`, and then the type check. The type check runs last because Nuxt UI writes its type declaration files only when Vite runs. The output is in `dist/`. To serve the built page, run `npm run preview` and open http://localhost:4173.

## Deploy

The demo runs in Docker with the gateway and two `llama-server` services. See [`deploy/DEPLOY.md`](../deploy/DEPLOY.md).
