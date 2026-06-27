# Notification Service API

A production-grade **Notification Service** backend built with **Node.js**, **TypeScript**, and **MongoDB**. It handles email and SMS notifications, stores them in a database, and exposes a clean REST API — all packaged inside Docker containers for easy deployment anywhere.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Local Development](#local-development)
  - [Docker Setup](#docker-setup)
- [API Reference](#api-reference)
  - [POST /api/notifications](#post-apinotifications)
  - [GET /api/notifications](#get-apinotifications)
  - [GET /health](#get-health)
- [Environment Variables](#environment-variables)
- [Running Tests](#running-tests)
- [Project Architecture](#project-architecture)
- [Scripts](#scripts)

---

## Features

- ✅ **Send Notifications** — supports Email and SMS channels
- ✅ **Payload Validation** — strict input validation with descriptive error messages
- ✅ **MongoDB Persistence** — every notification is stored with timestamps and status
- ✅ **Pagination** — browse notifications with `?page=` and `?limit=` query params
- ✅ **Layered Architecture** — Controller → Service → Repository (clean separation)
- ✅ **TypeScript Strict Mode** — zero runtime type surprises
- ✅ **Comprehensive Tests** — 60 tests across unit and integration suites (93%+ coverage)
- ✅ **Docker Ready** — multi-stage build + Docker Compose with health checks

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js 18 |
| Language | TypeScript 5 (strict mode) |
| HTTP Framework | Express 4 |
| Database | MongoDB 6 via Mongoose |
| Validation | Zod |
| Testing | Jest + Supertest + mongodb-memory-server |
| Containerization | Docker + Docker Compose |

---

## Project Structure

```
notification-service/
├── src/
│   ├── config/
│   │   └── database.ts              # MongoDB connection helpers
│   ├── controllers/
│   │   └── NotificationController.ts # HTTP request/response handling
│   ├── middlewares/
│   │   ├── validateRequest.ts        # Zod-based input validation
│   │   └── errorHandler.ts           # Global error handler + AppError class
│   ├── models/
│   │   ├── types.ts                  # TypeScript interfaces & enums
│   │   └── Notification.ts           # Mongoose schema & model
│   ├── repositories/
│   │   └── NotificationRepository.ts # All database operations
│   ├── routes/
│   │   └── notificationRoutes.ts     # Route declarations
│   ├── services/
│   │   └── NotificationService.ts    # Business logic & dispatch simulation
│   ├── app.ts                        # Express app factory
│   └── server.ts                     # Application entrypoint
│
├── tests/
│   ├── helpers/testServer.ts          # Shared in-memory DB setup
│   ├── unit/
│   │   ├── NotificationService.test.ts
│   │   ├── NotificationRepository.test.ts
│   │   └── errorHandler.test.ts
│   └── integration/
│       └── notification.test.ts
│
├── .env.example                       # Environment variable template
├── .dockerignore
├── .gitignore
├── Dockerfile                         # Multi-stage Docker build
├── docker-compose.yml                 # MongoDB + API orchestration
├── jest.config.ts
├── package.json
└── tsconfig.json
```

---

## Getting Started

### Prerequisites

- **Node.js** v18+ → [nodejs.org](https://nodejs.org)
- **npm** v9+
- **MongoDB** (local or Atlas) — OR use the Docker setup (no MongoDB installation needed)
- **Docker** + **Docker Compose** — for the containerized setup

---

### Local Development

```bash
# 1. Clone the repository
git clone <your-repo-url>
cd notification-service

# 2. Install dependencies
npm install

# 3. Set up environment variables
cp .env.example .env
# Edit .env and set your MONGODB_URI

# 4. Start the development server (with hot reload)
npm run dev

# Server starts at: http://localhost:3000
```

---

### Docker Setup

No need to install MongoDB locally — Docker Compose spins everything up:

```bash
# Build and start both containers (MongoDB + API)
docker-compose up --build

# Run in background
docker-compose up --build -d

# Stop containers
docker-compose down

# Stop and delete stored data
docker-compose down -v
```

The API will be available at **http://localhost:3000** once both containers are healthy.

> **How it works:** MongoDB starts first and runs a health check (`mongosh ping`). The API container only starts after MongoDB reports healthy — preventing connection failures on startup.

---

## API Reference

### POST `/api/notifications`

Creates and dispatches a new notification.

**Request Headers:**
```
Content-Type: application/json
```

**Request Body:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `recipient` | string | ✅ Yes | Email address or phone number |
| `type` | `"email"` \| `"sms"` | ✅ Yes | Notification channel |
| `subject` | string | ✅ For email | Subject line (required only when type is `email`) |
| `body` | string | ✅ Yes | Message content |

**Example — Email:**
```bash
curl -X POST http://localhost:3000/api/notifications \
  -H "Content-Type: application/json" \
  -d '{
    "recipient": "user@example.com",
    "type": "email",
    "subject": "Welcome!",
    "body": "Thanks for signing up."
  }'
```

**Example — SMS:**
```bash
curl -X POST http://localhost:3000/api/notifications \
  -H "Content-Type: application/json" \
  -d '{
    "recipient": "+15551234567",
    "type": "sms",
    "body": "Your OTP is 482910"
  }'
```

**Success Response — 201 Created:**
```json
{
  "id": "6851a3f...",
  "recipient": "user@example.com",
  "type": "email",
  "subject": "Welcome!",
  "body": "Thanks for signing up.",
  "status": "sent",
  "createdAt": "2024-06-27T10:00:00.000Z",
  "updatedAt": "2024-06-27T10:00:00.000Z"
}
```

**Validation Error — 400 Bad Request:**
```json
{
  "message": "Validation failed",
  "errors": [
    "subject: subject is required when type is \"email\""
  ]
}
```

---

### GET `/api/notifications`

Retrieves a paginated list of all notifications, ordered newest-first.

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `page` | number | `1` | Page number (1-based) |
| `limit` | number | `10` | Records per page (max: 100) |

**Example:**
```bash
curl "http://localhost:3000/api/notifications?page=1&limit=5"
```

**Success Response — 200 OK:**
```json
{
  "data": [
    {
      "id": "6851a3f...",
      "recipient": "user@example.com",
      "type": "email",
      "subject": "Welcome!",
      "body": "Thanks for signing up.",
      "status": "sent",
      "createdAt": "2024-06-27T10:00:00.000Z",
      "updatedAt": "2024-06-27T10:00:00.000Z"
    }
  ],
  "totalItems": 42,
  "totalPages": 9,
  "page": 1,
  "limit": 5
}
```

---

### GET `/health`

Lightweight health check endpoint used by Docker and load balancers.

```bash
curl http://localhost:3000/health
```

**Response — 200 OK:**
```json
{
  "status": "ok",
  "service": "notification-service",
  "timestamp": "2024-06-27T10:00:00.000Z"
}
```

---

## Environment Variables

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

| Variable | Description | Example |
|----------|-------------|---------|
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017/notification-service` |
| `PORT` | Port the server listens on | `3000` |
| `NODE_ENV` | Environment name | `development` \| `production` \| `test` |

> ⚠️ **Never commit your `.env` file.** It is listed in `.gitignore`. Use `.env.example` as a safe template to share.

---

## Running Tests

```bash
# Run all tests
npm test

# Run with coverage report
npm run test:coverage

# Run only unit tests
npm run test:unit

# Run only integration tests
npm run test:integration
```

**Coverage Results:**

```
Test Suites: 4 passed, 4 total
Tests:       60 passed, 60 total

Statements : 100%
Branches   :  93.1%   (threshold: 80% ✅)
Functions  : 100%
Lines      : 100%
```

**Test Strategy:**

| Suite | Type | What it tests |
|-------|------|--------------|
| `NotificationService.test.ts` | Unit | Business logic with mocked repository |
| `NotificationRepository.test.ts` | Unit | Database queries against in-memory MongoDB |
| `errorHandler.test.ts` | Unit | All error handler branches |
| `notification.test.ts` | Integration | Full HTTP lifecycle via Supertest |

---

## Project Architecture

```
HTTP Request
     │
     ▼
┌─────────────────┐
│  Express Router  │  notificationRoutes.ts
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│   Validation    │  validateRequest.ts (Zod)
│   Middleware    │  → 400 if invalid
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│   Controller    │  NotificationController.ts
│  (HTTP layer)   │  Parses req, calls service, sends res
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│    Service      │  NotificationService.ts
│ (Business Logic)│  Simulates dispatch, determines status
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│   Repository    │  NotificationRepository.ts
│  (DB Gateway)   │  All MongoDB queries isolated here
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│    MongoDB      │  Persistent storage
└─────────────────┘
```

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server with hot reload (ts-node-dev) |
| `npm run build` | Compile TypeScript → `dist/` |
| `npm start` | Run compiled production server |
| `npm test` | Run all tests |
| `npm run test:coverage` | Run tests + generate coverage report |
| `npm run test:unit` | Run unit tests only |
| `npm run test:integration` | Run integration tests only |
| `npm run lint` | Type-check without emitting files |
