import { NavLink } from "react-router";
import { useAuth } from "../useAuth.js";

export default function Header() {
  const { user, logout } = useAuth();

  return (
    <header className="header">
      <h1>Reading List</h1>
      <nav className="nav">
        <NavLink to="/" end>
          Books
        </NavLink>
        <NavLink to="/authors">Authors</NavLink>
      </nav>
      <div className="user-info">
        <span>
          Signed in as <strong>{user.email}</strong> ({user.role})
        </span>
        <button type="button" onClick={logout}>
          Log out
        </button>
      </div>
    </header>
  );
}
