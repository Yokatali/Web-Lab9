import { useEffect, useState } from "react";
import {
  getBooks,
  getStats,
  createBook,
  replaceBook,
  updateBook,
  deleteBook,
} from "./api/books.js";
import { getAuthors, createAuthor, deleteAuthor } from "./api/authors.js";
import AuthorPanel from "./components/AuthorPanel.jsx";
import BookFilters from "./components/BookFilters.jsx";
import BookForm from "./components/BookForm.jsx";
import BookList from "./components/BookList.jsx";
import StatsPanel from "./components/StatsPanel.jsx";
import "./App.css";

const INITIAL_FILTERS = {
  q: "",
  genre: "",
  read: "",
  author: "",
  tag: "",
  sort: "",
  order: "asc",
};

export default function App() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState(null);
  const [statsVersion, setStatsVersion] = useState(0);
  const [authors, setAuthors] = useState([]);
  const [authorsError, setAuthorsError] = useState(null);
  const [editingBook, setEditingBook] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    getBooks(filters, controller.signal)
      .then((data) => {
        setBooks(data.books);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === "AbortError") {
          return;
        }
        setError(err.message);
        setLoading(false);
      });
    return () => controller.abort();
  }, [filters]);

  useEffect(() => {
    getStats()
      .then((data) => {
        setStats(data);
        setStatsError(null);
      })
      .catch((err) => setStatsError(err.message));
  }, [statsVersion]);

  useEffect(() => {
    getAuthors()
      .then((data) => {
        setAuthors(data);
        setAuthorsError(null);
      })
      .catch((err) => setAuthorsError(err.message));
  }, []);

  async function handleCreateAuthor(author) {
    const created = await createAuthor(author);
    setAuthors((current) =>
      [...current, created].sort((a, b) => a.name.localeCompare(b.name)),
    );
  }

  async function handleDeleteAuthor(author) {
    await deleteAuthor(author.id);
    setAuthors((current) => current.filter((item) => item.id !== author.id));
    if (filters.author === author.id) {
      handleFiltersChange({ ...filters, author: "" });
    }
  }

  function handleFiltersChange(nextFilters) {
    setFilters(nextFilters);
    setLoading(true);
  }

  function refreshStats() {
    setStatsVersion((version) => version + 1);
  }

  async function handleCreate(book) {
    const created = await createBook(book);
    setBooks((current) => [...current, created]);
    refreshStats();
  }

  function handleEdit(book) {
    setEditingBook(book);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleReplace(book) {
    const updated = await replaceBook(editingBook.id, book);
    setBooks((current) =>
      current.map((item) => (item.id === updated.id ? updated : item)),
    );
    setEditingBook(null);
    refreshStats();
  }

  async function changeBook(id, changes) {
    setBusyId(id);
    setActionError(null);
    try {
      const updated = await updateBook(id, changes);
      setBooks((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      refreshStats();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  function handleToggleRead(book) {
    const changes = book.read ? { read: false, rating: null } : { read: true };
    changeBook(book.id, changes);
  }

  function handleRate(book, value) {
    changeBook(book.id, { rating: value === "" ? null : Number(value) });
  }

  async function handleDelete(book) {
    setBusyId(book.id);
    setActionError(null);
    try {
      await deleteBook(book.id);
      setBooks((current) => current.filter((item) => item.id !== book.id));
      if (editingBook && editingBook.id === book.id) {
        setEditingBook(null);
      }
      refreshStats();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="app">
      <h1>Reading List</h1>
      <StatsPanel stats={stats} error={statsError} />
      {authorsError && <p className="status error">{authorsError}</p>}
      <AuthorPanel
        authors={authors}
        onCreate={handleCreateAuthor}
        onDelete={handleDeleteAuthor}
      />
      {editingBook ? (
        <BookForm
          key={editingBook.id}
          initialBook={editingBook}
          authors={authors}
          onSubmit={handleReplace}
          onCancel={() => setEditingBook(null)}
        />
      ) : (
        <BookForm authors={authors} onSubmit={handleCreate} />
      )}
      <BookFilters
        filters={filters}
        authors={authors}
        onChange={handleFiltersChange}
      />
      {actionError && <p className="status error">{actionError}</p>}
      <BookList
        books={books}
        loading={loading}
        error={error}
        busyId={busyId}
        onEdit={handleEdit}
        onToggleRead={handleToggleRead}
        onRate={handleRate}
        onDelete={handleDelete}
      />
    </main>
  );
}
