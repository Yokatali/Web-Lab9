import { useEffect, useState } from "react";
import {
  createAuthor,
  deleteAuthor,
  getAuthors,
  updateAuthor,
} from "../api/authors.js";
import AuthorPanel from "../components/AuthorPanel.jsx";
import Header from "../components/Header.jsx";
import { useAuth } from "../useAuth.js";

export default function AuthorsPage() {
  const { user } = useAuth();
  const [authors, setAuthors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    getAuthors()
      .then((data) => {
        setAuthors(data);
        setError(null);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  async function handleCreate(author) {
    const created = await createAuthor(author);
    setAuthors((current) =>
      [...current, created].sort((a, b) => a.name.localeCompare(b.name)),
    );
  }

  async function handleUpdate(id, changes) {
    const updated = await updateAuthor(id, changes);
    setAuthors((current) =>
      current
        .map((item) => (item.id === updated.id ? updated : item))
        .sort((a, b) => a.name.localeCompare(b.name)),
    );
  }

  async function handleDelete(author) {
    await deleteAuthor(author.id);
    setAuthors((current) => current.filter((item) => item.id !== author.id));
  }

  return (
    <main className="app">
      <Header />
      {loading && <p className="status">Loading authors...</p>}
      {error && <p className="status error">{error}</p>}
      <AuthorPanel
        authors={authors}
        isAdmin={user.role === "admin"}
        onCreate={handleCreate}
        onUpdate={handleUpdate}
        onDelete={handleDelete}
      />
    </main>
  );
}
