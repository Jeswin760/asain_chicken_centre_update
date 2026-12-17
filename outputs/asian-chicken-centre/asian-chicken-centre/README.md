# Asian Chicken Centre

Full-stack ordering and local delivery platform for Asian Chicken Centre, Hosur. The repository contains a React Native/Expo customer app, a React/Vite admin dashboard, and a Node/Express/MongoDB API.

## Run locally

Requirements: Node.js 20+, npm 10+, MongoDB 7+ configured as a replica set (or MongoDB Atlas), and an Expo development build for native maps and Razorpay.

1. Copy `server/.env.example` to `server/.env`; set a long `JWT_SECRET`, MongoDB URI, and provider credentials. `PAYMENT_PROVIDER=mock` leaves payment verification for local development; set Razorpay credentials and `PAYMENT_PROVIDER=razorpay` for live checkout.
2. Run `pnpm install` at the repository root. For a local single-node MongoDB, start it with replica-set mode (`mongod --replSet rs0 --bind_ip_all`) and initialize once with `mongosh --eval "rs.initiate()"`. `docker compose up --build` starts MongoDB and initializes the replica set for you.
3. Start the API with `pnpm run dev:api` (port 4000), then admin with `pnpm run dev:admin` (port 5173). The Vite proxy forwards `/api` to the API.
4. Set `EXPO_PUBLIC_API_URL` in `mobile/.env` to an API URL reachable by your phone (for a physical device use your computer's LAN IP), then run `pnpm run dev:mobile`.
5. Create an admin account with `POST /api/auth/register` only while `ALLOW_ADMIN_REGISTRATION=true`, or promote an existing account directly in the database. Do not expose admin registration in a public production environment.

## Production checklist

- Use managed MongoDB with backups and a network allowlist; set `NODE_ENV=production`, strong secrets, and the exact HTTPS admin `CLIENT_URL` allowlist (comma-separated if needed).
- Set Razorpay live keys, configure `/api/payments/webhook` with the webhook secret, and set the provider's webhook URL. Never trust client-reported payment status.
- Set Google Maps API keys with Android/iOS package restrictions and the required Maps SDK / Places API enabled. The app falls back to manual address entry when no key is configured.
- Customer order status updates can be sent through Expo Push. Set the EAS project ID in the mobile environment and build native push credentials before enabling it for customers.
- Store uploaded product/customer images in object storage in production; the local disk upload adapter is for development only. Enforce TLS, rotate secrets, and configure monitoring and backups.
- Build the admin static bundle with `pnpm run build:admin`; serve `admin/dist` through a CDN or static host. Deploy the API using `server/Dockerfile` and provide environment variables. `docker-compose.yml` is suitable for a single-node demonstration, not a highly available production topology.
- The mobile app uses Expo EAS-compatible configuration. Set app identifiers, signing credentials, API URL, and platform map keys before publishing. Native maps, secure storage, and Razorpay require an Expo development/EAS build; Expo Go does not include those native modules.

## API overview

All routes are under `/api`. Authentication uses JWT bearer tokens and bcrypt-hashed passwords. Roles: `customer`, `admin`, `staff`, `delivery`. See `server/src/routes` for the route map. APIs cover authentication/profile, catalog, cart checkout/orders, payment order/verification/webhooks, admin analytics/catalog/inventory/customers/orders, delivery assignment/status, and image uploads. The app uses device location, reverse-geocoded addresses, and an interactive Google map preview; configure Google Maps keys for native maps services.

## Configuration

See `server/.env.example`, `admin/.env.example`, and `mobile/.env.example`. Do not commit real credentials or production customer data.
