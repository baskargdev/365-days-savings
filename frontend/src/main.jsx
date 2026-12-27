import { useContext, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Link,
  NavLink,
  Outlet,
} from "react-router-dom";

import { api, msg, Ctx } from "./lib";
import { Landing, AuthForm } from "./public";
import { Dashboard, History, Profile } from "./private";
import "./index.css";

function Layout() {
  const { user, setUser } = useContext(Ctx);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const logout = async () => {
    try {
      await api.post("/auth/logout");
      setUser(null);
    } catch (error) {
      alert(msg(error));
    }
  };

  return (
    <>
      <nav className="flex flex-wrap items-center gap-4 border-b border-gray-200 bg-white px-4 py-3">
        <Link
          to="/app"
          className="mr-auto text-xl font-extrabold text-green-700"
        >
          ₹365
        </Link>

        {[
          ["/app", "Dashboard"],
          ["/history", "History"],
          ["/profile", "Profile"],
        ].map(([to, label]) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              isActive ? "font-semibold text-green-700" : ""
            }
          >
            {label}
          </NavLink>
        ))}

        <button className="alt" onClick={logout}>
          Log out
        </button>
      </nav>

      <main className="mx-auto max-w-6xl p-4">
        <Outlet />
      </main>
    </>
  );
}

function App() {
  const [user, setUser] = useState(undefined);

  useEffect(() => {
    api
      .get("/auth/me")
      .then((response) => setUser(response.data))
      .catch(() => setUser(null));
  }, []);

  if (user === undefined) {
    return <p className="p-10 text-center">Loading...</p>;
  }

  return (
    <Ctx.Provider value={{ user, setUser }}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<AuthForm key="in" />} />
        <Route path="/register" element={<AuthForm key="up" register />} />

        <Route element={<Layout />}>
          <Route path="/app" element={<Dashboard />} />
          <Route path="/history" element={<History />} />
          <Route path="/profile" element={<Profile />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Ctx.Provider>
  );
}

createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
