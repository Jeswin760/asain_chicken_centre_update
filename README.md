# Asian Chicken Centre

Full-stack ordering and local delivery platform for Asian Chicken Centre, Hosur. The repository contains a React Native/Expo customer app, a React/Vite admin dashboard, and a Node/Express/MongoDB API.

## Run locally

Requirements: Node.js 20+, pnpm 11, MongoDB 7+ configured as a replica set (or MongoDB Atlas), and an Expo development build for native maps and Razorpay.

1. Copy `server/.env.example` to `server/.env` and set a long `JWT_SECRET` and your MongoDB URI. For online payments, create a Razorpay account and use its **Test Mode** API keys first: set `PAYMENT_PROVIDER=razorpay`, `RAZORPAY_KEY_ID`, and `RAZORPAY_KEY_SECRET`. Keep the key secret on the API only; never put it in the mobile app or commit it. `PAYMENT_PROVIDER=mock` is for development without the Razorpay gateway.
2. Run `pnpm install` at the repository root. For a local single-node MongoDB, start it with replica-set mode (`mongod --replSet rs0 --bind_ip_all`) and initialize once with `mongosh --eval "rs.initiate()"`. `docker compose up --build` starts MongoDB and initializes the replica set for you.
3. Start the API with `pnpm run dev:api` (port 4000), then admin with `pnpm run dev:admin` (port 5173). The Vite proxy forwards `/api` to the API.
4. Set `EXPO_PUBLIC_API_URL` in `mobile/.env` to an API URL reachable by your phone (for a physical device use your computer's LAN IP), then run `pnpm run dev:mobile`. Razorpay's native checkout does not run in Expo Go; build and run the Android/iOS development client (`pnpm --filter asian-chicken-centre-mobile android` for Android).
5. Create an admin account with `POST /api/auth/register` only while `ALLOW_ADMIN_REGISTRATION=true`, or promote an existing account directly in the database. Do not expose admin registration in a public production environment.

The checkout creates a Razorpay order through the API, opens Razorpay in the mobile app, and verifies Razorpay's signature on the API before marking the order paid. For additional payment notifications, configure a Razorpay webhook pointing to `https://<your-api-host>/api/payments/webhook`, subscribe to `payment.captured`, and set its webhook secret as `RAZORPAY_WEBHOOK_SECRET`. Use Test Mode keys and a test webhook while validating; switch to Live Mode keys only after testing and completing Razorpay's account activation.

## Production checklist

- Use managed MongoDB with backups and a network allowlist; set `NODE_ENV=production`, strong secrets, and the exact HTTPS admin `CLIENT_URL` allowlist (comma-separated if needed).
- Set Razorpay live keys, configure `/api/payments/webhook` with the webhook secret, and set the provider's webhook URL. Never trust client-reported payment status.
- Set VITE_GOOGLE_MAPS_API_KEY in admin/.env for the embedded admin map, plus Google Maps API keys restricted to the Android/iOS app identifiers for the customer map preview. Enable Maps SDKs as required. Delivery directions can still open from a saved address without a key.
- Customer order status updates can be sent through Expo Push. Set the EAS project ID in the mobile environment and build native push credentials before enabling it for customers.
- Store uploaded product/customer images in object storage in production; the local disk upload adapter is for development only. Enforce TLS, rotate secrets, and configure monitoring and backups.
- Build the admin static bundle with `pnpm run build:admin`; serve `admin/dist` through a CDN or static host. Deploy the API using `server/Dockerfile` and provide environment variables. `docker-compose.yml` is suitable for a single-node demonstration, not a highly available production topology.
- For the Vercel Services deployment, keep the admin and API on the same origin so the dashboard can use `/api` and `/uploads` without cross-origin requests. Remove any old `VITE_API_URL` setting from Vercel. Preview deployments are allowed through Vercel's `VERCEL_URL`; set `CLIENT_URL` to each production custom domain and configure database and payment secrets in Vercel's environment settings.
- The mobile app uses Expo EAS-compatible configuration. Set app identifiers, signing credentials, API URL, and platform map keys before publishing. Native maps, secure storage, and Razorpay require an Expo development/EAS build; Expo Go does not include those native modules.

## API overview

All routes are under `/api`. Authentication uses JWT bearer tokens and bcrypt-hashed passwords. Roles: `customer`, `admin`, `staff`, `delivery`. See `server/src/routes` for the route map. APIs cover authentication/profile, catalog, cart checkout/orders, payment order/verification/webhooks, admin analytics/catalog/inventory/customers/orders, delivery assignment/status, and image uploads. The app uses device location, reverse-geocoded addresses, and an interactive Google map preview; configure Google Maps keys for native maps services.

## Configuration

# See `server/.env.example`, `admin/.env.example`, and `mobile/.env.example`. Do not commit real credentials or production customer data.

# asain-chicken-app

Full-stack ordering and local delivery platform for Asian Chicken Centre, Hosur. The repository contains a React Native/Expo customer app, a React/Vite admin dashboard, and a Node/Express/MongoDB API
# asain_chicken_centre_update
# asain_chicken_centre_update
