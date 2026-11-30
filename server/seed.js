import mongoose from "mongoose";
import Author from "./models/Author.js";
import Book from "./models/Book.js";

const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/readinglist";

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
    title: "The Hobbit",
    author: "J.R.R. Tolkien",
    year: 1937,
    genre: "fantasy",
    read: true,
    rating: 5,
    tags: ["classic", "adventure"],
  },
  {
    title: "The Fellowship of the Ring",
    author: "J.R.R. Tolkien",
    year: 1954,
    genre: "fantasy",
    read: false,
    tags: ["epic", "adventure"],
  },
  {
    title: "1984",
    author: "George Orwell",
    year: 1949,
    genre: "fiction",
    read: true,
    rating: 5,
    tags: ["classic", "dystopia"],
  },
  {
    title: "Animal Farm",
    author: "George Orwell",
    year: 1945,
    genre: "fiction",
    read: true,
    rating: 4,
  },
  {
    title: "A Brief History of Time",
    author: "Stephen Hawking",
    year: 1988,
    genre: "science",
    read: true,
    rating: 4,
    tags: ["physics"],
  },
  {
    title: "Sapiens",
    author: "Yuval Noah Harari",
    year: 2011,
    genre: "history",
    read: true,
    rating: 4,
  },
  {
    title: "Cosmos",
    author: "Carl Sagan",
    year: 1980,
    genre: "science",
    read: false,
    tags: ["space", "physics"],
  },
  {
    title: "To Kill a Mockingbird",
    author: "Harper Lee",
    year: 1960,
    genre: "fiction",
    read: true,
    rating: 5,
    tags: ["classic"],
  },
];

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([Author.init(), Book.init()]);
  await Book.deleteMany({});
  await Author.deleteMany({});
  const createdAuthors = await Author.insertMany(authors);
  const idByName = new Map(
    createdAuthors.map((author) => [author.name, author._id]),
  );
  const createdBooks = await Book.insertMany(
    books.map((book) => ({ ...book, author: idByName.get(book.author) })),
  );
  console.log(
    `Inserted ${createdAuthors.length} authors and ${createdBooks.length} books`,
  );
} catch (err) {
  console.error(`Seeding failed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
