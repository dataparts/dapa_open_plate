# Open Plate

### Universal File Naming API

**Generate consistent, structured, and traceable filenames through a simple API and web interface.**

Open Plate is a developer-focused file naming platform that converts human-readable file descriptions into standardized filenames. It provides a REST API for generating and retrieving naming records, a web interface for interacting with the API, and SQLite storage for local development and PostgreSQL support for configured production deployments.

## Current Availability

- **Public website preview:** [Open Plate temporary preview](https://odd-glade-4545.trinab.workers.dev/). This deployment hosts the frontend only. The backend API is not deployed at this URL, so sign-in, cloud sync, and other backend-dependent features are not available in this preview. The preview URL is temporary.
- **Browser extension:** The extension implementation and automated tests are complete. It is not publicly distributed yet; public release is awaiting approval. Manual Chrome testing is still marked as not verified in `extension/QA_RESULTS.md`, and the store-preparation checklist remains open.


[Features](#features) · [Getting Started](#getting-started) · [GitHub Codespaces](#run-with-github-codespaces) · [API Reference](#api-reference) · [Testing](#testing) · [Troubleshooting](#troubleshooting)

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [How It Works](#how-it-works)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Getting Started](#getting-started)
- [Run Locally on Windows](#run-locally-on-windows)
- [Run Locally on macOS and Linux](#run-locally-on-macos-and-linux)
- [Run with GitHub Codespaces](#run-with-github-codespaces)
- [API Reference](#api-reference)
- [Naming Convention](#naming-convention)
- [Configuration](#configuration)
- [Testing](#testing)
- [Production Build](#production-build)
- [Troubleshooting](#troubleshooting)
- [Security and Data Storage](#security-and-data-storage)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

File naming becomes difficult to manage when different applications, users, and workflows follow different conventions. Inconsistent filenames are harder to identify, organize, retrieve, and process programmatically.

Open Plate provides a standardized file naming workflow. Users submit a file description through the web interface or API. Open Plate generates a structured filename and stores the resulting record so it can be retrieved later by its unique identifier.

### Project Goals

- Standardize filenames using a predictable naming convention.
- Provide a reusable REST API for file naming workflows.
- Offer a web interface for generating and viewing naming results.
- Persist generated records using SQLite.
- Support automated testing and maintainable development.
- Make the project easy to run locally or in GitHub Codespaces.

## Features

### File Naming API

- Generate standardized filenames from submitted naming information.
- Return generated filenames and unique record identifiers.
- Retrieve previously stored records by identifier.
- Versioned API endpoints under `/api/v1`.

### Web Interface

- React-based interface for interacting with Open Plate.
- Form-based filename generation and file upload interface.
- Structured presentation of generated results.
- Sidebar navigation and documentation modal.
- API error handling and user feedback.

### Data Persistence

- SQLite-backed storage for naming records.
- Unique identifiers for retrieving stored records.
- Database initialization and persistence managed by the backend.

### Developer Experience

- TypeScript backend and frontend.
- Automated backend tests with Jest and Supertest.
- Frontend development and production build scripts.
- GitHub Codespaces development-container configuration.
- One-command startup through `npm run codespace`.

> **Note:** The exact filename-generation rules and upload behavior are defined by the implementation. Refer to `Blueprint.txt` and the API source for authoritative behavior.

## How It Works

1. A user submits naming information through the frontend or REST API.
2. The backend validates and processes the submitted information.
3. The naming logic generates a standardized filename.
4. The backend stores the naming record in SQLite.
5. The API returns the generated filename and its record identifier.
6. The user can retrieve the stored record using that identifier.

### High-Level Architecture

```text
┌─────────────────────────────────────┐
│            User / Client            │
└──────────────────┬──────────────────┘
                   │
                   ▼
┌─────────────────────────────────────┐
│       React + TypeScript UI         │
│          Vite Development           │
└──────────────────┬──────────────────┘
                   │ HTTP / REST API
                   ▼
┌─────────────────────────────────────┐
│       Express + TypeScript API      │
│                                     │
│  Validation → Naming Logic → Routes │
└──────────────────┬──────────────────┘
                   │
                   ▼
┌─────────────────────────────────────┐
│             SQLite                  │
│       Persistent Naming Records     │
└─────────────────────────────────────┘
```

During development, Vite proxies API requests to the backend.

## Technology Stack

| Layer | Technology |
|---|---|
| Backend runtime | Node.js 22+ |
| Backend language | TypeScript |
| Backend framework | Express |
| Database | SQLite via `better-sqlite3` |
| Frontend framework | React |
| Frontend language | TypeScript |
| Frontend tooling | Vite |
| Test framework | Jest |
| API testing | Supertest |
| Development environment | GitHub Codespaces / VS Code |

## Project Structure

```text
dapa_open_plate/
├── .devcontainer/
│   └── devcontainer.json       # Codespaces configuration (Node 22 image)
├── .github/
│   └── copilot-instructions.md # Repository-specific guidance
├── focus/                      # Backend tests
├── frontend/
│   ├── public/                 # Static assets
│   ├── src/
│   │   ├── components/         # React UI components
│   │   ├── services/           # API client
│   │   ├── types/              # TypeScript types
│   │   ├── App.tsx             # Main application
│   │   ├── index.css           # Application styles
│   │   └── main.tsx            # Frontend entry point
│   ├── .env.example            # Frontend environment template
│   ├── package.json
│   └── vite.config.ts
├── scripts/
│   └── start-codespace.sh      # Codespaces startup script
├── src/
│   ├── db.ts                   # Database setup and access
│   ├── index.ts                # Backend entry point
│   ├── plateService.ts         # Naming service
│   └── router.ts               # API routes
├── .gitignore
├── .nvmrc                      # Node.js version (22)
├── Blueprint.txt               # Project specification
├── jest.config.ts
├── LICENSE
├── package.json                # Backend scripts and dependencies
├── package-lock.json
├── tsconfig.json
└── README.md
```

The structure highlights the principal files. Other test and configuration files may also be present. The `dist/`, `node_modules/` and `openplate.db` entries are generated at build or run time.

---

## Prerequisites

- **Node.js 22 or newer.** This is a hard requirement: `better-sqlite3` v13 declares `node >=22`, and running it on Node 20 crashes the process (see [Troubleshooting](#segmentation-fault-on-startup)).
- **npm** (included with Node.js).
- **Git**.
- A terminal or code editor. Visual Studio Code is recommended.

Check your versions:

```bash
node --version    # must print v22.x.x or newer
npm --version
git --version
```

The `.nvmrc` file pins the intended major version. If you use `nvm`, run `nvm use` in the project root.

---

## Getting Started

Clone the repository:

```bash
git clone https://github.com/dataparts/dapa_open_plate.git
cd dapa_open_plate
```

The DataParts repository uses `dev` as its integration branch. After cloning, switch to `dev` if Git checks out another branch:

```bash
git checkout dev
```

Install backend dependencies:

```bash
npm ci
```

Install frontend dependencies:

```bash
npm --prefix frontend ci
```

Let both commands finish. Do not interrupt `npm ci` with `Ctrl+C`, because that leaves `node_modules` partially installed.

---

## Run Locally on Windows

These instructions use PowerShell and Visual Studio Code.

### 1. Install Node.js 22

Install Node.js 22 and verify it:

```powershell
node --version
npm --version
```

If you use a Node version manager, switch to Node.js 22 before installing dependencies.

### 2. Clone the repository

```powershell
git clone https://github.com/dataparts/dapa_open_plate.git
cd dapa_open_plate
git checkout dev
```

### 3. Install dependencies

```powershell
npm ci
npm --prefix frontend ci
```

### 4. Start the backend

In a terminal at the repository root:

```powershell
npm run dev
```

The API is expected at `http://localhost:3000`. Verify it at `http://localhost:3000/health`. Keep this terminal open.

### 5. Start the frontend

In a second terminal at the repository root:

```powershell
npm run frontend:dev
```

Open `http://localhost:5173`.

### Note on `npm run codespace`

The `npm run codespace` script uses Bash and is intended for the Codespaces Linux environment. On Windows, run the backend and frontend in two separate PowerShell terminals as shown above. Use WSL if you want to run the Bash script.

---

## Run Locally on macOS and Linux

### 1. Clone and install

```bash
git clone https://github.com/dataparts/dapa_open_plate.git
cd dapa_open_plate
git checkout dev

nvm use          # optional: reads .nvmrc and switches to Node 22
npm ci
npm --prefix frontend ci
```

### 2. Start the backend

```bash
npm run dev
```

The API is available at `http://localhost:3000`.

### 3. Start the frontend

In another terminal:

```bash
npm run frontend:dev
```

Open `http://localhost:5173`.

### 4. Verify the API

```bash
curl http://localhost:3000/health
```

A successful response means the backend is running.

---

## Run with GitHub Codespaces

GitHub Codespaces provides a cloud development environment with the repository and its tools available in browser-based VS Code. No local setup is required.

The repository is public, so any GitHub account can create a Codespace on it. Usage counts against that account's own free Codespaces quota.

### How the environment is configured

- `.devcontainer/devcontainer.json` uses the image `mcr.microsoft.com/devcontainers/javascript-node:1-22-bookworm`, which provides Node.js 22.
- The container runs `npm ci && npm --prefix frontend ci` automatically after creation.
- Ports `3000` (API) and `5173` (frontend) are forwarded.
- `.nvmrc` contains `22`.

### 1. Create a Codespace

1. Open **https://github.com/dataparts/dapa_open_plate**.
2. Use the branch dropdown to select the branch containing the Codespaces setup. Select the `dev` integration branch after this update is merged.
3. Click **Code**.
4. Open the **Codespaces** tab.
5. Click **Create codespace on `<branch>`**.

> **Important:** The Codespace must be created from a branch that contains the Node 22 `devcontainer.json`. A Codespace created from a branch without it uses Node 20, and the backend will crash with a segmentation fault.

If the Codespaces option is missing, sign in to GitHub and check that Codespaces is available for your account.

### 2. Wait for setup to finish

The first setup can take several minutes while the container is built and dependencies are installed. Wait until the terminal prompt appears.

Confirm the Node version:

```bash
node --version
```

Expected output:

```text
v22.x.x
```

If it prints `v20.x.x`, rebuild the container: press `Ctrl+Shift+P`, run **Codespaces: Rebuild Container**, wait for it to finish, and check again.

### 3. Start the application

In the Codespaces terminal, run:

```bash
npm run codespace
```

The startup script:

1. Builds the backend TypeScript source (`tsc`).
2. Starts the backend on port `3000`.
3. Waits for the `/health` endpoint to report healthy.
4. Starts the Vite frontend on port `5173`.
5. Keeps both services running while the terminal process stays active.

Expected output:

```text
Building backend...
Starting backend on port 3000...
Backend is healthy at http://127.0.0.1:3000/health
Starting frontend...
```

### 4. Open the app

1. Open the **Ports** tab in VS Code.
2. Find port `5173`.
3. Open its forwarded address in your browser (a popup may also offer this).

The backend's forwarded address on port `3000` can be used for API access and health checks.

### 5. Stop the application

Press `Ctrl+C` in the terminal running `npm run codespace`. The script stops its child processes when it exits.

### Notes

- Creating a Codespace does not start the app automatically. Run `npm run codespace` after it opens.
- Changes to `.devcontainer/devcontainer.json` only take effect when a Codespace is created or rebuilt. Existing Codespaces keep their old image until rebuilt.

---

## API Reference

The backend exposes a versioned REST API under `/api/v1`.

### Health Check

```http
GET /health
```

Checks whether the backend is responding.

```bash
curl http://localhost:3000/health
```

In Codespaces, use the forwarded port URL when accessing the backend from outside the container.

### Generate a Naming Record

```http
POST /api/v1/plate
```

Creates a naming record and returns the generated filename and a record identifier.

The request body must follow the schema implemented by the API. See `src/router.ts`, `src/plateService.ts` and `Blueprint.txt` for the exact fields and validation rules. Illustrative request shape:

```json
{
  "filename": "google chrome passwords.csv"
}
```

A successful response includes the generated filename and a unique identifier for retrieving the record.

### Retrieve a Naming Record

```http
GET /api/v1/plate/:id
```

```bash
curl http://localhost:3000/api/v1/plate/YOUR_RECORD_ID
```

Replace `YOUR_RECORD_ID` with the identifier returned by the create endpoint.

### Authentication

The backend exposes these existing account-authentication routes:

```http
POST /api/v1/auth/otp/request
POST /api/v1/auth/otp/verify
POST /api/v1/auth/otp/complete
POST /api/v1/auth/register
POST /api/v1/auth/login
POST /api/v1/auth/google
POST /api/v1/auth/logout
GET  /api/v1/auth/me
PATCH /api/v1/auth/settings
DELETE /api/v1/auth/account
```

Email OTP and Google sign-in are implemented in the frontend and backend. Google sign-in requires server-side Google configuration; never place the Google client secret in frontend or `VITE_*` environment variables.

### API Documentation

If Swagger UI is enabled in the running backend, it is available at:

```text
http://localhost:3000/docs
```

Check the backend implementation if the route differs in your version.

---

## Naming Convention

Open Plate separates a filename into meaningful components. The project specification describes the general format as:

```text
<platform>_<place>_<persona>_<purpose>[_extras...]_<language>_<date>.<ext>
```

The components are the platform, place, persona, purpose, optional extras, language, date and file extension.

Example from the project specification:

```text
google chrome passwords.csv
    ↓
dapa_gogl_chrm_pswd_usen_6811.csv
```

The exact transformation rules, abbreviations, fallback behavior and date encoding are defined by the implementation and `Blueprint.txt`. Use the naming logic and its tests as the authoritative reference.

---

## Configuration

### Backend

Key files:

- `src/index.ts` — backend entry point.
- `src/router.ts` — API routes.
- `src/db.ts` — database setup.
- `src/plateService.ts` — naming and persistence logic.
- `tsconfig.json` — TypeScript compiler configuration.

The backend listens on the port in the `PORT` environment variable. The Codespaces startup script sets it to `3000`.

### Frontend

Key files:

- `frontend/vite.config.ts` — Vite dev server and API proxy.
- `frontend/src/services/api.ts` — frontend API client.
- `frontend/.env.example` — example frontend environment configuration.

The frontend dev server uses port `5173`. To use a custom API base URL, check `frontend/.env.example` for the supported variable.

Do not put credentials or secrets in frontend environment variables. Anything exposed to the browser is public.

### Node.js Version

`.nvmrc` pins the major version:

```text
22
```

`.devcontainer/devcontainer.json` uses a matching Node 22 image. If you change the Node version, verify compatibility with native dependencies, especially `better-sqlite3`, and update both files together.

### Database

- **Local development:** SQLite is the default. Set `DB_PATH` to choose another local file, for example `DB_PATH=openplate.db`. The backend never connects to PostgreSQL unless `OPENPLATE_DATABASE_URL` is explicitly set.
- **Tests:** SQLite always uses an in-memory database (`:memory:`). Tests ignore `DB_PATH` and PostgreSQL configuration.
- **Production:** set `OPENPLATE_DATABASE_URL` server-side to an PostgreSQL connection URL. Set `NODE_ENV=production` to require this configuration; the backend will fail startup rather than silently fall back to SQLite.
- Optional PostgreSQL settings are `OPENPLATE_DATABASE_SSL=require` and `OPENPLATE_DATABASE_POOL_MAX=<positive integer>`.

### Email OTP Registration

The existing server-side email OTP flow uses `src/auth/emailProvider.ts` and requires:

- `EMAIL_FROM`: a sender address or sender identity accepted by the configured provider.
- `RESEND_API_KEY`: a Resend server API key.

Before live delivery works, verify the sender domain/address in Resend and use the verified identity for `EMAIL_FROM`. Resend credentials and sender configuration are server-side only. Never place them in `VITE_*` variables or frontend code.

Example placeholders:

```dotenv
EMAIL_FROM=no-reply@your-domain.example
RESEND_API_KEY=re_<your-resend-api-key>
```

The `GET /api/v1/auth/config` response reports `emailOtpEnabled: true` only when the server has an `EMAIL_FROM` and a provider configuration. When missing, registration returns the existing `EMAIL_NOT_CONFIGURED` setup state. Tests use a mocked in-process email sender and never call Resend.
