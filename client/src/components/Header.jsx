import { useAuth } from "../useAuth.js";

export default function Header() {
  const { user, logout } = useAuth();

  return (
    <header className="header">
      <h1>Reading List</h1>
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
