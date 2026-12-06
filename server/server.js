import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import Author from "./models/Author.js";
import Book, { GENRES } from "./models/Book.js";
import User from "./models/User.js";
import bcrypt from "bcrypt";
import { checkPassword, hashPassword } from "./password.js";
import { signToken } from "./token.js";
import { requestLogger } from "./middleware/logger.js";
import { validateId } from "./middleware/validateId.js";
import { requireAuth, requireRole } from "./middleware/auth.js";

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error(
    "JWT_SECRET is missing or shorter than 32 characters. Set it in server/.env (see .env.example).",
  );
  process.exit(1);
}

const PORT = process.env.PORT || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";
const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/readinglist";

const DUMMY_HASH = await hashPassword("dummy-password-for-unknown-emails");

const app = express();

app.use(requestLogger);
app.use(
  cors({
    origin: CLIENT_ORIGIN,
    exposedHeaders: ["X-Total-Count", "Location"],
  }),
);
app.use(express.json());

function isValidId(id) {
  return mongoose.isObjectIdOrHexString(id);
}

function readBody(body) {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return null;
  }
  const { id, _id, owner, createdAt, updatedAt, ...fields } = body;
  return fields;
}

function handleDbError(err, res, next) {
  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((error) =>
      error.name === "CastError"
        ? `${error.path} has an invalid value`
        : error.message,
    );
    return res.status(400).json({ error: "Validation failed", details });
  }
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ error: `${err.path} has an invalid value` });
  }
  if (err.code === 11000) {
    let message = "You already have a book with this title and author";
    if (err.keyPattern?.email) {
      message = "An account with this email already exists";
    } else if (err.keyPattern?.name) {
      message = "An author with this name already exists";
    }
    return res.status(409).json({ error: message });
  }
  next(err);
}

function withDbErrors(handler) {
  return async (req, res, next) => {
    try {
      await handler(req, res, next);
    } catch (err) {
      handleDbError(err, res, next);
    }
  };
}

app.post(
  "/api/auth/register",
  withDbErrors(async (req, res) => {
    const fields = readBody(req.body);
    if (!fields) {
      return res
        .status(400)
        .json({ error: "Request body must be a JSON object" });
    }
    const { email, password } = fields;
    if (typeof email !== "string" || typeof password !== "string") {
      return res
        .status(400)
        .json({ error: "email and password must be strings" });
    }
    const passwordError = checkPassword(password);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }
    const passwordHash = await hashPassword(password);
    const user = await User.create({ email, passwordHash });
    res.status(201).location("/api/me").json(user);
  }),
);

app.post(
  "/api/auth/login",
  withDbErrors(async (req, res) => {
    const fields = readBody(req.body);
    if (!fields) {
      return res
        .status(400)
        .json({ error: "Request body must be a JSON object" });
    }
    const { email, password } = fields;
    if (typeof email !== "string" || typeof password !== "string") {
      return res
        .status(400)
        .json({ error: "email and password must be strings" });
    }
    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select("+passwordHash");
    const passwordMatches = await bcrypt.compare(
      password,
      user ? user.passwordHash : DUMMY_HASH,
    );
    if (!user || !passwordMatches) {
      return res
        .status(401)
        .set("WWW-Authenticate", "Bearer")
        .json({ error: "Invalid email or password" });
    }
    res.status(200).json({ token: signToken(user), user });
  }),
);

app.use(["/api/me", "/api/books", "/api/stats", "/api/authors"], requireAuth);

app.get("/api/me", (req, res) => {
  res.status(200).json(req.user);
});

app.get(
  "/api/authors",
  withDbErrors(async (req, res) => {
    const authors = await Author.find().sort({ name: 1 });
    res.status(200).json(authors);
  }),
);

app.get(
  "/api/authors/:id",
  validateId,
  withDbErrors(async (req, res) => {
    const { id } = req.params;
    const author = await Author.findById(id);
    if (!author) {
      return res.status(404).json({ error: `Author with id ${id} not found` });
    }
    res.status(200).json(author);
  }),
);

app.post(
  "/api/authors",
  withDbErrors(async (req, res) => {
    const fields = readBody(req.body);
    if (!fields) {
      return res
        .status(400)
        .json({ error: "Request body must be a JSON object" });
    }
    const author = await new Author(fields).save();
    res.status(201).location(`/api/authors/${author._id}`).json(author);
  }),
);

app.patch(
  "/api/authors/:id",
  requireRole("admin"),
  validateId,
  withDbErrors(async (req, res) => {
    const { id } = req.params;
    const fields = readBody(req.body);
    if (!fields) {
      return res
        .status(400)
        .json({ error: "Request body must be a JSON object" });
    }
    const author = await Author.findById(id);
    if (!author) {
      return res.status(404).json({ error: `Author with id ${id} not found` });
    }
    author.set(fields);
    await author.save();
    res.status(200).json(author);
  }),
);

app.delete(
  "/api/authors/:id",
  requireRole("admin"),
  validateId,
  withDbErrors(async (req, res) => {
    const { id } = req.params;
    const author = await Author.findById(id);
    if (!author) {
      return res.status(404).json({ error: `Author with id ${id} not found` });
    }
    const hasBooks = await Book.exists({ author: author._id });
    if (hasBooks) {
      return res
        .status(409)
        .json({ error: "This author still has books and cannot be deleted" });
    }
    await author.deleteOne();
    res.status(204).end();
  }),
);

const LIST_PARAMS = [
  "genre",
  "read",
  "author",
  "tag",
  "q",
  "sort",
  "order",
  "limit",
  "page",
];
const SORT_FIELDS = ["title", "year", "rating", "createdAt"];

function parsePositiveInteger(value, min, max) {
  if (!/^\d+$/.test(value)) {
    return null;
  }
  const number = Number(value);
  return number >= min && number <= max ? number : null;
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseListQuery(query) {
  for (const name of LIST_PARAMS) {
    if (query[name] !== undefined && typeof query[name] !== "string") {
      return { error: `${name} must be given only once` };
    }
  }
  const { genre, read, author, tag, q } = query;
  const filter = {};
  if (genre !== undefined) {
    if (!GENRES.includes(genre)) {
      return { error: `genre must be one of: ${GENRES.join(", ")}` };
    }
    filter.genre = genre;
  }
  if (read !== undefined) {
    if (read !== "true" && read !== "false") {
      return { error: "read must be true or false" };
    }
    filter.read = read === "true";
  }
  if (author !== undefined) {
    if (!isValidId(author)) {
      return { error: "author must be a valid ObjectId" };
    }
    filter.author = author;
  }
  if (tag !== undefined) {
    const cleanTag = tag.trim().toLowerCase();
    if (cleanTag.length < 1 || cleanTag.length > 20) {
      return { error: "tag must be between 1 and 20 characters" };
    }
    filter.tags = cleanTag;
  }
  if (q !== undefined && q.trim() !== "") {
    filter.title = { $regex: escapeRegex(q.trim()), $options: "i" };
  }
  const sort = query.sort ?? "createdAt";
  if (!SORT_FIELDS.includes(sort)) {
    return { error: `sort must be one of: ${SORT_FIELDS.join(", ")}` };
  }
  const order = query.order ?? "asc";
  if (order !== "asc" && order !== "desc") {
    return { error: "order must be asc or desc" };
  }
  const limit =
    query.limit === undefined ? 10 : parsePositiveInteger(query.limit, 1, 50);
  if (limit === null) {
    return { error: "limit must be an integer from 1 to 50" };
  }
  const page =
    query.page === undefined
      ? 1
      : parsePositiveInteger(query.page, 1, Number.MAX_SAFE_INTEGER);
  if (page === null) {
    return { error: "page must be a positive integer" };
  }
  return { value: { filter, sort, order, limit, page } };
}

app.get(
  "/api/books",
  withDbErrors(async (req, res) => {
    const result = parseListQuery(req.query);
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }
    const { sort, order, limit, page } = result.value;
    const filter = { ...result.value.filter, owner: req.user._id };
    const direction = order === "asc" ? 1 : -1;
    const [books, total] = await Promise.all([
      Book.find(filter)
        .collation({ locale: "en" })
        .sort({ [sort]: direction, _id: direction })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate("author", "name"),
      Book.countDocuments(filter),
    ]);
    res.set("X-Total-Count", String(total));
    res.status(200).json(books);
  }),
);

async function checkAuthor(authorId) {
  if (authorId === undefined) {
    return null;
  }
  if (!isValidId(authorId) || !(await Author.exists({ _id: authorId }))) {
    return "author must be the id of an existing author";
  }
  return null;
}

app.get(
  "/api/books/:id",
  validateId,
  withDbErrors(async (req, res) => {
    const { id } = req.params;
    const book = await Book.findOne({ _id: id, owner: req.user._id }).populate(
      "author",
      "name",
    );
    if (!book) {
      return res.status(404).json({ error: `Book with id ${id} not found` });
    }
    res.status(200).json(book);
  }),
);

app.post(
  "/api/books",
  withDbErrors(async (req, res) => {
    const fields = readBody(req.body);
    if (!fields) {
      return res
        .status(400)
        .json({ error: "Request body must be a JSON object" });
    }
    const authorError = await checkAuthor(fields.author);
    if (authorError) {
      return res.status(400).json({ error: authorError });
    }
    const book = await new Book({ ...fields, owner: req.user._id }).save();
    await book.populate("author", "name");
    res.status(201).location(`/api/books/${book._id}`).json(book);
  }),
);

app.delete(
  "/api/books/:id",
  validateId,
  withDbErrors(async (req, res) => {
    const { id } = req.params;
    const book = await Book.findOneAndDelete({ _id: id, owner: req.user._id });
    if (!book) {
      return res.status(404).json({ error: `Book with id ${id} not found` });
    }
    res.status(204).end();
  }),
);

app.get(
  "/api/stats",
  withDbErrors(async (req, res) => {
    const ownBooks = { $match: { owner: req.user._id } };
    const [totals, genres] = await Promise.all([
      Book.aggregate([
        ownBooks,
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            read: { $sum: { $cond: ["$read", 1, 0] } },
            averageRating: { $avg: "$rating" },
          },
        },
      ]),
      Book.aggregate([
        ownBooks,
        { $group: { _id: "$genre", count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
    ]);
    const summary = totals[0] ?? { total: 0, read: 0, averageRating: null };
    const byGenre = Object.fromEntries(
      genres.map((genre) => [genre._id, genre.count]),
    );
    res.status(200).json({
      total: summary.total,
      read: summary.read,
      unread: summary.total - summary.read,
      averageRating:
        summary.averageRating === null
          ? null
          : Math.round(summary.averageRating * 10) / 10,
      byGenre,
    });
  }),
);

app.put(
  "/api/books/:id",
  validateId,
  withDbErrors(async (req, res) => {
    const { id } = req.params;
    const fields = readBody(req.body);
    if (!fields) {
      return res
        .status(400)
        .json({ error: "Request body must be a JSON object" });
    }
    const book = await Book.findOne({ _id: id, owner: req.user._id });
    if (!book) {
      return res.status(404).json({ error: `Book with id ${id} not found` });
    }
    const authorError = await checkAuthor(fields.author);
    if (authorError) {
      return res.status(400).json({ error: authorError });
    }
    const { _id, ...defaults } = new Book().toObject();
    book.overwrite({ ...defaults, ...fields, owner: req.user._id });
    await book.save();
    await book.populate("author", "name");
    res.status(200).json(book);
  }),
);

app.patch(
  "/api/books/:id",
  validateId,
  withDbErrors(async (req, res) => {
    const { id } = req.params;
    const fields = readBody(req.body);
    if (!fields) {
      return res
        .status(400)
        .json({ error: "Request body must be a JSON object" });
    }
    const book = await Book.findOne({ _id: id, owner: req.user._id });
    if (!book) {
      return res.status(404).json({ error: `Book with id ${id} not found` });
    }
    const authorError = await checkAuthor(fields.author);
    if (authorError) {
      return res.status(400).json({ error: authorError });
    }
    book.set(fields);
    await book.save();
    await book.populate("author", "name");
    res.status(200).json(book);
  }),
);

app.use("/api", (req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res
      .status(400)
      .json({ error: "Request body contains malformed JSON" });
  }
  console.error(err);
  res.status(500).json({ error: "Something went wrong" });
});

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([Author.init(), Book.init(), User.init()]);
  console.log("Connected to MongoDB");
} catch (err) {
  console.error(
    `Could not connect to MongoDB at ${MONGODB_URI}: ${err.message}`,
  );
  process.exit(1);
}

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
