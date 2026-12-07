import { useState } from "react";
import ErrorMessage from "./ErrorMessage.jsx";

const EMPTY_AUTHOR = { name: "", born: "" };

function toFields(values) {
  return {
    name: values.name,
    born: values.born === "" ? null : Number(values.born),
  };
}

export default function AuthorPanel({
  authors,
  isAdmin,
  onCreate,
  onUpdate,
  onDelete,
}) {
  const [values, setValues] = useState(EMPTY_AUTHOR);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editValues, setEditValues] = useState(EMPTY_AUTHOR);
  const [error, setError] = useState(null);

  function handleChange(event) {
    setValues({ ...values, [event.target.name]: event.target.value });
  }

  function handleEditChange(event) {
    setEditValues({ ...editValues, [event.target.name]: event.target.value });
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

  function startEdit(author) {
    setEditingId(author.id);
    setEditValues({
      name: author.name,
      born:
        author.born === undefined || author.born === null
          ? ""
          : String(author.born),
    });
    setError(null);
  }

  async function handleSave(event) {
    event.preventDefault();
    setBusyId(editingId);
    setError(null);
    try {
      await onUpdate(editingId, toFields(editValues));
      setEditingId(null);
    } catch (err) {
      setError(err);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(author) {
    setBusyId(author.id);
    setError(null);
    try {
      await onDelete(author);
    } catch (err) {
      setError(err);
    } finally {
      setBusyId(null);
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
        {authors.map((author) =>
          editingId === author.id ? (
            <li key={author.id}>
              <form className="author-edit" onSubmit={handleSave}>
                <input
                  name="name"
                  value={editValues.name}
                  onChange={handleEditChange}
                />
                <input
                  name="born"
                  type="number"
                  value={editValues.born}
                  onChange={handleEditChange}
                />
                <button type="submit" disabled={busyId === author.id}>
                  Save
                </button>
                <button type="button" onClick={() => setEditingId(null)}>
                  Cancel
                </button>
              </form>
            </li>
          ) : (
            <li key={author.id}>
              {author.name}
              {author.born ? ` (${author.born})` : ""}
              {isAdmin && (
                <>
                  <button
                    type="button"
                    disabled={busyId === author.id}
                    onClick={() => startEdit(author)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={busyId === author.id}
                    onClick={() => handleDelete(author)}
                  >
                    Delete
                  </button>
                </>
              )}
            </li>
          ),
        )}
      </ul>
    </section>
  );
}
