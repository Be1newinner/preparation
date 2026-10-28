# backend

> Generated with [create-express-type](https://github.com/Be1newinner/create-express-type) v3.1.0

Production-ready TypeScript + Express.js backend API.

## 🛠️ Stack

- **Framework**: Express.js 5 + TypeScript
- **Database**: None
- **Validation**: Zod — env vars at startup, requests via the `validate()` middleware
- **API Docs**: OpenAPI 3 generated from the Zod schemas, Swagger UI at `/docs`
- **Logger**: Pino (structured JSON in prod, pretty in dev)
- **Security**: Helmet, CORS, Express Rate Limit
- **Code Quality**: ESLint, Prettier, Husky, lint-staged
- **Testing**: Vitest + Supertest
- **Deployment**: Multi-stage Dockerfile + docker-compose

---

## 🚀 Getting Started

```bash
cp .env.example .env   # then fill in your secrets
pnpm run dev
```

- API: `http://localhost:9120/api/v1`
- Docs: `http://localhost:9120/docs`
- Health: `http://localhost:9120/health`


### Docker

```bash
docker compose up --build
```

---

## 🧩 Adding a Feature

```bash
pnpm run gen:feature order
```

Creates `src/features/order/` (schema, model, service, controller, routes with API docs),
a test in `__tests__/order.test.ts`, and mounts it at `/api/v1/orders`.

---

## 📜 Available Scripts

| Script | Description |
| --- | --- |
| `pnpm run dev` | Start dev server with hot reload |
| `pnpm run build` | Build production bundle |
| `pnpm run start` | Start production server |
| `pnpm run check` | Run TypeScript type check |
| `pnpm run lint` | Run ESLint |
| `pnpm run test` | Run Vitest tests |
| `pnpm run gen:feature` | Scaffold a new feature module |

---

## 🌐 API Endpoints

See `/docs` for the full, interactive reference.

- `GET /health` — Server health status & uptime
- `POST /api/v1/auth/register` — Register new user
- `POST /api/v1/auth/login` — Login user (JWT token)
- `GET /api/v1/auth/profile` — Current user (requires Bearer token)
- `GET /api/v1/products` — List products
- `GET /api/v1/products/:id` — Get product by ID
