import mongoose from "mongoose";
import Author from "./models/Author.js";
import Book from "./models/Book.js";
import User from "./models/User.js";
import { checkPassword, hashPassword } from "./password.js";

const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/readinglist";

const SEED_PASSWORD = process.env.SEED_PASSWORD;
if (typeof SEED_PASSWORD !== "string" || checkPassword(SEED_PASSWORD)) {
  console.error(
    "SEED_PASSWORD is missing or invalid. Set a password of 8 to 72 bytes in server/.env.",
  );
  process.exit(1);
}

const users = [
  { email: "alice@example.com", role: "user" },
  { email: "bob@example.com", role: "user" },
  { email: "admin@example.com", role: "admin" },
];

const authors = [
  { name: "J.R.R. Tolkien", born: 1892 },
  { name: "George Orwell", born: 1903 },
  { name: "Stephen Hawking", born: 1942 },
  { name: "Yuval Noah Harari", born: 1976 },
  { name: "Carl Sagan", born: 1934 },
  { name: "Harper Lee", born: 1926 },
  { name: "Patrick Rothfuss", born: 1973 },
];

const books = [
  {
    owner: "alice@example.com",
    title: "The Hobbit",
    author: "J.R.R. Tolkien",
    year: 1937,
    genre: "fantasy",
    read: true,
    rating: 5,
    tags: ["classic", "adventure"],
  },
  {
    owner: "alice@example.com",
    title: "The Fellowship of the Ring",
    author: "J.R.R. Tolkien",
    year: 1954,
    genre: "fantasy",
    read: false,
    tags: ["epic", "adventure"],
  },
  {
    owner: "alice@example.com",
    title: "1984",
    author: "George Orwell",
    year: 1949,
    genre: "fiction",
    read: true,
    rating: 5,
    tags: ["classic", "dystopia"],
  },
  {
    owner: "alice@example.com",
    title: "Animal Farm",
    author: "George Orwell",
    year: 1945,
    genre: "fiction",
    read: true,
    rating: 4,
  },
  {
    owner: "bob@example.com",
    title: "A Brief History of Time",
    author: "Stephen Hawking",
    year: 1988,
    genre: "science",
    read: true,
    rating: 4,
    tags: ["physics"],
  },
  {
    owner: "bob@example.com",
    title: "Sapiens",
    author: "Yuval Noah Harari",
    year: 2011,
    genre: "history",
    read: true,
    rating: 4,
  },
  {
    owner: "bob@example.com",
    title: "Cosmos",
    author: "Carl Sagan",
    year: 1980,
    genre: "science",
    read: false,
    tags: ["space", "physics"],
  },
  {
    owner: "alice@example.com",
    title: "To Kill a Mockingbird",
    author: "Harper Lee",
    year: 1960,
    genre: "fiction",
    read: true,
    rating: 5,
    tags: ["classic"],
  },
  {
    owner: "bob@example.com",
    title: "The Hobbit",
    author: "J.R.R. Tolkien",
    year: 1937,
    genre: "fantasy",
    read: false,
    tags: ["adventure"],
  },
];

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await Book.deleteMany({});
  await Author.deleteMany({});
  await User.deleteMany({});
  await Promise.all([
    Author.syncIndexes(),
    Book.syncIndexes(),
    User.syncIndexes(),
  ]);
  const createdUsers = await User.insertMany(
    await Promise.all(
      users.map(async (user) => ({
        ...user,
        passwordHash: await hashPassword(SEED_PASSWORD),
      })),
    ),
  );
  const createdAuthors = await Author.insertMany(authors);
  const userIdByEmail = new Map(
    createdUsers.map((user) => [user.email, user._id]),
  );
  const authorIdByName = new Map(
    createdAuthors.map((author) => [author.name, author._id]),
  );
  const createdBooks = await Book.insertMany(
    books.map((book) => ({
      ...book,
      owner: userIdByEmail.get(book.owner),
      author: authorIdByName.get(book.author),
    })),
  );
  console.log(
    `Inserted ${createdUsers.length} users, ${createdAuthors.length} authors and ${createdBooks.length} books`,
  );
} catch (err) {
  console.error(`Seeding failed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
