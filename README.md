# TrafficFlow — Urban Traffic Intelligence Platform

TrafficFlow is a full-stack urban mobility and traffic intelligence application consisting of a React/TypeScript frontend (`traffic-flow-client`) and a NestJS/Prisma/PostgreSQL backend (`traffic-flow-server`).

---

## Repository Structure

```text
Traffic-Flow/
├── traffic-flow-client/   # React 19 + TypeScript + Vite + Tailwind CSS v4 frontend
└── traffic-flow-server/   # NestJS 11 + Prisma 6 + PostgreSQL backend
```

---

## Tech Stack

### Frontend (`traffic-flow-client`)
- **Framework & Build:** React 19, TypeScript, Vite 8
- **Styling & Icons:** Tailwind CSS v4, Lucide React
- **Routing:** React Router v7 (`react-router-dom`)
- **State:** React Context (`ThemeContext`, `AppStateContext`) with `localStorage` persistence for theme and profile settings
- **Installed for upcoming integration:** `leaflet`, `react-leaflet`, `socket.io-client`

### Backend (`traffic-flow-server`)
- **Framework:** NestJS 11 (`@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express`)
- **ORM & Database:** Prisma 6 (`@prisma/client`) + PostgreSQL
- **Authentication:** JWT (`@nestjs/jwt`, `@nestjs/passport`, `passport-jwt`) + password hashing with `bcrypt`
- **Validation & Config:** `class-validator`, `class-transformer`, `@nestjs/config`
- **Testing & Quality:** Jest, Supertest, ESLint, Prettier

---

## Current Features & Project Status

### Implemented in `traffic-flow-client`
- **`/` (`Landing`)** — Hero destination search, live system indicators, route preview card, feature showcase, testimonials, and legal/support modal.
- **`/login` & `/register`** — Auth UI with validation, password strength indicator, password visibility toggle, and forgot-password modal.
- **`/dashboard` (`Dashboard`)** — Satellite/Roadmap map view with geolocation centering, zoom controls, corridor monitoring switcher, and filterable live incident feed.
- **`/route-planner` (`RoutePlanning`)** — Origin/destination planner with route presets, GPS origin lookup, departure time, routing preferences (`Fastest`, `Shortest`, `Eco`, `Avoid Tolls`), selectable route cards, and Satellite/Roadmap toggle.
- **`/community` (`Community`)** — Community Watch feed with category filtering, new incident submission form, GPS quick-report FAB, upvoting/downvoting, live report breakdown, and expandable comment threads.
- **`/reports` (`TrafficReport`)** — Searchable, status-filterable incident list with an incident detail modal, status updater (`Active`, `Monitoring`, `Resolved`), and detour launcher.
- **`/analytics` (`Analytics`)** — Timeframe switcher (`7D`, `30D`, `YTD`, `Custom`), KPI cards, animated HTML5 `<canvas>` urban congestion heatmap, peak-hour chart, weekly traffic chart, and incident frequency donut chart.
- **`/profile` (`Profile`)** — Editable profile details, working dark/light theme switch, map style selector, push notification toggle, and delay alert threshold slider.

> **Frontend Note:** Currently runs as a standalone client using local/mock data and Google Maps `<iframe>` embeds while the backend modules are being built out.

### Implemented in `traffic-flow-server`
- **Global API Configuration:** `/api` route prefix, CORS support via `CORS_ORIGIN`, and strict `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`).
- **Database (`PrismaModule`):** Global `PrismaService` and PostgreSQL `User` model (`id`, `name`, `email`, `passwordHash`, `role`, `plan`, `avatar`, `mapStyle`, `pushNotifs`, `delayThresh`, `createdAt`, `updatedAt`).
- **Authentication (`AuthModule`):**
  - `POST /api/auth/register` — Registers a new user, hashes password with `bcrypt`, returns `{ accessToken, user }`.
  - `POST /api/auth/login` — Validates credentials, returns `{ accessToken, user }`.
  - `GET /api/auth/me` — Returns the authenticated user profile (requires `Authorization: Bearer <token>`).

---

## Setup

Quick setup for running both `traffic-flow-server` and `traffic-flow-client` locally:

1. **Install dependencies:**
   ```bash
   cd traffic-flow-server && npm install
   cd ../traffic-flow-client && npm install
   ```
2. **Configure environment variables:**
   Copy `traffic-flow-server/.env.example` to `traffic-flow-server/.env` and fill in your values.
   - Server variable names (`traffic-flow-server/.env`):
     - `DATABASE_URL`
     - `JWT_SECRET`
     - `JWT_EXPIRES_IN`
     - `PORT`
     - `CORS_ORIGIN`
   - Optional client variable names (`traffic-flow-client/.env`):
     - `VITE_API_URL`
     - `VITE_SOCKET_URL`
3. **Run database migrations & seed initial incidents:**
   ```bash
   cd traffic-flow-server
   npx prisma migrate dev
   npm run prisma:seed
   ```
4. **Start the backend & frontend dev servers:**
   ```bash
   # Terminal 1 (API + Socket.IO)
   cd traffic-flow-server
   npm run start:dev

   # Terminal 2 (Vite client)
   cd traffic-flow-client
   npm run dev
   ```

---

## Getting Started

### Prerequisites
- **Node.js** (v22+ / v24+ recommended) and **npm**
- **PostgreSQL** (local instance or hosted connection string)

### 1. Clone the Repository
```bash
git clone https://github.com/ayomide-3380/Traffic-Flow.git
cd Traffic-Flow
```

### 2. Backend Setup (`traffic-flow-server`)
```bash
cd traffic-flow-server
npm install
```

Create your `.env` file from `.env.example`:
```bash
cp .env.example .env
```

Update `traffic-flow-server/.env` with your PostgreSQL credentials and a strong JWT secret:
```env
DATABASE_URL="postgresql://postgres:YOUR_POSTGRES_PASSWORD@localhost:5432/traffic_flow?schema=public"
JWT_SECRET="replace-with-a-strong-random-secret"
JWT_EXPIRES_IN="7d"
PORT=3000
CORS_ORIGIN="http://localhost:5173"
```

Generate the Prisma client and run the initial database migration:
```bash
npx prisma generate
npx prisma migrate dev --name init
```

Start the backend in development mode:
```bash
npm run start:dev
```
The API will be available at `http://localhost:3000/api`.

### 3. Frontend Setup (`traffic-flow-client`)
Open a second terminal:
```bash
cd traffic-flow-client
npm install
npm run dev
```
The frontend dev server will run at `http://localhost:5173`.

---

## Available Scripts

### `traffic-flow-client`
| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite development server |
| `npm run build` | Type-check (`tsc -b`) and build production bundle |
| `npm run lint` | Run ESLint across the client codebase |
| `npm run preview` | Preview the production `dist/` build locally |

### `traffic-flow-server`
| Command | Description |
| --- | --- |
| `npm run start:dev` | Start NestJS in watch mode |
| `npm run build` | Compile NestJS TypeScript build |
| `npm run start:prod` | Run compiled production server (`node dist/main`) |
| `npm run lint` | Run ESLint with auto-fix |
| `npm test` | Run Jest unit tests |
| `npm run test:e2e` | Run Jest end-to-end tests |

---

## Roadmap
- [x] Frontend UI pages, routing, dark/light theme, and interactive mock workflows
- [x] NestJS + Prisma + PostgreSQL Auth module (`register`, `login`, `me` with JWT & bcrypt)
- [ ] Run initial PostgreSQL migration against live database
- [ ] `Reports` & `Comments` NestJS modules (CRUD, voting, status updates)
- [ ] `Users` preferences & `Analytics` aggregation endpoints
- [ ] Socket.IO real-time incident gateway
- [ ] Connect `traffic-flow-client` to NestJS API, `socket.io-client`, and interactive Leaflet maps
