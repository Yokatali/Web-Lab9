# Reading List

A multi-user Reading List application. Users register and log in, the API recognises them through JSON Web Tokens, every user works only with their own books, and changing or deleting authors is reserved for administrators. The server is a REST API built with Node.js, Express 5 and Mongoose, with MongoDB running in Docker Compose. Passwords are hashed with `bcrypt` and tokens are signed with `jsonwebtoken`. The client is a React application built with Vite, React Router and a Context for the session.

This assignment continues in the same repository as Assignments 9 and 10. The last commit of Assignment 10 is tagged `assignment10-final`, and the commits for Assignment 11 are the ones after that tag:
https://github.com/Yokatali/Web-Lab9/compare/assignment10-final...main

## Requirements

- Node.js current LTS (tested with Node 26)
- npm
- Docker Desktop (for MongoDB)

I used `bcrypt` (version 6), not `bcryptjs`. It installed normally on my Mac because the package ships prebuilt binaries.

## Installation and Running

The database, the server and the client run as three separate parts. Run the commands from the repository root.

### 1. Database (MongoDB with Docker Compose)

```bash
docker compose up -d
```

- `compose.yaml` defines one service, `mongo`, published only on this computer at `127.0.0.1:27017`, with the named volume `mongo-data`.
- `docker compose down` stops the database and keeps the data, `docker compose down -v` also deletes it.
- To open a shell in the database: `docker compose exec mongo mongosh readinglist`.

**Note about the image version:** the image is `mongo:8.0.4` and not `mongo:8`. The newest MongoDB 8 builds stop right after starting on the Linux kernel that Docker Desktop uses (`MongoDB cannot start: Linux kernel versions 6.19.0 through 7.0.13 have a known incompatibility`, MongoDB issue SERVER-121912). `8.0.4` is still MongoDB 8 and starts normally. This was explained in Assignment 10 and has not changed.

### 2. Server

```bash
cd server
npm install
cp .env.example .env
```

Then edit `server/.env` and set a real `JWT_SECRET` and the passwords. A strong secret can be generated with Node's `crypto` module:

```bash
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(48).toString('hex'))"
```

```bash
npm run seed
npm run seed-admin
npm run dev
```

- `npm run dev` starts the server with `node --watch`, `npm start` with plain `node`. Every script loads the environment file with `--env-file=.env` (no `dotenv`).
- Before it connects to MongoDB, the server checks `JWT_SECRET`. If it is missing or shorter than 32 characters it prints `JWT_SECRET is missing or shorter than 32 characters. Set it in server/.env (see .env.example).` and exits with code `1`. The placeholder in `.env.example` is `change-me`, which is too short on purpose, so a copied example file can never start the server with a known secret.
- If MongoDB is not running, the server prints `Could not connect to MongoDB at ...` and exits with code `1`.
- The server listens on `http://localhost:3000` by default.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | Port the server listens on |
| `CLIENT_ORIGIN` | `http://localhost:5173` | The only origin allowed by CORS |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/readinglist` | MongoDB connection string |
| `JWT_SECRET` | none, required | Secret for signing and verifying tokens, at least 32 characters |
| `JWT_EXPIRES_IN` | `1h` | Lifetime of a token (any value `jsonwebtoken` accepts, for example `15m` or `1h`) |
| `SEED_PASSWORD` | none, required by `npm run seed` | Password of every seeded account |
| `ADMIN_EMAIL` | none, required by `npm run seed-admin` | Email of the administrator |
| `ADMIN_PASSWORD` | none, required by `npm run seed-admin` | Password of the administrator |

`server/.env.example` documents every variable with a placeholder. `.env` is listed in `.gitignore` and is never committed.

### Seeding and the administrator

- **`npm run seed`** empties the `books`, `authors` and `users` collections, rebuilds the indexes with `syncIndexes()` (this also drops the old `title_1_author_1` index from Assignment 10), and inserts 3 users, 7 authors and 9 books. The users are `alice@example.com` and `bob@example.com` (role `user`) and `admin@example.com` (role `admin`), all with the password from `SEED_PASSWORD`. Alice owns 5 books and Bob owns 4; both have *The Hobbit*, which shows that the same title and author are allowed for two different users. The books cover 4 genres, 6 are rated and 7 have tags. If `SEED_PASSWORD` is missing or not 8 to 72 bytes, the script exits before touching the database. It can be run again at any time and always disconnects at the end.
- **`npm run seed-admin`** creates the administrator from `ADMIN_EMAIL` and `ADMIN_PASSWORD`. If an account with that email already exists, it is replaced: it gets the new password hash and the role `admin`. If either variable is missing, or the password is not 8 to 72 bytes, it prints a clear message (for example `ADMIN_PASSWORD is missing. Set it in server/.env.`) and exits with code `1`. Administrator accounts are created only by these two scripts, never through the API.

Both scripts hash passwords with `bcrypt` (cost 12), exactly like registration.

### 3. Client

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

- The client runs on `http://localhost:5173`. Open it, log in (for example `alice@example.com` with the `SEED_PASSWORD`) or create an account.

| Variable | Example | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:3000` | Base URL of the API |

## File Organization

```
assignment9/                        (same repository as Assignments 9 and 10)
├─ compose.yaml                     MongoDB service with a named volume
├─ server/
│   ├─ models/
│   │   ├─ Author.js                Author schema (unchanged)
│   │   ├─ Book.js                  Book schema with the required owner and the per-owner unique index
│   │   ├─ User.js                  email (lower case, unique), passwordHash (select: false), role
│   │   └─ shared.js                toJSON transform (also removes passwordHash) and year check
│   ├─ middleware/
│   │   ├─ auth.js                  requireAuth and requireRole
│   │   ├─ logger.js                requestLogger
│   │   └─ validateId.js            validateId
│   ├─ password.js                  Password rules (8 characters, 72 bytes) and bcrypt hashing
│   ├─ token.js                     signToken and verifyToken (HS256, pinned algorithm)
│   ├─ server.js                    Express app: secret check, middleware, routes, 404, error handler
│   ├─ seed.js                      Users, authors and books
│   ├─ seed-admin.js                Creates or replaces the administrator
│   ├─ .env.example
│   ├─ package.json
│   └─ package-lock.json
├─ client/
│   ├─ src/
│   │   ├─ api/
│   │   │   ├─ request.js           Shared helper: Bearer header, unauthorized handler, ApiError
│   │   │   ├─ auth.js              login, register and getMe (GET /api/me)
│   │   │   ├─ books.js             Book and statistics calls
│   │   │   └─ authors.js           Author calls, including updateAuthor
│   │   ├─ components/
│   │   │   ├─ Header.jsx           Navigation, signed-in email and role, log out
│   │   │   ├─ AuthorPanel.jsx      Add authors; edit and delete only for admins
│   │   │   └─ ...                  Book form, list, filters, pagination, statistics, errors
│   │   ├─ pages/
│   │   │   ├─ LoginPage.jsx        Log in and register with a mode toggle
│   │   │   ├─ BooksPage.jsx        Statistics, book form, filters and the book list
│   │   │   └─ AuthorsPage.jsx      Author list
│   │   ├─ AuthContext.jsx          AuthProvider: session in localStorage, login, register, logout
│   │   ├─ useAuth.js               The context object and the useAuth hook
│   │   ├─ ProtectedRoute.jsx       Redirects to /login and remembers the requested page
│   │   ├─ App.jsx                  Routes
│   │   └─ main.jsx                 BrowserRouter and AuthProvider
│   ├─ .env.example
│   ├─ index.html
│   └─ package.json
├─ .gitignore
└─ README.md
```

`useAuth` is in its own file because the React Fast Refresh lint rule does not allow a `.jsx` file to export both a component and a hook.

## Middleware Order

The order in `server.js`, from top to bottom:

| # | Middleware | Why it is here |
| --- | --- | --- |
| 1 | `requestLogger` | First, so it measures every request, including preflights, malformed JSON and `401` answers. It logs on `finish`, when the status code is known. |
| 2 | `cors(...)` | Before anything that can answer, so the browser's `OPTIONS` preflight is answered without a token and every response, including errors, has `Access-Control-Allow-Origin`. |
| 3 | `express.json()` | The routes need `req.body`; a malformed body becomes a `400` through the error handler. |
| 4 | `POST /api/auth/register`, `POST /api/auth/login` | Public routes, registered before the authentication line. |
| 5 | `app.use(["/api/me", "/api/books", "/api/stats", "/api/authors"], requireAuth)` | Path prefixes, so every route under them (also one added later) needs a token. Routes are registered after this line. |
| 6 | `requireRole("admin")` on `PATCH` and `DELETE /api/authors/:id` | After `requireAuth` because it reads `req.user.role`, and before `validateId`, so a normal user always gets `403` and learns nothing about ids. |
| 7 | `validateId` on every route with `:id` | Answers `400` for a malformed id before the database is used. On book routes it runs after `requireAuth`, so a request without a token gets `401`, not `400`. |
| 8 | `404` fallback for `/api` | After all routes; unknown paths answer `{ "error": "Not found" }`. It is not behind `requireAuth`, so `/api/nothing` is `404` even without a token. |
| 9 | Error handler (four parameters) | Last. Malformed JSON becomes `400`, everything else `500` with a generic message. |

The logger prints one line per request, for example `POST /api/auth/login 401 199.6 ms`. It never prints a body or the `Authorization` header, so passwords and tokens never reach the log.

## API

Every error response is JSON: `{ "error": "message" }`, and a validation failure also has `"details"`. A `401` always has the header `WWW-Authenticate: Bearer` and a generic message.

### Authentication

| Method and path | Access | Success | Errors |
| --- | --- | --- | --- |
| `POST /api/auth/register` | Public | `201` with the user (no hash) | `400`, `409` |
| `POST /api/auth/login` | Public | `200` with `{ "token", "user" }` | `400`, `401` |
| `GET /api/me` | Authenticated | `200` with the user | `401` |

- `email` and `password` must be strings. The password must be at least 8 characters and at most 72 bytes. The email is trimmed, stored in lower case and must look like an email.
- `role` and any other extra field in the body are ignored; registration always creates a `user`.
- A duplicate email is a `409` that comes from the unique index (error code `11000`), not from a search before the insert.
- An unknown email and a wrong password give exactly the same `401` (`Invalid email or password`).
- The token is signed with HS256. Its payload is only `sub` (the user id) and `role`, plus the standard `iat` and `exp` that `jsonwebtoken` adds. It expires after `JWT_EXPIRES_IN`.

### Books and statistics

All routes need a token, and every query includes `owner: req.user._id`.

| Method and path | Success | Errors |
| --- | --- | --- |
| `GET /api/books` | `200`, only the caller's books, total in `X-Total-Count` | `400`, `401` |
| `GET /api/books/:id` | `200` | `400`, `401`, `404` |
| `POST /api/books` | `201`, the owner is the caller | `400`, `401`, `409` |
| `PUT /api/books/:id` | `200` | `400`, `401`, `404`, `409` |
| `PATCH /api/books/:id` | `200` | `400`, `401`, `404`, `409` |
| `DELETE /api/books/:id` | `204` | `400`, `401`, `404` |
| `GET /api/stats` | `200`, computed only from the caller's books | `401` |

- A book of another user answers the same `404` as a book that does not exist.
- An `owner` in the body is removed before the book is created or changed, and the server always sets it from the token's user, so it cannot be changed with `PUT` or `PATCH`.
- The unique index is `{ owner: 1, title: 1, author: 1 }` with a case-insensitive collation, so two users may have the same book, but one user cannot have it twice.
- The query options of `GET /api/books` (`genre`, `read`, `author`, `tag`, `q`, `sort`, `order`, `limit`, `page`) are unchanged from Assignment 10.

### Authors

| Method and path | Access | Success | Errors |
| --- | --- | --- | --- |
| `GET /api/authors` | Authenticated | `200` | `401` |
| `GET /api/authors/:id` | Authenticated | `200` | `400`, `401`, `404` |
| `POST /api/authors` | Authenticated | `201` | `400`, `401`, `409` |
| `PATCH /api/authors/:id` | Admin only | `200` | `400`, `401`, `403`, `404`, `409` |
| `DELETE /api/authors/:id` | Admin only | `204` | `400`, `401`, `403`, `404`, `409` when the author still has books of any user |

## Client

- **Session:** `AuthContext.jsx` keeps `{ token, user }` in `localStorage` under one key, and nothing else. The session is read when the module is loaded and the token is given to the request helper right away, so it is available before the first request of a reloaded page (the effects of the pages run before the effects of the provider, so a `useEffect` would be too late).
- **Request helper:** `src/api/request.js` adds `Authorization: Bearer <token>` when there is a token. When the API answers `401` for a request that carried a token, it calls the registered unauthorized handler. The handler clears the session and sets `sessionExpired`; `ProtectedRoute` then sends the user to `/login`, which shows "Your session has expired. Please log in again." A `401` from the login form itself sends no token, so it only shows the server's message.
- **Routing:** `/login` is public, `/` (books) and `/authors` are wrapped in `ProtectedRoute`. A visitor without a session is redirected to `/login` with the requested location in the router state, and after a successful login the page sends them back there.
- **Login page:** one form with a mode toggle for log in and register. It shows the server's error messages and disables the submit button while the request is running. The form uses `noValidate`, so the server's messages are shown instead of the browser's.
- **Roles:** the header shows the email and the role. Only an administrator sees the Edit and Delete buttons of authors. This only mirrors the server's rule; if a normal user sent the request anyway, the server's `403` message would be shown by the same error component.
- The screen changes only after the server confirms a change, and user text is always rendered as text by React, never as HTML.

## Testing Evidence

The output below was collected with `curl --include` against a second server started on port `3001` (`PORT=3001 node --env-file=.env server.js`) right after `npm run seed`, so my development server on port `3000` could keep running. Long tokens in the commands are replaced by variable names; the responses are copied as they were printed.

### 1. `201` for a registration, with no hash in the response

The body has `email`, `role`, the timestamps and `id`. There is no `passwordHash` and no `password`.

```
$ curl --include -X POST http://localhost:3001/api/auth/register -H "Content-Type: application/json" -d '{"email":"carol@example.com","password":"carol-secret-1"}'
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Location: /api/me
Content-Type: application/json; charset=utf-8
Content-Length: 153
ETag: W/"99-jPCYzPFGUj30QQnBsWlTtT5TsR8"
Date: Mon, 07 Dec 2026 15:33:10 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"carol@example.com","role":"user","createdAt":"2026-12-07T15:33:10.488Z","updatedAt":"2026-12-07T15:33:10.488Z","id":"6b16d1b67157b275f74ad48f"}
```

### 2. `201` for a registration with `"role": "admin"`, which still creates a normal user

The extra `role` field is ignored: the response says `"role":"user"`.

```
$ curl --include -X POST http://localhost:3001/api/auth/register -H "Content-Type: application/json" -d '{"email":"dave@example.com","password":"dave-secret-1","role":"admin"}'
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Location: /api/me
Content-Type: application/json; charset=utf-8
Content-Length: 152
ETag: W/"98-NbZoWwdYwziBiVf5etE147yykmg"
Date: Mon, 07 Dec 2026 15:33:10 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"dave@example.com","role":"user","createdAt":"2026-12-07T15:33:10.700Z","updatedAt":"2026-12-07T15:33:10.700Z","id":"6b16d1b67157b275f74ad490"}
```

### 3. `409` for a duplicate email

`Carol@Example.com` is stored as `carol@example.com`, so it hits the unique index on `email` (error code `11000`).

```
$ curl --include -X POST http://localhost:3001/api/auth/register -H "Content-Type: application/json" -d '{"email":"Carol@Example.com","password":"another-pass-1"}'
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 53
ETag: W/"35-NOQPYJ3cv7c3StACFp1g1xDrMhw"
Date: Mon, 07 Dec 2026 15:33:10 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"An account with this email already exists"}
```

### 4. `400` for an invalid email

```
$ curl --include -X POST http://localhost:3001/api/auth/register -H "Content-Type: application/json" -d '{"email":"not-an-email","password":"carol-secret-1"}'
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 79
ETag: W/"4f-eZqF39T4o8KHu4Lh3r8Zw1nvHKw"
Date: Mon, 07 Dec 2026 15:33:11 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Validation failed","details":["email must be a valid email address"]}
```

### 5. `400` for a too-short password

```
$ curl --include -X POST http://localhost:3001/api/auth/register -H "Content-Type: application/json" -d '{"email":"erin@example.com","password":"short"}'
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 50
ETag: W/"32-y9k1mIJNpTXmeqLFYmQC47P58VE"
Date: Mon, 07 Dec 2026 15:33:11 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"password must be at least 8 characters"}
```

### 6. `200` for a login

In the commands below, `$ALICE`, `$BOB` and `$ADMIN` are the tokens returned by this route for the three seeded users. The token header and payload, decoded from base64url:

```
{"alg":"HS256","typ":"JWT"}
{"sub":"6b16d1b32a258dfa164d716f","role":"user","iat":1796657591,"exp":1796661191}
```

The payload has only `sub`, `role` and the standard `iat` and `exp` (one hour later). There is no email and no hash.

```
$ curl --include -X POST http://localhost:3001/api/auth/login -H "Content-Type: application/json" -d '{"email":"alice@example.com","password":"ReadingList2026"}'
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 364
ETag: W/"16c-HH/ufIOIMqKNy+Sjq7XJgqGbc6s"
Date: Mon, 07 Dec 2026 15:33:11 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"token":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI2YjE2ZDFiMzJhMjU4ZGZhMTY0ZDcxNmYiLCJyb2xlIjoidXNlciIsImlhdCI6MTc5NjY1NzU5MSwiZXhwIjoxNzk2NjYxMTkxfQ.WTQBi7-1YnMbPQo4GvLlsvKCEkqqY_mo5ABLVZ4_wvk","user":{"email":"alice@example.com","role":"user","createdAt":"2026-12-07T15:33:07.220Z","updatedAt":"2026-12-07T15:33:07.220Z","id":"6b16d1b32a258dfa164d716f"}}
```

### 7. `401` for a wrong password and for an unknown email

The two responses are identical: same status, same `WWW-Authenticate: Bearer` header, same body. Section "Login messages" below also compares their timing.

```
$ curl --include -X POST http://localhost:3001/api/auth/login -H "Content-Type: application/json" -d '{"email":"alice@example.com","password":"wrong-password"}'
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 37
ETag: W/"25-3YG4LRpklFolV4uVOnUIRm2hZA0"
Date: Mon, 07 Dec 2026 15:33:11 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid email or password"}
```

```
$ curl --include -X POST http://localhost:3001/api/auth/login -H "Content-Type: application/json" -d '{"email":"nobody@example.com","password":"wrong-password"}'
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 37
ETag: W/"25-3YG4LRpklFolV4uVOnUIRm2hZA0"
Date: Mon, 07 Dec 2026 15:33:11 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid email or password"}
```

### 8. `200` for `GET /api/me`

```
$ curl --include http://localhost:3001/api/me -H "Authorization: Bearer $ALICE"
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 153
ETag: W/"99-A4jPc5ZL/bmzzF4Wx80ohh9/uS4"
Date: Mon, 07 Dec 2026 15:33:12 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"alice@example.com","role":"user","createdAt":"2026-12-07T15:33:07.220Z","updatedAt":"2026-12-07T15:33:07.220Z","id":"6b16d1b32a258dfa164d716f"}
```

### 9. `401` for `GET /api/me` without a token

```
$ curl --include http://localhost:3001/api/me
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 15:33:12 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

### 10. `401` for a tampered token

**How I produced it:** I took Alice's token, decoded the middle part (the payload) from base64url, changed `"role":"user"` to `"role":"admin"`, encoded it again and put it back between the unchanged header and the unchanged signature. The tampered payload was:

```
{"sub":"6b16d1b32a258dfa164d716f","role":"admin","iat":1796657591,"exp":1796661191}
```

The signature was made for the original payload, so `jwt.verify` throws `JsonWebTokenError: invalid signature` and the API answers `401`.

```
$ curl --include http://localhost:3001/api/me -H "Authorization: Bearer $TAMPERED"
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 15:33:12 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

### 11. `401` for an expired token

**How I produced it:** I called the server's own `signToken` function from `token.js` with `JWT_EXPIRES_IN=1s` for Alice's id, waited two seconds and sent the token. Its payload was `{"sub":"6b16d1b32a258dfa164d716f","role":"user","iat":1796657592,"exp":1796657593}` (`exp` is one second after `iat`), so `jwt.verify` throws `TokenExpiredError` and the API answers `401`.

```
$ curl --include http://localhost:3001/api/me -H "Authorization: Bearer $EXPIRED"
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 15:33:15 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

### 12. `404` for a book owned by another user

*Sapiens* belongs to Bob. Alice gets `404` with the same message as for an id that does not exist; Bob gets `200` for the same id, so the book really exists.

```
$ curl --include http://localhost:3001/api/books/6b16d1b32a258dfa164d717e -H "Authorization: Bearer $ALICE"
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 59
ETag: W/"3b-8Gbng6PbaBQ3ASBEuguy4i9Tch4"
Date: Mon, 07 Dec 2026 15:33:15 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book with id 6b16d1b32a258dfa164d717e not found"}
```

```
$ curl --include http://localhost:3001/api/books/6b16d1b32a258dfa164d717e -H "Authorization: Bearer $BOB"
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 297
ETag: W/"129-jiviN2fP1NjPJi4U3qrU2TwlNSk"
Date: Mon, 07 Dec 2026 15:33:15 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"owner":"6b16d1b32a258dfa164d7170","title":"Sapiens","author":{"name":"Yuval Noah Harari","id":"6b16d1b32a258dfa164d7175"},"year":2011,"genre":"history","read":true,"rating":4,"tags":[],"createdAt":"2026-12-07T15:33:07.227Z","updatedAt":"2026-12-07T15:33:07.227Z","id":"6b16d1b32a258dfa164d717e"}
```

### 13. A book created with an `owner` in the body

The body sends Bob's id as `owner`, but the response shows Alice's id (`6b16d1b32a258dfa164d716f`), because the server removes `owner` from the body and always sets it from the authenticated user.

```
$ curl --include -X POST http://localhost:3001/api/books -H "Authorization: Bearer $ALICE" -H "Content-Type: application/json" -d '{"title":"The Silmarillion","author":"6b16d1b32a258dfa164d7172","year":1977,"genre":"fantasy","owner":"6b16d1b32a258dfa164d7170"}'
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Location: /api/books/6b16d1bb7157b275f74ad493
Content-Type: application/json; charset=utf-8
Content-Length: 307
ETag: W/"133-KdurxOyzbehVSU5qdlaYn5FlzRk"
Date: Mon, 07 Dec 2026 15:33:15 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"owner":"6b16d1b32a258dfa164d716f","title":"The Silmarillion","author":{"name":"J.R.R. Tolkien","id":"6b16d1b32a258dfa164d7172"},"year":1977,"genre":"fantasy","read":false,"rating":null,"tags":[],"createdAt":"2026-12-07T15:33:15.281Z","updatedAt":"2026-12-07T15:33:15.281Z","id":"6b16d1bb7157b275f74ad493"}
```

### 14. `403` for a normal user deleting an author

Patrick Rothfuss has no books, but Alice is a `user`, so `requireRole("admin")` answers `403`.

```
$ curl --include -X DELETE http://localhost:3001/api/authors/6b16d1b32a258dfa164d7178 -H "Authorization: Bearer $ALICE"
HTTP/1.1 403 Forbidden
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 49
ETag: W/"31-tOIbbMEhPTFcjU/BM6gto+l5irk"
Date: Mon, 07 Dec 2026 15:33:15 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"You do not have permission to do this"}
```

### 15. The administrator deletes authors: `204` and `409`

The administrator can delete Patrick Rothfuss (`204`). Deleting J.R.R. Tolkien is a `409`, because he still has books. The administrator owns no books; the books belong to Alice and Bob, and the check counts books of any user.

```
$ curl --include -X DELETE http://localhost:3001/api/authors/6b16d1b32a258dfa164d7178 -H "Authorization: Bearer $ADMIN"
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Date: Mon, 07 Dec 2026 15:33:15 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

```
$ curl --include -X DELETE http://localhost:3001/api/authors/6b16d1b32a258dfa164d7172 -H "Authorization: Bearer $ADMIN"
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 61
ETag: W/"3d-rZQ+fb3PQfUYqBuRY6B3xhCwdq0"
Date: Mon, 07 Dec 2026 15:33:15 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"This author still has books and cannot be deleted"}
```

### 16. `GET /api/stats` for two different users

Alice has 6 books here (the 5 seeded ones and *The Silmarillion* from evidence 13), Bob has 4. Every number is computed only from the caller's own books.

```
$ curl --include http://localhost:3001/api/stats -H "Authorization: Bearer $ALICE"
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 87
ETag: W/"57-+Fcsdg83E/x20D+oaaC/Nb/Ce3k"
Date: Mon, 07 Dec 2026 15:33:15 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":6,"read":4,"unread":2,"averageRating":4.8,"byGenre":{"fantasy":3,"fiction":3}}
```

```
$ curl --include http://localhost:3001/api/stats -H "Authorization: Bearer $BOB"
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 97
ETag: W/"61-pvy7wWnSCxHYYI+TKRGVTnfcwE8"
Date: Mon, 07 Dec 2026 15:33:15 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":4,"read":2,"unread":2,"averageRating":4,"byGenre":{"fantasy":1,"history":1,"science":2}}
```

### 17. `500` when the database fails during authentication

I stopped MongoDB with `docker compose stop mongo` and sent a valid token. `requireAuth` could not load the user, and it passed the error on with `next(err)`, so the error handler answered `500`, not `401`. The server log shows `MongoServerSelectionError` and `GET /api/me 500 5008.5 ms`. After the test I started MongoDB again with `docker compose start mongo`.

```
$ curl --include -m 40 http://localhost:3001/api/me -H "Authorization: Bearer $ALICE"
HTTP/1.1 500 Internal Server Error
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 32
ETag: W/"20-cI8B1wZuBEyTE5ClDvphKZx7wd0"
Date: Mon, 07 Dec 2026 15:33:29 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Something went wrong"}
```

### Server log for these requests

The logger prints one line per request when the response finishes. There is no body and no `Authorization` header in it, so the passwords and tokens from the requests above do not appear:

```
POST /api/auth/register 201 221.7 ms
POST /api/auth/register 201 201.7 ms
POST /api/auth/register 409 196.4 ms
POST /api/auth/register 400 193.4 ms
POST /api/auth/register 400 0.3 ms
POST /api/auth/login 200 198.9 ms
POST /api/auth/login 401 199.6 ms
POST /api/auth/login 401 203.2 ms
POST /api/auth/login 200 207.4 ms
POST /api/auth/login 200 202.5 ms
POST /api/auth/login 200 201.0 ms
GET /api/me 200 4.4 ms
GET /api/me 401 0.5 ms
GET /api/me 401 0.5 ms
...
```

## mongosh Evidence

Run inside the container with `docker compose exec mongo mongosh readinglist`.

### `db.users.findOne({ email: "alice@example.com" })`

```
{
  _id: ObjectId('6b16d1b32a258dfa164d716f'),
  email: 'alice@example.com',
  passwordHash: '$2b$12$sRj3E/xstzPaYG.1i7QvduzljPcCy6moAAUvyu518Ki1DWe/JGSc.',
  role: 'user',
  __v: 0,
  createdAt: ISODate('2026-12-07T15:33:07.220Z'),
  updatedAt: ISODate('2026-12-07T15:33:07.220Z')
}
```

The user stores the email in lower case, the `passwordHash` and the `role`. The hash starts with `$2b$12$`: `2b` is the bcrypt version, `12` is the cost factor and the next 22 characters are the random salt, so the salt is kept inside the hash and does not need its own field. There is **no** `password` field and the plain password is not stored anywhere. `passwordHash` is still in the database, but the API never returns it: it has `select: false` in the schema, only the login route asks for it with `.select("+passwordHash")`, and the shared `toJSON` transform deletes it as a second protection.

### `db.books.findOne({ title: "1984" })`

```
{
  _id: ObjectId('6b16d1b32a258dfa164d717b'),
  owner: ObjectId('6b16d1b32a258dfa164d716f'),
  title: '1984',
  author: ObjectId('6b16d1b32a258dfa164d7173'),
  year: 1949,
  genre: 'fiction',
  read: true,
  rating: 5,
  tags: [ 'classic', 'dystopia' ],
  __v: 0,
  createdAt: ISODate('2026-12-07T15:33:07.227Z'),
  updatedAt: ISODate('2026-12-07T15:33:07.227Z')
}
```

Both `owner` and `author` are stored as `ObjectId` references, not as embedded documents and not as names. `owner` is the `_id` of Alice in the `users` collection (the same id as in the user above), and `author` is the `_id` of George Orwell in the `authors` collection. The API fills in the author's name with `populate("author", "name")`; the owner is returned only as an id.

The indexes of `books` after the seed (`db.books.getIndexes()`):

```
[
  {
    name: '_id_',
    unique: false
  },
  {
    name: 'owner_1_title_1_author_1',
    unique: true
  }
]
```

The old `title_1_author_1` index from Assignment 10 is gone and the unique index now starts with `owner`.

## Preflight Evidence

When the client calls the API from `http://localhost:5173` with an `Authorization` header (for example `POST /api/books` with JSON), the call is cross-origin and has a header that is not "simple", so the browser first sends an `OPTIONS` preflight. In the Network tab of the browser's developer tools the `OPTIONS` request to `/api/books` appears right before the `POST`. It has no `Authorization` header and no body, only `Origin: http://localhost:5173`, `Access-Control-Request-Method: POST` and `Access-Control-Request-Headers: authorization,content-type`. The response is `204 No Content` with the headers that allow the real request. The same preflight with `curl`:

```
$ curl --include -X OPTIONS http://localhost:3001/api/books -H "Origin: http://localhost:5173" -H "Access-Control-Request-Method: POST" -H "Access-Control-Request-Headers: authorization,content-type"
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin, Access-Control-Request-Headers
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: authorization,content-type
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Length: 0
Date: Mon, 07 Dec 2026 15:33:15 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

- `Access-Control-Allow-Origin: http://localhost:5173`: the client's origin is allowed (`CLIENT_ORIGIN`).
- `Access-Control-Allow-Methods`: `POST` is in the list.
- `Access-Control-Allow-Headers: authorization,content-type`: the `cors` package repeats the requested headers, so `Authorization` is allowed.

The preflight succeeds without a token because `cors` is registered before `requireAuth`. The server log shows it as `OPTIONS /api/books 204 0.1 ms`. Reasoning question 1 shows what happens with the opposite order.

## Reasoning Questions

### 1. Order

*Experiment:* I moved the `requireAuth` line above `cors` in `server.js`, so the order was logger, `requireAuth`, `cors`, and logged in as Alice in Safari with the console open. Logging in still worked, because `/api/auth/login` is not under a protected prefix, but the books page showed "Load failed" for the statistics, the authors and the books. For each call the console showed `Preflight response is not successful. Status code: 401`, then `Fetch API cannot load http://localhost:3000/api/stats due to access control checks.` and `Failed to load resource`. The first request that failed was the `OPTIONS` preflight: the browser sends it **without** the `Authorization` header, so `requireAuth` answered `401` before `cors` could add `Access-Control-Allow-Origin`, and the browser never sent the real `GET`. With curl the same preflight showed the problem clearly:

```
$ curl --include -X OPTIONS http://localhost:3002/api/books -H "Origin: http://localhost:5173" -H "Access-Control-Request-Method: GET" -H "Access-Control-Request-Headers: authorization"
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 15:33:24 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

Because the page only gets a network error (`TypeError: Load failed`) and never sees the `401`, my client did not even log the user out; it just could not load anything. After I put the lines back, the preflight answers `204` again (see Preflight Evidence).

### 2. Hashing

SHA-256 is made to be fast: a GPU can calculate billions of SHA-256 hashes per second, so after a database leak an attacker can try huge password lists very quickly, and without an extra salt the same password always gives the same hash. bcrypt is slow on purpose, adds a random salt to every hash (inside the hash string) and has a cost factor that can be raised when computers get faster. *Experiment:* I hashed the same password three times with each cost on my MacBook:

```
cost 10: 52 ms, 50 ms, 50 ms
cost 12: 198 ms, 199 ms, 211 ms
cost 14: 788 ms, 788 ms, 792 ms
```

Every +1 in the cost doubles the time, so cost 14 is about 16 times slower than cost 10. For an attacker that means 16 times fewer guesses per second for every stolen hash. For my login route it means every login and every failed attempt uses that much CPU time on the server: with 14 a login would take almost a second and a few parallel requests could keep the server busy, so I use 12 (about 200 ms).

### 3. Tampering

*Experiment:* I decoded the payload of Alice's token, changed `"role":"user"` to `"role":"admin"`, encoded it again and sent it with the original header and signature (Testing Evidence 10). The API answered `401`, because `jwt.verify` calculates the HMAC-SHA256 of `header.payload` with the secret again, and it no longer matches the signature, so it throws `JsonWebTokenError: invalid signature`. `jwt.decode` on the same token returned `{ sub: '...', role: 'admin', iat: ..., exp: ... }` without any error, because it only decodes the base64url text and never checks the signature or the expiry. Anyone can write such a token by hand, so a decision based on `jwt.decode` would let every user make themselves an admin. My code only uses `jwt.verify` with `algorithms: ["HS256"]`, and `requireRole` checks the role of the user loaded from the database.

### 4. Status codes

- **`401`**: `GET /api/me` without a token or with an expired token. The server does not know who is asking. `403` would mean "I know you, but you may not", which is not true here, and `404` would say that `/api/me` does not exist. `401` with `WWW-Authenticate: Bearer` tells the client to log in again, which is the only thing that helps.
- **`403`**: Alice (role `user`) sends `DELETE /api/authors/:id`. She is logged in, so `401` would be wrong and would even make my client log her out. `404` would also be wrong: authors are shared, she can see the same author with `GET`, and the author exists; the only problem is her role.
- **`404`**: Alice sends `GET /api/books/:id` with the id of Bob's *Sapiens*. `403` would tell her that a book with this id exists and belongs to somebody else, which leaks information about other users. `401` would be wrong because her token is valid. With `404` her request looks exactly like a request for an id that does not exist.

### 5. Login messages

*Experiment:* I sent a wrong password for `alice@example.com` and a login for `nobody@example.com` five times each and measured them with `curl -w "%{time_total}"`. The status (`401`), the `WWW-Authenticate: Bearer` header, the body (`{"error":"Invalid email or password"}`) and the `Content-Length` were identical. Before I added the dummy hash, the timing was very different:

```
wrong password: 401 0.233699s
unknown email:  401 0.004300s
wrong password: 401 0.199508s
unknown email:  401 0.002823s
wrong password: 401 0.196201s
unknown email:  401 0.003119s
wrong password: 401 0.197130s
unknown email:  401 0.003021s
wrong password: 401 0.195612s
unknown email:  401 0.004202s
```

An unknown email returned in about 3 ms because no bcrypt comparison ran, so the time alone showed which emails have an account. After the change (`bcrypt.compare` with a dummy hash when the email is unknown) both take about 200 ms:

```
wrong password: 401 0.206286s
unknown email:  401 0.203293s
wrong password: 401 0.203145s
unknown email:  401 0.200356s
wrong password: 401 0.203437s
unknown email:  401 0.208049s
wrong password: 401 0.201686s
unknown email:  401 0.198421s
wrong password: 401 0.202583s
unknown email:  401 0.200740s
```

What can still leak: the registration route answers `409 An account with this email already exists`, so anyone can test an email there. Small differences can also remain, for example from the database lookup, and there is no rate limit, so an attacker can try many emails or passwords.

### 6. Logout

My logout only removes the session from `localStorage` and sets the state to `null`; it does not send anything to the server. *Experiment:* logged in as Alice, I read the token in Safari's console with `JSON.parse(localStorage.readingListSession).token`, clicked **Log out**, and then sent the same token with curl:

```
$ curl --include http://localhost:3000/api/me -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI2YjE2ZDFiMzJhMjU4ZGZhMTY0ZDcxNmYiLCJyb2xlIjoidXNlciIsImlhdCI6MTc5NjY1ODIyOCwiZXhwIjoxNzk2NjYxODI4fQ.4VENjkQo8tzSjajSxHQzw29TUBjWJs7eXfXJNHtjacQ"
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 153
ETag: W/"99-A4jPc5ZL/bmzzF4Wx80ohh9/uS4"
Date: Mon, 07 Dec 2026 15:48:22 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"alice@example.com","role":"user","createdAt":"2026-12-07T15:33:07.220Z","updatedAt":"2026-12-07T15:33:07.220Z","id":"6b16d1b32a258dfa164d716f"}
```

The old token still works. The server is stateless: it accepts every token with a valid signature until its `exp`, and it does not know that the browser forgot it. Anyone who copied the token before the logout could keep using it for up to an hour. To really invalidate a token, the server would need to keep some state, for example a blacklist of token ids (`jti`) until they expire, or a `tokenVersion` on the user that is put in the token and increased on logout, or short access tokens together with a refresh token that the server can revoke.

### 7. Token storage

My client keeps `{ token, user }` in `localStorage`. The risk is **XSS** (cross-site scripting): any JavaScript that runs on the page, for example injected through user text that is inserted as HTML or from a compromised package, can read `localStorage` and send the token to an attacker, who can then use it until it expires. React escapes all text and I never insert user text as HTML, which lowers the risk but does not remove it. An `httpOnly` cookie cannot be read by JavaScript at all, so an XSS script could not steal it. The new problem is **CSRF** (cross-site request forgery): the browser adds the cookie automatically to every request to the API, also to requests that another website makes the browser send, so the server would need `SameSite` cookies or CSRF tokens. With a separate client origin it would also need `credentials: "include"` in `fetch` and `credentials: true` with an exact origin in `cors`.

## Self-Study Notes

- **Why bcrypt uses only 72 bytes.** bcrypt is built on the Blowfish key setup, which takes a key of at most 72 bytes, so everything after byte 72 is silently ignored: two long passwords with the same first 72 bytes would give the same hash. The limit is in **bytes**, not characters, and characters such as `ç` take 2 bytes in UTF-8. In `password.js` I check `Buffer.byteLength(password, "utf8") > 72` and answer `400 password must be at most 72 bytes`. I tested it with 37 `ç` characters (only 37 characters, but 74 bytes), which was rejected. The same check runs in `seed.js` and `seed-admin.js`.
- **Removing the timing difference with a dummy hash.** When the email is unknown there is no hash to compare, so the route returned in about 3 ms instead of 200 ms, and the time showed which emails exist. At start-up the server hashes a fixed text once (`DUMMY_HASH`), and the login route always runs `bcrypt.compare`, either with the user's hash or with the dummy hash. The measurements are in reasoning question 5.
- **A strong random secret with `crypto`.** `randomBytes(48)` from `node:crypto` returns 48 bytes from the operating system's secure random generator, and `.toString("hex")` turns them into 96 characters. The command is in the installation section. I did not write a secret by hand, because a human-made secret is much easier to guess. The server refuses to start with a secret shorter than 32 characters.
- **`jwt.verify` options and error classes.** I always pass `algorithms: ["HS256"]`. Without it, the library would trust the `alg` in the token's own header, which is the reason for the old "`alg: none`" and algorithm confusion attacks; I tested a token with `"alg":"none"` and no signature, and it was a `401`. `jwt.verify` throws `TokenExpiredError` when `exp` has passed (it has `expiredAt`), `NotBeforeError` for an `nbf` in the future, and `JsonWebTokenError` for a bad signature or a malformed token. The first two extend `JsonWebTokenError`, so in `requireAuth` one `instanceof jwt.JsonWebTokenError` check covers every token problem caused by the client, and anything else goes to `next(err)`.
- **The `WWW-Authenticate` header.** The HTTP standard (RFC 9110) says that a `401` response must include `WWW-Authenticate` with at least one challenge, which tells the client how to authenticate. `Bearer` (RFC 6750) means "send a token in the `Authorization: Bearer` header". Every `401` of my API has `WWW-Authenticate: Bearer`, also the login `401`. A `403` does not need it, because authenticating again would not change the answer.
- **Producing an expired token.** I call the server's own `signToken` with `JWT_EXPIRES_IN=1s` set on the command line. `--env-file` does not overwrite a variable that is already set, so the command line value wins over `.env`. After two seconds the token is expired (Testing Evidence 11). To test the client I started the server once with `JWT_EXPIRES_IN=1m` and logged in. After more than a minute the next request got `401`, and the client went to the login page by itself and showed "Your session has expired. Please log in again."
- **Refresh tokens (explained, not implemented).** The idea is to use two tokens. The access token, like mine, is short (for example 15 minutes) and is sent with every request. The refresh token lives longer (for example 7 days), is sent only to one route such as `POST /api/auth/refresh` and is stored on the server or kept in a revocation list, usually in an `httpOnly` cookie. When the access token expires, the client asks for a new one with the refresh token instead of asking for the password again. Logout deletes or revokes the refresh token, so a stolen access token is only useful for a few minutes, and the server can really end a session.

## Challenges

- **The old unique index in MongoDB.** Changing the index in the schema to `{ owner: 1, title: 1, author: 1 }` does not remove the old `title_1_author_1` index from Assignment 10, because Mongoose creates new indexes but never drops old ones by itself. With the old index still there, the same title and author could not be saved for a second user. The seed script calls `syncIndexes()`, which drops the indexes that are not in the schema any more; `db.books.getIndexes()` above shows that only the new one is left.
- **The token after a page reload.** The token had to reach the request helper before the first request of a reloaded page. Reading `localStorage` in a `useEffect` of the provider would be too late, because React runs the effects of child components before the effects of their parents, so the books page would send its first requests without a token. I read the session when `AuthContext.jsx` is loaded and call `setAuthToken` right away, before anything is rendered, and checked it by reloading the page while logged in.
- **A Fast Refresh lint error.** ESLint (`react-refresh/only-export-components`) does not allow a `.jsx` file to export both the `AuthProvider` component and the `useAuth` hook. I moved the context object and `useAuth` into `useAuth.js`.
- **The `npm` warning about bcrypt.** `npm install` warned that `bcrypt` has an install script that was not run. bcrypt 6 comes with prebuilt binaries for macOS and loads them when it is used, so the script is not needed; I checked it by hashing a test password, which worked.
- **MongoDB was not running.** After restarting the computer, `npm run seed` failed with `ECONNREFUSED 127.0.0.1:27017`, because Docker Desktop was closed. Opening Docker Desktop and running `docker compose up -d` fixed it, and the data was still there because of the named volume.
- **Finding the timing leak.** I noticed it in my own request logger: `POST /api/auth/login 401 197.5 ms` for a wrong password and `401 2.1 ms` for an unknown email. This is how I found out that the two answers looked the same but were not the same, and it led to the dummy hash.
