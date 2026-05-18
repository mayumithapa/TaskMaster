# TaskMaster — Collaborative Task Tracking API

TaskMaster is a backend system for a collaborative task tracking and management application.
Teams can create projects, assign work, leave comments, attach files, and (optionally) receive
real-time notifications. The API is built with **Node.js**, **Express**, **MongoDB (Mongoose)**,
and **Socket.io**, with optional **OpenAI** integration for AI-generated task descriptions and
summaries.

---

## Table of Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Authentication](#authentication)
- [API reference](#api-reference)
- [Real-time events](#real-time-events)
- [AI features](#ai-features-optional)
- [Error format](#error-format)
- [Notes & conventions](#notes--conventions)

---

## Features

- **Secure authentication** with bcrypt password hashing and JSON Web Tokens.
- **User profiles** with name, bio, avatar, and password change.
- **Tasks** with title, description, due date, priority, tags, status, and assignees.
- **Filtering, sorting, searching, and pagination** for tasks.
- **Teams / projects** with owner / admin / member roles and invite codes.
- **Comments** and **file attachments** on tasks.
- **Real-time notifications** over Socket.io (task assigned, updated, completed,
  commented, team events).
- **Optional AI extension**: generate task descriptions from a title, or summarize a
  task and its comment thread.
- Security middleware: Helmet, CORS, rate limiting, input sanitisation, HPP, validation.

---

## Tech stack

| Layer        | Choice                          |
| ------------ | ------------------------------- |
| Runtime      | Node.js 18+                     |
| Framework    | Express 4                       |
| Database     | MongoDB via Mongoose            |
| Auth         | JWT (`jsonwebtoken`) + bcryptjs |
| Realtime     | Socket.io                       |
| Validation   | express-validator               |
| File uploads | multer (local disk)             |
| Security     | helmet, cors, hpp, mongo-sanitize, express-rate-limit |
| AI (opt.)    | OpenAI Chat Completions         |

---

## Project structure

```
TaskMaster/
├── server.js                  # HTTP + Socket.io bootstrap
├── src/
│   ├── app.js                 # Express app & middleware
│   ├── config/                # Env config + DB connection
│   ├── controllers/           # Route handlers
│   ├── middleware/            # auth, upload, validation, error handler
│   ├── models/                # Mongoose schemas
│   ├── routes/                # Express routers
│   ├── services/              # notification & AI services
│   ├── utils/                 # ApiError, asyncHandler, socket
│   └── validators/            # express-validator chains
├── uploads/                   # Uploaded attachments (gitignored)
├── package.json
├── .env.example
└── README.md
```

---

## Getting started

### Prerequisites

- Node.js **18+**
- MongoDB (local or hosted, e.g. MongoDB Atlas)

### Install

```bash
git clone https://github.com/<your-username>/taskmaster.git
cd taskmaster
npm install
cp .env.example .env
# edit .env with your settings
```

### Run

```bash
# development with auto-reload
npm run dev

# production
npm start
```

The server starts on `http://localhost:5000` by default. Visit `/api/health` to verify
it is running.

---

## Environment variables

Copy `.env.example` to `.env` and adjust:

| Variable               | Description                                          | Default                              |
| ---------------------- | ---------------------------------------------------- | ------------------------------------ |
| `NODE_ENV`             | `development`, `production`, or `test`               | `development`                        |
| `PORT`                 | HTTP port                                            | `5000`                               |
| `MONGODB_URI`          | MongoDB connection string                            | `mongodb://localhost:27017/taskmaster` |
| `JWT_SECRET`           | Secret used to sign JWTs                             | _required_                           |
| `JWT_EXPIRES_IN`       | Token lifetime (e.g. `7d`, `12h`)                    | `7d`                                 |
| `MAX_FILE_SIZE_MB`     | Max attachment size                                  | `10`                                 |
| `UPLOAD_DIR`           | Local upload folder                                  | `uploads`                            |
| `CORS_ORIGIN`          | Allowed CORS origin                                  | `*`                                  |
| `RATE_LIMIT_WINDOW_MS` | Rate limit window                                    | `900000` (15 min)                    |
| `RATE_LIMIT_MAX`       | Max requests per window per IP for `/api`            | `300`                                |
| `OPENAI_API_KEY`       | Enables AI endpoints when set                        | _empty_                              |
| `OPENAI_MODEL`         | Chat model name                                      | `gpt-4o-mini`                        |

---

## Authentication

All protected endpoints expect:

```
Authorization: Bearer <jwt>
```

JWTs are returned by `POST /api/auth/register` and `POST /api/auth/login`. Logging out
(`POST /api/auth/logout`) increments the user's `tokenVersion` server-side, invalidating
all previously issued tokens.

---

## API reference

> All responses are wrapped as:
>
> ```json
> { "success": true, "data": { ... } }
> ```
>
> Errors use the format described in [Error format](#error-format).

### Health

| Method | Endpoint        | Description                  |
| ------ | --------------- | ---------------------------- |
| GET    | `/api/health`   | Service status & AI flag     |

### Auth

| Method | Endpoint              | Description                                |
| ------ | --------------------- | ------------------------------------------ |
| POST   | `/api/auth/register`  | Create an account. Body: `name, email, password` |
| POST   | `/api/auth/login`     | Authenticate. Body: `email, password`      |
| POST   | `/api/auth/logout`    | Revoke current token (requires auth)       |
| GET    | `/api/auth/me`        | Current authenticated user                 |

### Users

| Method | Endpoint                          | Description                          |
| ------ | --------------------------------- | ------------------------------------ |
| GET    | `/api/users/me`                   | My profile                           |
| PATCH  | `/api/users/me`                   | Update `name`, `bio`, `avatarUrl`    |
| POST   | `/api/users/me/change-password`   | Change password (revokes old tokens) |
| GET    | `/api/users/search?q=<query>`     | Search users by name or email        |
| GET    | `/api/users/:id`                  | Public profile by id                 |

### Teams / Projects

| Method | Endpoint                              | Description                                 |
| ------ | ------------------------------------- | ------------------------------------------- |
| POST   | `/api/teams`                          | Create a team. Body: `name, description?`   |
| GET    | `/api/teams`                          | List teams I belong to                      |
| GET    | `/api/teams/:id`                      | Team details (members must be inside)       |
| PATCH  | `/api/teams/:id`                      | Update name/description (owner/admin)       |
| DELETE | `/api/teams/:id`                      | Delete team (owner only)                    |
| POST   | `/api/teams/:id/invite`               | Invite by `email` or `userId` (owner/admin) |
| POST   | `/api/teams/:id/invite-code`          | Regenerate invite code                      |
| POST   | `/api/teams/join`                     | Join via `{ "inviteCode": "..." }`          |
| PATCH  | `/api/teams/:id/members/:userId`      | Change member role (owner only)             |
| DELETE | `/api/teams/:id/members/:userId`      | Remove a member or leave the team           |

### Tasks

#### List & search — `GET /api/tasks`

Query parameters:

| Param        | Description                                             |
| ------------ | ------------------------------------------------------- |
| `status`     | `open`, `in_progress`, `completed`, `archived`          |
| `priority`   | `low`, `medium`, `high`, `urgent`                       |
| `team`       | Filter by team id                                       |
| `assignee`   | User id or `"me"`                                       |
| `createdBy`  | User id or `"me"`                                       |
| `tag`        | Filter by a single tag                                  |
| `search`     | Case-insensitive match on title/description/tags        |
| `dueBefore`  | ISO date — tasks with `dueDate <= dueBefore`            |
| `dueAfter`   | ISO date — tasks with `dueDate >= dueAfter`             |
| `overdue`    | `true` — only tasks past their due date and not completed/archived |
| `sort`       | Comma-separated fields, prefix `-` for desc (e.g. `-dueDate,priority`) |
| `page`       | Defaults to `1`                                         |
| `limit`      | Defaults to `20`, max `100`                             |

The user only sees tasks they created, are assigned to, or belong to via a team.

#### Other task endpoints

| Method | Endpoint                                       | Description                                |
| ------ | ---------------------------------------------- | ------------------------------------------ |
| POST   | `/api/tasks`                                   | Create a task                              |
| GET    | `/api/tasks/stats`                             | Aggregate counts by status & priority, plus overdue and due-within-7-days (supports `?team=<id>`) |
| GET    | `/api/tasks/:id`                               | Get a task                                 |
| PATCH  | `/api/tasks/:id`                               | Update fields                              |
| DELETE | `/api/tasks/:id`                               | Delete (creator or team manager)           |
| POST   | `/api/tasks/:id/assign`                        | Replace `assignees` (`[userId, ...]`)      |
| POST   | `/api/tasks/:id/complete`                      | Mark task as completed                     |
| GET    | `/api/tasks/:id/comments`                      | List comments                              |
| POST   | `/api/tasks/:id/comments`                      | Add a comment (`{ content }`)              |
| DELETE | `/api/tasks/:id/comments/:commentId`           | Delete a comment (author or manager)       |
| POST   | `/api/tasks/:id/attachments`                   | Upload up to 5 files (multipart `files`)   |
| DELETE | `/api/tasks/:id/attachments/:attachmentId`     | Delete an attachment                       |

#### Example: create a task

```bash
curl -X POST http://localhost:5000/api/tasks \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Design the landing page",
    "description": "Hero, features, pricing, footer.",
    "priority": "high",
    "dueDate": "2026-06-01",
    "tags": ["design", "frontend"],
    "team": "65f0b8...",
    "assignees": ["65f0b9..."]
  }'
```

#### Example: upload attachments

```bash
curl -X POST http://localhost:5000/api/tasks/65f0c1.../attachments \
  -H "Authorization: Bearer $TOKEN" \
  -F "files=@spec.pdf" \
  -F "files=@mockup.png"
```

Attachments are served from `/uploads/<filename>`.

### Notifications

| Method | Endpoint                          | Description                            |
| ------ | --------------------------------- | -------------------------------------- |
| GET    | `/api/notifications`              | List notifications (supports `?unread=true`, pagination) |
| POST   | `/api/notifications/:id/read`     | Mark one as read                       |
| POST   | `/api/notifications/read-all`     | Mark all as read                       |
| DELETE | `/api/notifications/:id`          | Delete a notification                  |

### AI (optional)

Endpoints are enabled only when `OPENAI_API_KEY` is configured.

| Method | Endpoint                            | Description                              |
| ------ | ----------------------------------- | ---------------------------------------- |
| POST   | `/api/ai/tasks/description`         | Generate a description from a title      |
| POST   | `/api/ai/tasks/:id/summary`         | Summarize a task and its comment thread  |

---

## Real-time events

Connect via Socket.io with a JWT:

```js
import { io } from 'socket.io-client';

const socket = io('http://localhost:5000', {
  auth: { token: '<JWT>' },
});

socket.on('notification:new', (notification) => {
  console.log('New notification:', notification);
});

// Join a team room to receive team-scoped updates
socket.emit('team:join', '65f0b8...');
```

Events emitted by the server:

| Event                | Payload                | When                                  |
| -------------------- | ---------------------- | ------------------------------------- |
| `notification:new`   | `Notification`         | When a notification is created for you |

---

## AI features (optional)

Set `OPENAI_API_KEY` to enable:

- `POST /api/ai/tasks/description` — body: `{ "title": "...", "notes": "..." }`
- `POST /api/ai/tasks/:id/summary` — summarises the task description and last 50 comments

If the key is not configured, these endpoints return `400` with a clear message.

---

## Error format

```json
{
  "success": false,
  "error": {
    "message": "Validation failed",
    "details": [
      { "field": "email", "message": "Invalid email address" }
    ]
  }
}
```

Common status codes:

- `400` — validation / bad request
- `401` — missing / invalid token
- `403` — authenticated but forbidden
- `404` — resource not found
- `409` — conflict (e.g. duplicate email)
- `429` — rate limited
- `500` — unexpected server error

---

## Notes & conventions

- **Folder layout** follows a controller/service/route split for clarity and testability.
- **JWT invalidation** is done with a per-user `tokenVersion` counter. Logging out, changing
  password, or admin revocation all increment it, instantly invalidating older tokens.
- **Access control** for tasks is enforced in the controller: a user must be the creator,
  an assignee, or a member of the task's team.
- **File uploads** are stored on local disk under `uploads/`. In production you should
  swap this for object storage (S3, GCS, etc.) by replacing `src/middleware/upload.js`.
- **Pagination** is offset-based for simplicity. For very large datasets, switch to
  cursor pagination.
- **Validation** lives in `src/validators/` and is applied at the route level so handlers
  only deal with already-validated input.

---

## License

MIT
