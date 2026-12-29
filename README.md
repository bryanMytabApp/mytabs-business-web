## React Template

# Tecnología
Front-end:
- React v18
- NodeJS v16.x
- AWS


# Configuración del ambiente de desarrollo
Requisitos:
- NodeJS v16.x
- NPM
- Serverless
- Python


# Instalación
- npm install
Instala las dependencias del cliente.

# Client
- npm run start
Corre el cliente en local. http://localhost:8080

findhouston | urbanhtx
MyT@bsapp12

## YahNest ad integration (English)

- **Services list:** a "YahNest Ads" entry for the UrbanHTX organization only (`client/src/views/yahnestService.js`, `ServiceLanding.jsx`, `HomeView.jsx`). Its button, "Open YahNest", opens https://yg.keeptabs.app in a new tab. Sign-up is open: the page also links to https://yg-ads.cloud/signup.
- **Event edit page:** a "Promote with YahNest" card and a state chip (`client/src/views/Events/PromoteWithYahNest.jsx`, `YahNestAdChip.jsx`, API client `client/src/services/yahnestAds.js`). It shows only when the backend reports the account as eligible, so it is hidden for everyone until an account is enabled in the backend settings.
- Payments are simulated and labelled as sample or simulated. Tabs takes no payment and creates no Stripe objects for this feature.
- Spec: `.kiro/specs/yahnest-ad-integration/`. Tests: `cd client && CI=true npx react-scripts test --watchAll=false` (use a clean `npm ci --legacy-peer-deps` install; a stale `node_modules` breaks router tests).
- Deploy: `./deploy-to-keeptabs.sh` from a clean worktree of `main`, with approval. Rollback: `./deploy-to-keeptabs.sh --rollback`.
