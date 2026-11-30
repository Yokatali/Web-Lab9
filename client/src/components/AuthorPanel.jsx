import { useState } from "react";
import ErrorMessage from "./ErrorMessage.jsx";

const EMPTY_AUTHOR = { name: "", born: "" };

export default function AuthorPanel({ authors, onCreate, onDelete }) {
  const [values, setValues] = useState(EMPTY_AUTHOR);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState(null);

  function handleChange(event) {
    setValues({ ...values, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await onCreate({
        name: values.name,
        ...(values.born === "" ? {} : { born: Number(values.born) }),
      });
      setValues(EMPTY_AUTHOR);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(author) {
    setDeletingId(author.id);
    setError(null);
    try {
      await onDelete(author);
    } catch (err) {
      setError(err);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="panel">
      <h2>Authors</h2>
      <form className="book-form" onSubmit={handleSubmit}>
        <label>
          Name
          <input name="name" value={values.name} onChange={handleChange} />
        </label>
        <label>
          Born
          <input
            name="born"
            type="number"
            value={values.born}
            onChange={handleChange}
          />
        </label>
        <button type="submit" disabled={submitting}>
          {submitting ? "Saving..." : "Add author"}
        </button>
      </form>
      <ErrorMessage error={error} />
      <ul className="author-list">
        {authors.map((author) => (
          <li key={author.id}>
            {author.name}
            {author.born ? ` (${author.born})` : ""}
            <button
              type="button"
              disabled={deletingId === author.id}
              onClick={() => handleDelete(author)}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
