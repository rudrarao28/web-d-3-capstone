# Name: Rudra Pratap Singh
# Roll No: 2501730451
# GarageGo – Vehicle Service Booking System (MERN Capstone)

Vehicle owners book service slots at garages and track progress live. Garage managers run bookings, job cards and revenue reports. Admins manage the platform.

**Stack:** React, React Router, Context API, Fetch API, socket.io-client | Node, Express, MongoDB/Mongoose, bcrypt, JWT (access + refresh), Socket.IO

## Setup
Requires Node 18+ and MongoDB (local or Atlas).

    cd backend
    npm install
    cp .env.example .env        (Windows: copy .env.example .env)   # then edit values
    npm run seed
    npm run dev                 # http://localhost:5000

    cd frontend
    npm install
    npm run dev                 # http://localhost:5173

## Environment variables
Backend (`backend/.env`, never committed):
| Variable | Purpose |
|---|---|
| PORT | API port (5000) |
| MONGO_URI | MongoDB connection string |
| JWT_SECRET | Signs access tokens |
| JWT_EXPIRES_IN | Access token lifetime (15m) |
| JWT_REFRESH_SECRET | Signs refresh tokens (use a different value) |
| JWT_REFRESH_EXPIRES_IN | Refresh token lifetime (7d) |
| CLIENT_URL | Frontend origin allowed by CORS |

Frontend (`frontend/.env`, optional): `VITE_API_URL` (default http://localhost:5000)

## Demo credentials (after `npm run seed`)
- Admin: admin@garagego.com / Admin@123
- Owner: owner@garagego.com / Owner@123
- Manager: manager@garagego.com / Manager@123 (has revenue data)
- Manager 2: manager2@garagego.com / Manager@123

## Architecture
- **MVC backend:** `config/`, `models/`, `controllers/`, `routes/`, `middleware/` (JWT auth, RBAC, centralised error handler), `sockets/`, `utils/`
- **Auth:** bcrypt password hashing; short-lived access token + rotating refresh token (only a SHA-256 hash is stored). The frontend refreshes automatically on a 401 and logout revokes the token.
- **RBAC:** `protect` + `authorize('owner'|'manager'|'admin')`; ownership checks on vehicles/bookings.
- **Database:** see [docs/ER-diagram.md](docs/ER-diagram.md). Unique partial index on (garage, date, slot) prevents double booking. Aggregation pipelines power revenue reports and admin stats.
- **Real time:** each user joins a private Socket.IO room; status changes store a Notification and push it live, and the owner's booking page updates without refresh.
- **Status flow:** booking status (Pending/Confirmed/Rejected/Cancelled) is separate from service status (Received → In Service → Ready → Delivered, in order). Delivered marks the booking Paid and counts as revenue.

## API (base `/api`) – full Postman collection: `docs/GarageGo.postman_collection.json`
| Method | Route | Role | Description |
|---|---|---|---|
| POST | /auth/register, /auth/login | public | Returns access + refresh tokens |
| POST | /auth/refresh, /auth/logout | public | Rotate / revoke refresh token |
| GET | /auth/me | any | Current user |
| PUT | /users/me | any | Update profile |
| GET | /garages, /garages/:id/slots?date= | public | Garages with services; slot availability |
| GET/POST/DELETE | /vehicles | owner | Vehicle CRUD |
| GET/PUT | /garage/mine | manager | Garage profile |
| GET/POST/PUT/DELETE | /services/mine, /services, /services/:id | manager | Service catalogue |
| POST/GET | /bookings | owner / any | Create; role-based list |
| PATCH | /bookings/:id/status | owner, manager | Accept, reject, cancel |
| PATCH | /bookings/:id/service-status | manager | Next service stage + notification |
| PUT | /bookings/:id/jobcard | manager | Job card notes/estimate |
| GET/PATCH | /notifications, /notifications/read-all | any | Notifications |
| GET | /reports/revenue | manager | Aggregation report |
| GET/PATCH | /admin/users, /admin/garages, /admin/stats | admin | Platform management |

## Postman
Import `docs/GarageGo.postman_collection.json`. Run a Login request first (it saves the tokens), set the `id` variable where a request uses `{{id}}`.

## Git
    git init
    git add .
    git commit -m "feat: backend foundation"
`.gitignore` already excludes `.env` and `node_modules`. Commit after each feature for the Git-usage marks.
