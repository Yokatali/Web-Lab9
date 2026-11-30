# Reading List

A full-stack Reading List application. The server is a REST API built with Node.js, Express 5 and Mongoose. The books and their authors are stored in MongoDB, which runs locally with Docker Compose, so the data survives a server restart. The client is a React application built with Vite that talks to the API through a dedicated fetch module.

## Requirements

- Node.js current LTS (tested with Node 26)
- npm
- Docker Desktop (for MongoDB)

## Installation and Running

The database, the server and the client run as three separate parts. Run the commands from the repository root.

### 1. Database (MongoDB with Docker Compose)

```bash
docker compose up -d
```

- `compose.yaml` defines one service, `mongo`, published only on this computer at `127.0.0.1:27017`.
- The data is stored in the named volume `mongo-data`, so it is kept when the container is stopped or recreated.
- `docker compose down` stops the database and keeps the data, `docker compose down -v` also deletes the volume and all data.
- To open a shell in the database: `docker compose exec mongo mongosh readinglist`.

**Note about the image version:** the assignment asks for `mongo:8`. With `mongo:8` the container stopped right after starting, and `docker compose logs` showed `MongoDB cannot start: Linux kernel versions 6.19.0 through 7.0.13 have a known incompatibility with this version of MongoDB` (MongoDB issue SERVER-121912). Docker Desktop runs containers on a Linux kernel in that range. I pinned the image to `mongo:8.0.4`, which is still MongoDB 8 but an earlier build without this check, and it starts normally.

### 2. Server

```bash
cd server
npm install
cp .env.example .env
npm run seed
npm run dev
```

- `npm run dev` starts the server with `node --watch`, `npm start` starts it with plain `node`. Both load `.env` with `--env-file=.env`.
- `npm run seed` empties both collections, inserts 7 authors and 8 books and disconnects. It can be run again at any time.
- The server connects to MongoDB **before** it starts listening. If the database is not running, it prints `Could not connect to MongoDB at ...` and exits with code `1` after 5 seconds (`serverSelectionTimeoutMS`).
- The server listens on `http://localhost:3000` by default.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | Port the server listens on |
| `CLIENT_ORIGIN` | `http://localhost:5173` | The only origin allowed by CORS |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/readinglist` | MongoDB connection string |

`server/.env.example` documents the three variables. `.env` is listed in `.gitignore` and is not committed.

### 3. Client

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

- The client runs on `http://localhost:5173`.
- `.env` is not committed. `.env.example` documents the variable:

| Variable | Example | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:3000` | Base URL of the API |

## File Organization

```
assignment9/                        (same repository as Assignment 9)
├─ compose.yaml                     MongoDB service with a named volume
├─ server/
│   ├─ models/
│   │   ├─ Author.js                Author schema: name (unique), born, timestamps
│   │   ├─ Book.js                  Book schema: validation, rating rule, tags, unique index
│   │   └─ shared.js                Shared toJSON transform and year check
│   ├─ server.js                    Express app: connection, routes, error helper, 404, error handler
│   ├─ seed.js                      Empties the collections and inserts authors and books
│   ├─ .env.example
│   ├─ package.json
│   └─ package-lock.json
├─ client/
│   ├─ src/
│   │   ├─ api/
│   │   │   ├─ request.js           Shared request helper and ApiError with details
│   │   │   ├─ books.js             Book and statistics calls, reads X-Total-Count
│   │   │   └─ authors.js           Author calls
│   │   ├─ components/
│   │   │   ├─ AuthorPanel.jsx      Add an author, list and delete authors
│   │   │   ├─ BookFilters.jsx      Search, genre, author, tag, read, sort and order controls
│   │   │   ├─ BookForm.jsx         Add (POST) and edit (PUT) form with author select and tags
│   │   │   ├─ BookItem.jsx         One book with tags, read toggle, rating, edit and delete
│   │   │   ├─ BookList.jsx         Loading, error and empty states and the list
│   │   │   ├─ ErrorMessage.jsx     Server message with the validation details
│   │   │   ├─ Pagination.jsx       Previous, next and current page
│   │   │   └─ StatsPanel.jsx       Statistics from GET /api/stats
│   │   ├─ genres.js
│   │   ├─ App.jsx                  State and the handlers that call the API modules
│   │   ├─ App.css
│   │   ├─ index.css
│   │   └─ main.jsx
│   ├─ .env.example
│   ├─ index.html
│   └─ package.json
├─ .gitignore
└─ README.md
```

`booksStore.js` and `validate.js` from Assignment 9 were removed in their own commit; the models and routes do their work now.

## API

### Authors

| Method and path | Success | Errors |
| --- | --- | --- |
| `GET /api/authors` | `200`, sorted by name | |
| `GET /api/authors/:id` | `200` | `400`, `404` |
| `POST /api/authors` | `201` with `Location` header | `400`, `409` |
| `PATCH /api/authors/:id` | `200` | `400`, `404`, `409` |
| `DELETE /api/authors/:id` | `204` | `400`, `404`, `409` when the author still has books |

### Books

| Method and path | Success | Errors |
| --- | --- | --- |
| `GET /api/books` | `200`, total in `X-Total-Count` | `400` |
| `GET /api/books/:id` | `200`, author populated | `400`, `404` |
| `POST /api/books` | `201` with `Location` header | `400`, `409` |
| `PUT /api/books/:id` | `200` | `400`, `404`, `409` |
| `PATCH /api/books/:id` | `200` | `400`, `404`, `409` |
| `DELETE /api/books/:id` | `204` with no body | `400`, `404` |
| `GET /api/stats` | `200` | |

Query options for `GET /api/books`: `genre`, `read` (`true` or `false`), `author` (an author id), `tag`, `q` (case-insensitive text in the title, escaped before it is used in a regular expression), `sort` (`title`, `year`, `rating` or `createdAt`, default `createdAt`), `order` (`asc` or `desc`), `limit` (1 to 50, default 10) and `page` (default 1). A repeated or invalid parameter is a `400`. The page and the count for the same filter run together with `Promise.all`, and the count is sent in the `X-Total-Count` header (it is also listed in `exposedHeaders` so the browser lets the client read it).

**Books without a rating when sorting by `rating`:** they appear **first** with `order=asc` and **last** with `order=desc`. MongoDB sorts values of different types in a fixed order, and `null` is smaller than any number. So in ascending order the books with `rating: null` come before the rated books, and the descending order simply reverses this. I kept MongoDB's behaviour instead of adding a special rule, and the evidence below shows both directions.

Every error response has the shape `{ "error": "message" }`. A validation failure also has `"details"` with one message per failing field. Any unknown path under `/api` answers `404` with `{ "error": "Not found" }`, and malformed JSON answers `400` with a JSON error.
