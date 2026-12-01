# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```


## Deploy the Metered TURN credentials Worker

The local development app can use TURN values from the ignored `.env.local` file. Deployed builds fetch the ICE server list through a Cloudflare Worker. The Worker stores Metered's credential-scoped API key; the TURN username and password still need to reach each browser for WebRTC.

### 1. Create a Cloudflare account

Create a free account at [Cloudflare](https://dash.cloudflare.com/sign-up). A custom domain is not needed; the Worker will use a `workers.dev` URL. The Workers Free plan currently includes up to 100,000 requests per day ([limits](https://developers.cloudflare.com/workers/platform/limits/)).

### 2. Configure the Worker

In the Metered dashboard, use **Show API Key** on the active replacement credential to get its credential-scoped API key. Do not use the account-wide Metered Secret Key, and do not paste the API key into chat or commit it to the repository. Metered documents this endpoint and key in its [Open Relay guide](https://www.metered.ca/tools/openrelay/).

In `workers/metered-turn/wrangler.jsonc`, replace `REPLACE_WITH_YOUR_APP.metered.live` with your Metered app domain.

From the repository root, run:

```sh
cd workers/metered-turn
npx wrangler login
npx wrangler deploy
npx wrangler secret put METERED_TURN_API_KEY
```

The first deploy creates the Worker and prints its `workers.dev` URL. Then Wrangler prompts for the Metered credential API key; paste it into the terminal. Wrangler stores it as a Worker secret and updates the deployed Worker ([Cloudflare secret docs](https://developers.cloudflare.com/workers/configuration/secrets/)). The Worker allows the app's GitHub Pages origin and `http://localhost:5173`.

Check that the Worker is live by opening `<your-workers.dev-url>/health`; it should return `{"ok":true}`.

### 3. Test the Worker with the local app

In the repository root `.env.local`, comment out or remove the three `VITE_LOCAL_TURN_*` entries so the app requests settings from the Worker. Add:

```dotenv
VITE_TURN_CREDENTIALS_URL=https://<your-worker-url>/api/turn-credentials
```

Restart `pnpm dev` and try the local two-browser test again. In development, the app forces relay transport, so a successful connection confirms TURN is being used.

### 4. Use the Worker in GitHub Pages

In the GitHub repository, open **Settings → Secrets and variables → Actions → Variables**. Add a variable named `VITE_TURN_CREDENTIALS_URL` with the same Worker endpoint URL. The Pages workflow passes it to the production build. Run the deploy workflow to publish the change.


