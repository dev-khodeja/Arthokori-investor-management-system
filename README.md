# Arthokori

Arthokori is an investor and finance management web application with separate user, administrator, and accountant experiences. The project is organized as a React frontend and an Express/MongoDB backend.

## Features

- Investor registration, sign-in, dashboard, and account settings
- Transaction and expense submission and administration
- Profit/loss records and reporting
- Admin and accountant dashboards with role-based access
- Notes, to-dos, notifications, and messaging
- Email notifications, browser push notifications, and payment webhook routes

## Tech Stack

- **Frontend:** React 19, Vite, React Router, Tailwind CSS
- **Backend:** Node.js, Express, Mongoose, Socket.IO
- **Database:** MongoDB
- **Integrations:** SMTP email, Cloudinary, Web Push, and SSLCommerz payment provider

## Project Structure

```text
Arthokori/
├── Client/                 # React + Vite frontend
│   ├── public/             # Static assets and web app manifest
│   └── src/
│       ├── Pages/          # User, admin, and accountant pages
│       ├── components/     # Shared UI components
│       ├── context/        # React context
│       ├── hooks/          # Custom React hooks
│       ├── services/       # API services
│       └── utils/          # Frontend utilities
├── Server/                 # Express API and Socket.IO server
│   ├── config/             # Database and integration configuration
│   ├── middleware/         # Express middleware
│   ├── models/             # Mongoose models
│   ├── routes/             # API routes
│   ├── scripts/            # Admin setup and maintenance scripts
│   ├── services/           # Backend integrations
│   └── server.js           # Server entry point
├── .gitignore
└── README.md
```

## Prerequisites

- Node.js **20.19+** (or **22.12+**) and npm
- A MongoDB instance, local or hosted
- Integration accounts/credentials for optional services you plan to use

## Local Setup

### 1. Configure the backend

Create `Server/.env` and set at least the database URI and a strong JWT secret:

```env
PORT=5000
NODE_ENV=development
APP_NAME=Arthokori
MONGODB_URI=mongodb://127.0.0.1:27017/arthokori
JWT_SECRET=replace-with-a-long-random-secret
CLIENT_URLS=http://localhost:5173
CLIENT_URL=http://localhost:5173
SERVER_URL=http://localhost:5000
```

Optional backend variables:

| Variable(s) | Purpose |
| --- | --- |
| `EMAIL_USER`, `EMAIL_PASS` | SMTP account credentials for email. For Gmail, use an app password. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | SMTP connection settings. The default host is `smtp.gmail.com`; port defaults to `465`. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary media uploads. |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Browser push notifications. |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_DEFAULT_PASSWORD` | Initial administrator account creation. The password must have at least 8 characters and include uppercase, lowercase, a number, and a special character. |
| `ADMIN_EMAIL_TO_RESET`, `ADMIN_RESET_PASSWORD` | Optional target email and new password for the admin password reset script. |

`CLIENT_URLS` is a comma-separated allowlist of frontend origins for CORS. Set it to the deployed frontend origin(s) in production.

### 2. Configure the frontend

Create `Client/.env`:

```env
VITE_API_BASE_URL=http://localhost:5000/api
VITE_VAPID_PUBLIC_KEY=
```

The API URL defaults to `http://localhost:5000/api` if `VITE_API_BASE_URL` is not set. Only expose public configuration in `Client/.env`; Vite variables are bundled into browser code. Never put private keys, passwords, or server secrets in frontend variables.

### 3. Install dependencies

Run each command from the project root in its own terminal:

```powershell
cd Server
npm ci
```

```powershell
cd Client
npm ci
```

### 4. Start the application

Start the backend:

```powershell
cd Server
npm run dev
```

Start the frontend in a second terminal:

```powershell
cd Client
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`). The backend health endpoint is `http://localhost:5000/api/health`.

## Admin Account

After configuring `MONGODB_URI`, `ADMIN_EMAIL`, and a strong `ADMIN_DEFAULT_PASSWORD` in `Server/.env`, create the first admin account:

```powershell
cd Server
npm run setup-admin
```

To reset an administrator password:

```powershell
cd Server
npm run reset-admin-password
```

Set `ADMIN_EMAIL_TO_RESET` to target a specific admin and `ADMIN_RESET_PASSWORD` to provide the new strong password before running the script. If omitted, the script targets the first admin and uses a built-in fallback password; it also prints the resulting password to the terminal. Prefer explicitly setting a unique password and do not share or commit it.

## Useful Commands

| Location | Command | Description |
| --- | --- | --- |
| `Client/` | `npm run dev` | Start the Vite development server |
| `Client/` | `npm run build` | Create the production frontend build |
| `Client/` | `npm run preview` | Preview the production build locally |
| `Client/` | `npm run lint` | Run ESLint |
| `Server/` | `npm run dev` | Start the backend with Nodemon |
| `Server/` | `npm start` | Start the backend with Node.js |
| `Server/` | `npm run setup-admin` | Create the first admin account |
| `Server/` | `npm run reset-admin-password` | Reset an admin password |

## Environment and Secret Safety

Keep local environment files in `Client/.env` and `Server/.env`. They are excluded by the root `.gitignore`, along with nested `node_modules/`, build output, logs, local caches, and private key files. The npm lockfiles are intentionally **not** ignored so dependency installs can be reproduced.

If a secret has ever been committed or shared, remove it from the affected service and rotate it; adding it to `.gitignore` does not remove it from existing Git history.
