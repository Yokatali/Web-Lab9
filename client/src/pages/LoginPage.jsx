import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import ErrorMessage from "../components/ErrorMessage.jsx";
import { useAuth } from "../useAuth.js";

const EMPTY_VALUES = { email: "", password: "" };

export default function LoginPage() {
  const { user, login, register, sessionExpired } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState("login");
  const [values, setValues] = useState(EMPTY_VALUES);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const from = location.state?.from?.pathname ?? "/";

  if (user) {
    return <Navigate to={from} replace />;
  }

  function handleChange(event) {
    setValues({ ...values, [event.target.name]: event.target.value });
  }

  function toggleMode() {
    setMode(mode === "login" ? "register" : "login");
    setError(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (mode === "login") {
        await login(values.email, values.password);
      } else {
        await register(values.email, values.password);
      }
      navigate(from, { replace: true });
    } catch (err) {
      setError(err);
      setSubmitting(false);
    }
  }

  const isLogin = mode === "login";

  return (
    <main className="app auth-page">
      <h1>Reading List</h1>
      <section className="panel">
        <h2>{isLogin ? "Log in" : "Create an account"}</h2>
        {sessionExpired && (
          <p className="status error">
            Your session has expired. Please log in again.
          </p>
        )}
        <form className="auth-form" noValidate onSubmit={handleSubmit}>
          <label>
            Email
            <input
              name="email"
              type="email"
              autoComplete="email"
              value={values.email}
              onChange={handleChange}
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete={isLogin ? "current-password" : "new-password"}
              value={values.password}
              onChange={handleChange}
            />
          </label>
          <button type="submit" disabled={submitting}>
            {submitting ? "Please wait..." : isLogin ? "Log in" : "Register"}
          </button>
        </form>
        <ErrorMessage error={error} />
        <p>
          {isLogin ? "No account yet?" : "Already have an account?"}{" "}
          <button type="button" className="link-button" onClick={toggleMode}>
            {isLogin ? "Register" : "Log in"}
          </button>
        </p>
      </section>
    </main>
  );
}
