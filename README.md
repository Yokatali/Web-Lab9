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

## Testing Evidence

The evidence was collected after `npm run seed`. For this run I started a second copy of the server with `PORT=3001`, so my development server on port 3000 could keep running. Items 1 and 13 (statistics before and after a change) come from a second run on the default port 3000, also right after `npm run seed`. The ids, dates and the `Location` value are the real ones from these runs.

### 1. `GET /api/stats` before a change

```
$ curl --include http://localhost:3000/api/stats

HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 111
ETag: W/"6f-o0BaPFFGzr831TMYft34xLN3mv0"
Date: Mon, 30 Nov 2026 19:20:13 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":8,"read":6,"unread":2,"averageRating":4.5,"byGenre":{"fantasy":2,"fiction":3,"history":1,"science":2}}
```

### 2. `200` list with four query parameters combined, with `X-Total-Count`

Fiction books that are read, newest first, two per page. `X-Total-Count: 3` is the number of matching books before paging, while the body has only two.

```
$ curl --include 'http://localhost:3001/api/books?genre=fiction&read=true&sort=year&order=desc&limit=2'

HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
X-Total-Count: 3
Content-Type: application/json; charset=utf-8
Content-Length: 556
ETag: W/"22c-i98xxvA31ZinJg8ZCrWWpcpQdOA"
Date: Mon, 30 Nov 2026 19:16:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"title":"To Kill a Mockingbird","author":{"name":"Harper Lee","id":"6b0dcba5c5d09d8b87363749"},"year":1960,"genre":"fiction","read":true,"rating":5,"tags":["classic"],"createdAt":"2026-11-30T19:16:53.348Z","updatedAt":"2026-11-30T19:16:53.348Z","id":"6b0dcba5c5d09d8b87363752"},{"title":"1984","author":{"name":"George Orwell","id":"6b0dcba5c5d09d8b87363745"},"year":1949,"genre":"fiction","read":true,"rating":5,"tags":["classic","dystopia"],"createdAt":"2026-11-30T19:16:53.348Z","updatedAt":"2026-11-30T19:16:53.348Z","id":"6b0dcba5c5d09d8b8736374d"}]
```

### 3. `200` for one book with the populated author

`author` is returned as `{ "name", "id" }` instead of the ObjectId that is stored in the database.

```
$ curl --include http://localhost:3001/api/books/6b0dcba5c5d09d8b8736374b

HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 283
ETag: W/"11b-R8ugvzgWRtBpqplImqShjtPTbRM"
Date: Mon, 30 Nov 2026 19:16:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"The Hobbit","author":{"name":"J.R.R. Tolkien","id":"6b0dcba5c5d09d8b87363744"},"year":1937,"genre":"fantasy","read":true,"rating":5,"tags":["classic","adventure"],"createdAt":"2026-11-30T19:16:53.348Z","updatedAt":"2026-11-30T19:16:53.348Z","id":"6b0dcba5c5d09d8b8736374b"}
```

### 4. `201` for a new book with the `Location` header

The tags `" Myth "` and `"CLASSIC"` were trimmed and lower-cased by the schema, and the omitted fields got their defaults.

```
$ curl --include -X POST http://localhost:3001/api/books -H 'Content-Type: application/json' -d '{"title":"The Silmarillion","author":"6b0dcba5c5d09d8b87363744","year":1977,"genre":"fantasy","tags":[" Myth ","CLASSIC"]}'

HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Location: /api/books/6b0dcba71b77a99ff75cb287
Content-Type: application/json; charset=utf-8
Content-Length: 288
ETag: W/"120-WHt2RQwZb1v7OGVf3syjdsjWLPc"
Date: Mon, 30 Nov 2026 19:16:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"The Silmarillion","author":{"name":"J.R.R. Tolkien","id":"6b0dcba5c5d09d8b87363744"},"year":1977,"genre":"fantasy","read":false,"rating":null,"tags":["myth","classic"],"createdAt":"2026-11-30T19:16:55.642Z","updatedAt":"2026-11-30T19:16:55.642Z","id":"6b0dcba71b77a99ff75cb287"}
```

### 5. `400` for an invalid body with `details`

One message per failing field.

```
$ curl --include -X POST http://localhost:3001/api/books -H 'Content-Type: application/json' -d '{"title":"","author":"6b0dcba5c5d09d8b87363744","year":3000,"genre":"poetry","tags":["a","b","c","d","e","f"]}'

HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 227
ETag: W/"e3-nNocpH0f82rd+1tEv6O+j/HOHEA"
Date: Mon, 30 Nov 2026 19:16:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Validation failed","details":["title is required","year must be a whole year that is not in the future","genre must be one of: fiction, non-fiction, science, history, fantasy, other","a book can have at most 5 tags"]}
```

### 6. `400` for a `rating` on a book that is not read

```
$ curl --include -X POST http://localhost:3001/api/books -H 'Content-Type: application/json' -d '{"title":"Burmese Days","author":"6b0dcba5c5d09d8b87363745","year":1934,"genre":"fiction","read":false,"rating":4}'

HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 84
ETag: W/"54-dmkuE/jrwkkwh58WNLgzObdOStE"
Date: Mon, 30 Nov 2026 19:16:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Validation failed","details":["rating is allowed only when read is true"]}
```

### 7. `400` for a malformed id and `404` for a well-formed id that does not exist

```
$ curl --include http://localhost:3001/api/books/12345

HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 39
ETag: W/"27-SHUYEHc5ce2PyPGerjZ9lFeqHN0"
Date: Mon, 30 Nov 2026 19:16:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"id must be a valid ObjectId"}

$ curl --include http://localhost:3001/api/books/64b7f0c2a1b2c3d4e5f60718

HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 59
ETag: W/"3b-dKUpbWlMVk+L26OhQAfzU/O5+Bs"
Date: Mon, 30 Nov 2026 19:16:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book with id 64b7f0c2a1b2c3d4e5f60718 not found"}
```

### 8. `400` for a book with an author id that does not exist

```
$ curl --include -X POST http://localhost:3001/api/books -H 'Content-Type: application/json' -d '{"title":"Ghost Book","author":"64b7f0c2a1b2c3d4e5f60718","year":2000}'

HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 55
ETag: W/"37-yWsbHReosiObF/5viKM7NA7QlCU"
Date: Mon, 30 Nov 2026 19:16:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"author must be the id of an existing author"}
```

### 9. `409` for a duplicate book

`the HOBBIT` by the same author is rejected by the unique index on `title` and `author`, because the index uses a case-insensitive collation.

```
$ curl --include -X POST http://localhost:3001/api/books -H 'Content-Type: application/json' -d '{"title":"the HOBBIT","author":"6b0dcba5c5d09d8b87363744","year":1937,"genre":"fantasy"}'

HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 60
ETag: W/"3c-YJy0XpDp5agPe/8cl8QkvyagI8A"
Date: Mon, 30 Nov 2026 19:16:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"A book with this title and author already exists"}
```

### 10. `409` for deleting an author who still has books

```
$ curl --include -X DELETE http://localhost:3001/api/authors/6b0dcba5c5d09d8b87363744

HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 61
ETag: W/"3d-rZQ+fb3PQfUYqBuRY6B3xhCwdq0"
Date: Mon, 30 Nov 2026 19:16:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"This author still has books and cannot be deleted"}
```

### 11. `PATCH` that changes `read` and `rating` together

```
$ curl --include -X PATCH http://localhost:3001/api/books/6b0dcba71b77a99ff75cb287 -H 'Content-Type: application/json' -d '{"read":true,"rating":4}'

HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 284
ETag: W/"11c-3Vwha8wOmYlQ432c4mZkodRdIoc"
Date: Mon, 30 Nov 2026 19:16:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"The Silmarillion","author":{"name":"J.R.R. Tolkien","id":"6b0dcba5c5d09d8b87363744"},"year":1977,"genre":"fantasy","read":true,"rating":4,"tags":["myth","classic"],"createdAt":"2026-11-30T19:16:55.642Z","updatedAt":"2026-11-30T19:16:55.758Z","id":"6b0dcba71b77a99ff75cb287"}
```

### 12. `204` for a delete, followed by `404` for the same delete repeated

```
$ curl --include -X DELETE http://localhost:3001/api/books/6b0dcba71b77a99ff75cb287

HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Date: Mon, 30 Nov 2026 19:16:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5

$ curl --include -X DELETE http://localhost:3001/api/books/6b0dcba71b77a99ff75cb287

HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 59
ETag: W/"3b-DpOUYN3WPjQe8Ea0bgEByXVFTmM"
Date: Mon, 30 Nov 2026 19:16:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book with id 6b0dcba71b77a99ff75cb287 not found"}
```

### 13. `GET /api/stats` after a change

After marking *Cosmos* as read with rating 3, `read` went from 6 to 7 and `averageRating` from 4.5 to 4.3, computed again from the database.

```
$ curl --include -X PATCH http://localhost:3000/api/books/6b0dcc6bd7c535c33f11bf8e -H 'Content-Type: application/json' -d '{"read":true,"rating":3}'

HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 271
ETag: W/"10f-L5tmlothxXEuv/zTc8msmYcfjaY"
Date: Mon, 30 Nov 2026 19:20:13 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"Cosmos","author":{"name":"Carl Sagan","id":"6b0dcc6bd7c535c33f11bf85"},"year":1980,"genre":"science","read":true,"rating":3,"tags":["space","physics"],"createdAt":"2026-11-30T19:20:11.635Z","updatedAt":"2026-11-30T19:20:13.762Z","id":"6b0dcc6bd7c535c33f11bf8e"}

$ curl --include http://localhost:3000/api/stats

HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 111
ETag: W/"6f-RbpBC5RW9S1fQp3WktbknUpwWMg"
Date: Mon, 30 Nov 2026 19:20:13 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":8,"read":7,"unread":1,"averageRating":4.3,"byGenre":{"fantasy":2,"fiction":3,"history":1,"science":2}}
```

### 14. `400` for a repeated query parameter

```
$ curl --include 'http://localhost:3001/api/books?genre=fiction&genre=history'

HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 41
ETag: W/"29-EAlKkb+2I0ji9RMfhNQfPK3kxHg"
Date: Mon, 30 Nov 2026 19:16:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"genre must be given only once"}
```

### 15. Sorting by `rating`: ascending and descending

With `order=asc` the two books with `rating: null` come first; with `order=desc` they come last.

```
$ curl --include 'http://localhost:3001/api/books?sort=rating&limit=3'

HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
X-Total-Count: 8
Content-Type: application/json; charset=utf-8
Content-Length: 841
ETag: W/"349-TYH+pvsXQMhw1rMtnOtYDSYt7SE"
Date: Mon, 30 Nov 2026 19:16:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"title":"The Fellowship of the Ring","author":{"name":"J.R.R. Tolkien","id":"6b0dcba5c5d09d8b87363744"},"year":1954,"genre":"fantasy","read":false,"rating":null,"tags":["epic","adventure"],"createdAt":"2026-11-30T19:16:53.348Z","updatedAt":"2026-11-30T19:16:53.348Z","id":"6b0dcba5c5d09d8b8736374c"},{"title":"Cosmos","author":{"name":"Carl Sagan","id":"6b0dcba5c5d09d8b87363748"},"year":1980,"genre":"science","read":false,"rating":null,"tags":["space","physics"],"createdAt":"2026-11-30T19:16:53.348Z","updatedAt":"2026-11-30T19:16:53.348Z","id":"6b0dcba5c5d09d8b87363751"},{"title":"Animal Farm","author":{"name":"George Orwell","id":"6b0dcba5c5d09d8b87363745"},"year":1945,"genre":"fiction","read":true,"rating":4,"tags":[],"createdAt":"2026-11-30T19:16:53.348Z","updatedAt":"2026-11-30T19:16:53.348Z","id":"6b0dcba5c5d09d8b8736374e"}]

$ curl --include 'http://localhost:3001/api/books?sort=rating&order=desc&limit=10'

HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
X-Total-Count: 8
Content-Type: application/json; charset=utf-8
Content-Length: 2229
ETag: W/"8b5-768W+gEDiVdJA4KSI929mo19yZE"
Date: Mon, 30 Nov 2026 19:16:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"title":"To Kill a Mockingbird","author":{"name":"Harper Lee","id":"6b0dcba5c5d09d8b87363749"},"year":1960,"genre":"fiction","read":true,"rating":5,"tags":["classic"],"createdAt":"2026-11-30T19:16:53.348Z","updatedAt":"2026-11-30T19:16:53.348Z","id":"6b0dcba5c5d09d8b87363752"},{"title":"1984","author":{"name":"George Orwell","id":"6b0dcba5c5d09d8b87363745"},"year":1949,"genre":"fiction","read":true,"rating":5,"tags":["classic","dystopia"],"createdAt":"2026-11-30T19:16:53.348Z","updatedAt":"2026-11-30T19:16:53.348Z","id":"6b0dcba5c5d09d8b8736374d"},{"title":"The Hobbit","author":{"name":"J.R.R. Tolkien","id":"6b0dcba5c5d09d8b87363744"},"year":1937,"genre":"fantasy","read":true,"rating":5,"tags":["classic","adventure"],"createdAt":"2026-11-30T19:16:53.348Z","updatedAt":"2026-11-30T19:16:53.348Z","id":"6b0dcba5c5d09d8b8736374b"},{"title":"Sapiens","author":{"name":"Yuval Noah Harari","id":"6b0dcba5c5d09d8b87363747"},"year":2011,"genre":"history","read":true,"rating":4,"tags":[],"createdAt":"2026-11-30T19:16:53.348Z","updatedAt":"2026-11-30T19:16:53.348Z","id":"6b0dcba5c5d09d8b87363750"},{"title":"A Brief History of Time","author":{"name":"Stephen Hawking","id":"6b0dcba5c5d09d8b87363746"},"year":1988,"genre":"science","read":true,"rating":4,"tags":["physics"],"createdAt":"2026-11-30T19:16:53.348Z","updatedAt":"2026-11-30T19:16:53.348Z","id":"6b0dcba5c5d09d8b8736374f"},{"title":"Animal Farm","author":{"name":"George Orwell","id":"6b0dcba5c5d09d8b87363745"},"year":1945,"genre":"fiction","read":true,"rating":4,"tags":[],"createdAt":"2026-11-30T19:16:53.348Z","updatedAt":"2026-11-30T19:16:53.348Z","id":"6b0dcba5c5d09d8b8736374e"},{"title":"Cosmos","author":{"name":"Carl Sagan","id":"6b0dcba5c5d09d8b87363748"},"year":1980,"genre":"science","read":false,"rating":null,"tags":["space","physics"],"createdAt":"2026-11-30T19:16:53.348Z","updatedAt":"2026-11-30T19:16:53.348Z","id":"6b0dcba5c5d09d8b87363751"},{"title":"The Fellowship of the Ring","author":{"name":"J.R.R. Tolkien","id":"6b0dcba5c5d09d8b87363744"},"year":1954,"genre":"fantasy","read":false,"rating":null,"tags":["epic","adventure"],"createdAt":"2026-11-30T19:16:53.348Z","updatedAt":"2026-11-30T19:16:53.348Z","id":"6b0dcba5c5d09d8b8736374c"}]
```

### 16. `204` for deleting an author who has no books

```
$ curl --include -X DELETE http://localhost:3001/api/authors/6b0dcba5c5d09d8b8736374a

HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Date: Mon, 30 Nov 2026 19:16:55 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```


## mongosh Evidence

I ran these commands inside the container with `docker compose exec mongo mongosh readinglist`, right after `npm run seed`.

### `db.books.findOne()`

```
readinglist> db.books.findOne()
{
  _id: ObjectId('6b0dcba5c5d09d8b8736374b'),
  title: 'The Hobbit',
  author: ObjectId('6b0dcba5c5d09d8b87363744'),
  year: 1937,
  genre: 'fantasy',
  read: true,
  rating: 5,
  tags: [
    'classic',
    'adventure'
  ],
  __v: 0,
  createdAt: ISODate('2026-11-30T19:16:53.348Z'),
  updatedAt: ISODate('2026-11-30T19:16:53.348Z')
}
```

The book document stores the author only as an `ObjectId` in the `author` field (the `_id` of a document in the `authors` collection), not the name. The name only appears in the API response because the routes call `populate("author", "name")`. The tags are stored directly inside the book as an array of strings (embedded). The document also has `_id`, `__v`, `createdAt` and `updatedAt`; the `toJSON` transform turns `_id` into `id` and removes `__v` before the API sends it.

### `db.authors.findOne()`

```
readinglist> db.authors.findOne()
{
  _id: ObjectId('6b0dcba5c5d09d8b87363744'),
  name: 'J.R.R. Tolkien',
  born: 1892,
  __v: 0,
  createdAt: ISODate('2026-11-30T19:16:53.345Z'),
  updatedAt: ISODate('2026-11-30T19:16:53.345Z')
}
```

The author is a separate document in its own collection. Its `_id` is the same value that the book above has in its `author` field, which is how the two collections are related.

### `db.books.getIndexes()`

```
readinglist> db.books.getIndexes()
[
  {
    v: 2,
    key: {
      _id: 1
    },
    name: '_id_'
  },
  {
    v: 2,
    key: {
      title: 1,
      author: 1
    },
    name: 'title_1_author_1',
    unique: true,
    collation: {
      locale: 'en',
      caseLevel: false,
      caseFirst: 'off',
      strength: 2,
      numericOrdering: false,
      alternate: 'non-ignorable',
      maxVariable: 'punct',
      normalization: false,
      backwards: false,
      version: '57.1'
    }
  }
]
```

Besides the default `_id_` index there is my unique index `title_1_author_1` on `{ title: 1, author: 1 }` with `unique: true`. It has a collation with `locale: 'en'` and `strength: 2`, which compares strings without looking at upper or lower case, so `The Hobbit` and `the HOBBIT` by the same author count as the same key. For the authors, `db.authors.getIndexes()` shows the unique index `name_1`:

```
readinglist> db.authors.getIndexes()
[
  {
    v: 2,
    key: {
      _id: 1
    },
    name: '_id_'
  },
  {
    v: 2,
    key: {
      name: 1
    },
    name: 'name_1',
    unique: true
  }
]
```

## Reasoning Questions

### 1. Persistence

I added one extra book with mongosh, so there were 9 books. After restarting the server, `GET /api/stats` still returned `"total":9`, because the data now lives in MongoDB, not in the Node process. After `docker compose down` and `docker compose up -d` the container was removed and created again, but mongosh still counted 9 books and 7 authors. After `docker compose down -v` and `docker compose up -d` the count was 0 books and 0 authors. The reason is the named volume in `compose.yaml` (`volumes: - mongo-data:/data/db` and the top-level `volumes: mongo-data:`): MongoDB writes its files to the volume, not to the container, so `down` keeps the data and only `-v` deletes the volume with it.

### 2. `unique`

When I saved the book *1984* by George Orwell a second time, Mongoose did not give a `ValidationError`. The error came from the database: `MongoServerError` with `code: 11000` and `keyPattern: {"title":1,"author":1}`. `unique` is not a validator; it only tells Mongoose to create a unique index, and MongoDB checks the index when the document is written. In `server.js` the `handleDbError` helper checks `err.code === 11000` and answers `409`, using `keyPattern` to choose the message for a book or an author.

### 3. Update validators

In a scratch script I called `Book.findByIdAndUpdate(id, { year: 3000 })` with no options, and the book was saved with `year: 3000`, without any error, because update queries do not run the schema validators by default. With `runValidators: true` the same kind of update failed with `ValidationError: year must be a whole year that is not in the future`. But my `rating` rule still did not work correctly: sending `{ rating: 2, read: true }` failed with "rating is allowed only when read is true", and sending only `{ read: false }` to a rated book was saved and left `read: false` with `rating: 4`. In update validators `this` is the query, not the document, and only the fields in the update are validated, so a rule that compares two fields cannot see the whole book. With find → change → `save()` Mongoose validates the complete document, so the rule works for every `PATCH` and `PUT`.

### 4. Not found vs invalid

A malformed id, like `12345`, cannot be turned into an ObjectId at all; if I passed it to `findById`, Mongoose would throw a `CastError`. A well-formed id, like `64b7f0c2a1b2c3d4e5f60718`, is a valid ObjectId, so the query runs normally and simply returns `null` because no document has that `_id`. My API checks the id with `mongoose.isObjectIdOrHexString` first and answers `400` for a malformed id, and answers `404` when the query returns `null`. If a `CastError` still happens somewhere else, the error helper also turns it into a `400`.

### 5. Embedding vs referencing

Tags are small strings that belong only to one book, have no data of their own and are always read together with the book, so embedding them is simpler and needs no extra query. An author is a real thing with its own data (`name`, `born`), is shared by many books and is created and deleted on its own, so it is stored once and referenced by id; changing an author's name then changes it for every book. If tags got their own data, for example a colour and a description that the user can edit in one place, I would move them into a `tags` collection and reference them. And if each book only showed an author's name as plain text that never changes, embedding the name would be enough.

### 6. Integrity and `populate`

I made a temporary copy of `server.js` with the "author still has books" check turned off, ran it, and deleted Harper Lee, who has *To Kill a Mockingbird*. The delete answered `204`, and then `GET /api/books/<id>` for that book returned `"author": null`, because the book still stores the old ObjectId but `populate` finds no author with that id. The same happened in the list. This is why the check is needed: MongoDB does not have foreign keys and does not stop this. With Mongoose's debug option on, a list of ten books sent only two queries: `books.find({}, { limit: 10 })` and then one `authors.find({ _id: { $in: [...] } }, { projection: { name: 1 } })` with the distinct author ids. So `populate` does not run one query per book; it collects the ids and fetches all authors in one extra query.

### 7. Secrets and configuration

The connection string is in `server/.env` (`MONGODB_URI=...`), which is listed in `.gitignore` and never committed. `server/.env.example` is committed, but it only has the local placeholder value `mongodb://127.0.0.1:27017/readinglist` without any password, and `server.js` and `seed.js` read `process.env.MONGODB_URI` with the same local value as the default. A classmate or a hosted database such as Atlas only needs a different value in their own `.env` file (or in the environment of the hosting service), so the code does not change.

## Self-Study Notes

- **Case-insensitive title uniqueness with a collation.** A normal unique index compares strings exactly, so `The Hobbit` and `the hobbit` would both be allowed. In `models/Book.js` I created the index with `bookSchema.index({ title: 1, author: 1 }, { unique: true, collation: { locale: "en", strength: 2 } })`. Strength 2 compares letters and accents but ignores case. I tested it with `curl` (evidence 9: `the HOBBIT` answered `409`) and confirmed the collation in `db.books.getIndexes()`. The list query also uses `.collation({ locale: "en" })`, so sorting by `title` is alphabetical instead of upper case first.
- **Statistics with the aggregation pipeline.** `GET /api/stats` runs two pipelines at the same time with `Promise.all`. The first one uses one `$group` with `_id: null` to count all books (`$sum: 1`), count the read ones (`$sum: { $cond: ["$read", 1, 0] }`) and compute `$avg: "$rating"`, which skips `null` ratings and gives `null` when no book is rated. The second one groups by `$genre`, so only genres that have books appear in `byGenre`. I chose this over loading every book in JavaScript because the database does the counting and only a few numbers are sent to the server, which also works when there are many books.
- **`isValidObjectId` and `isObjectIdOrHexString`.** In older Mongoose versions `isValidObjectId` returned `true` for any 12-character string, because such a string can be cast to an ObjectId. `isObjectIdOrHexString` is stricter: only an ObjectId or a 24-character hex string passes. In my tests with Mongoose 9, `"aaaaaaaaaaaa"` and `123` were `false` and `"64b7f0c2a1b2c3d4e5f60718"` was `true` for both functions. I use `isObjectIdOrHexString` because it matches exactly what my API accepts in the URL: a 24-character hex id.
- **Mongoose debug option.** `mongoose.set("debug", true)` prints every query Mongoose sends. It showed that a `find` with `populate` is two queries: one on `books`, then one `authors.find` with `$in` and `projection: { name: 1 }` (see question 6).
- **`lean()` and the `toJSON` transform.** `Book.findOne().lean()` returns a plain JavaScript object instead of a Mongoose document. It is faster, but it has no `toJSON` method, so my transform never runs: in my test the lean result had `_id` and `__v` and no `id`, while the normal document had `id` and no `_id` or `__v`. I do not use `lean()` in the routes, so the client never receives `_id`.
- **Reading the MongoDB logs.** `docker compose logs mongo` shows the container's log (`docker compose logs --tail 20 mongo` for the last lines, `-f` to follow it). Every line is JSON with a time, severity (`s`), component (`c`) and message (`msg`). The logs showed connections from my server and from mongosh, and they were how I found out why `mongo:8` stopped at start: a fatal (`"s":"F"`) message about the Linux kernel version.

## Challenges

- **MongoDB did not start with `mongo:8`.** The container stopped right after `docker compose up -d` and the seed script failed with `ECONNREFUSED`. `docker compose logs` showed that the newest MongoDB 8 builds refuse to start on the Linux kernel version used by Docker Desktop. I pinned the image to `mongo:8.0.4`, which is still version 8, and explained it at the top of this README.
- **The `Location` header was `/api/books/undefined`.** I set `id: false` in the schemas so that Mongoose would not add its own `id` virtual, because my `toJSON` transform creates `id` itself. After that, `book.id` was `undefined` in the route. Using `book._id` for the `Location` header fixed it, and the `curl --include` output showed the bug immediately.
- **`PUT` had to reset omitted fields.** `book.overwrite(body)` removed the fields that were not sent, but it did not put back their defaults, so `genre` and `read` disappeared instead of becoming `other` and `false`. I solved it by taking the defaults from a new empty `Book` document and overwriting with `{ ...defaults, ...fields }`, then calling `save()` so the whole document is validated.
- **`X-Total-Count` was not visible in the browser.** A custom response header is hidden from JavaScript in a cross-origin request unless the server exposes it, so I added `exposedHeaders: ["X-Total-Count", "Location"]` to the `cors` options.
- **Staying on an empty page.** After deleting the last book on page 2 the client showed an empty list. Now, if the deleted book was the only one on the page and the page is not the first, the client goes back one page, otherwise it reloads the current page from the server.
