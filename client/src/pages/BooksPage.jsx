import { useEffect, useState } from "react";
import {
  getBooks,
  getStats,
  createBook,
  replaceBook,
  updateBook,
  deleteBook,
} from "../api/books.js";
import { getAuthors, createAuthor, deleteAuthor } from "../api/authors.js";
import AuthorPanel from "../components/AuthorPanel.jsx";
import BookFilters from "../components/BookFilters.jsx";
import BookForm from "../components/BookForm.jsx";
import BookList from "../components/BookList.jsx";
import ErrorMessage from "../components/ErrorMessage.jsx";
import Header from "../components/Header.jsx";
import Pagination from "../components/Pagination.jsx";
import StatsPanel from "../components/StatsPanel.jsx";

const PAGE_SIZE = 5;

const INITIAL_FILTERS = {
  q: "",
  genre: "",
  read: "",
  author: "",
  tag: "",
  sort: "",
  order: "asc",
};

export default function BooksPage() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [books, setBooks] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [listVersion, setListVersion] = useState(0);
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
    getBooks({ ...filters, page, limit: PAGE_SIZE }, controller.signal)
      .then((data) => {
        setBooks(data.books);
        setTotal(data.total);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === "AbortError") {
          return;
        }
        setError(err);
        setLoading(false);
      });
    return () => controller.abort();
  }, [filters, page, listVersion]);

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
    setPage(1);
    setLoading(true);
  }

  function handlePageChange(nextPage) {
    setPage(nextPage);
    setLoading(true);
  }

  function reloadBooks() {
    setListVersion((version) => version + 1);
  }

  function refreshStats() {
    setStatsVersion((version) => version + 1);
  }

  async function handleCreate(book) {
    await createBook(book);
    reloadBooks();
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
      setActionError(err);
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
      if (books.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        reloadBooks();
      }
      if (editingBook && editingBook.id === book.id) {
        setEditingBook(null);
      }
      refreshStats();
    } catch (err) {
      setActionError(err);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="app">
      <Header />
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
      <ErrorMessage error={actionError} className="status error" />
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
      <Pagination
        page={page}
        total={total}
        pageSize={PAGE_SIZE}
        onChange={handlePageChange}
      />
    </main>
  );
}
