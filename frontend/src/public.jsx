import { useContext, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { api, msg, Ctx } from "./lib";

export function Landing() {
  const faq = [
    [
      "Do I have to go in order?",
      "No. Pick any pending day, including future numbers.",
    ],
    [
      "Can I fix a mistake?",
      "Yes. Tap a completed day and confirm to undo it.",
    ],
    [
      "Does the app hold my money?",
      "No. You save it yourself; the app only records it.",
    ],
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-16 p-4">
      <nav className="flex flex-wrap items-center gap-4">
        <b className="mr-auto text-xl text-green-700">₹365</b>
        <a href="#how">How it works</a>
        <a href="#faq">FAQ</a>
        <Link to="/login">Login</Link>
      </nav>

      <header className="grid items-center gap-8 md:grid-cols-2">
        <div>
          <h1 className="text-4xl font-extrabold md:text-6xl">
            Make Every Day Count. Save Every Rupee.
          </h1>
          <p className="my-5 text-lg">
            365 numbered days, each worth its number in rupees. Complete them in
            any order.
          </p>
          <div className="flex gap-3">
            <Link className="btn" to="/register">
              Get Started
            </Link>
            <Link className="alt" to="/login">
              Login
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-5 gap-2" aria-hidden="true">
          {[1, 2, 3, 4, 5, 48, 100, 101, 102, 103, 250, 251, 252, 364, 365].map(
            (n, i) => (
              <span
                key={n}
                className={`grid aspect-square place-items-center rounded-full font-semibold ${
                  i % 4 ? "bg-green-100" : "bg-orange-300"
                }`}
              >
                ₹{n}
              </span>
            ),
          )}
        </div>
      </header>

      <section id="how">
        <h2 className="mb-4 text-2xl font-extrabold">How it works</h2>
        <ol className="list-decimal space-y-2 pl-5">
          <li>Create a challenge with a start date.</li>
          <li>Set money aside, then select the matching day and confirm.</li>
          <li>Day 1 is ₹1, Day 2 is ₹2, Day 3 is ₹3, up to Day 365 at ₹365.</li>
        </ol>
        <p className="card mt-5 text-xl">
          Complete all 365 days and you will save{" "}
          <b className="text-green-700">₹66,795</b>.
        </p>
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-extrabold">Features</h2>
        <p>
          Flexible day selection, undo completed days, multiple independent
          challenges, progress charts and searchable history.
        </p>
      </section>

      <section id="faq" className="space-y-2">
        <h2 className="text-2xl font-extrabold">FAQ</h2>
        {faq.map(([question, answer]) => (
          <details key={question} className="card">
            <summary className="font-semibold">{question}</summary>
            <p className="pt-2">{answer}</p>
          </details>
        ))}
      </section>

      <footer className="border-t border-gray-200 py-6 text-sm">
        365 Days Savings Challenge
      </footer>
    </div>
  );
}

export function AuthForm({ register }) {
  const { user, setUser } = useContext(Ctx);

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    remember: false,
  });

  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/app" replace />;

  const updateField = (event) => {
    const { name, value, checked, type } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");

    if (register && form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);

    try {
      const payload = register
        ? {
            name: form.name.trim(),
            email: form.email.trim(),
            password: form.password,
            confirmPassword: form.confirmPassword,
          }
        : {
            email: form.email.trim(),
            password: form.password,
            remember: form.remember,
          };

      const response = await api.post(
        register ? "/auth/register" : "/auth/login",
        payload,
      );

      setUser(response.data);
    } catch (error) {
      setError(msg(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card mx-auto mt-12 max-w-sm space-y-3">
      <h1 className="text-2xl font-extrabold">
        {register ? "Create account" : "Log in"}
      </h1>

      {register && (
        <input
          className="input"
          name="name"
          type="text"
          placeholder="Full name"
          aria-label="Full name"
          autoComplete="name"
          minLength={2}
          maxLength={60}
          required
          value={form.name}
          onChange={updateField}
        />
      )}

      <input
        className="input"
        name="email"
        type="email"
        placeholder="Email"
        aria-label="Email"
        autoComplete="email"
        maxLength={254}
        required
        value={form.email}
        onChange={updateField}
      />

      <input
        className="input"
        name="password"
        type="password"
        placeholder="Password"
        aria-label="Password"
        autoComplete={register ? "new-password" : "current-password"}
        required
        value={form.password}
        onChange={updateField}
      />

      {register ? (
        <input
          className="input"
          name="confirmPassword"
          type="password"
          placeholder="Confirm password"
          aria-label="Confirm password"
          autoComplete="new-password"
          required
          value={form.confirmPassword}
          onChange={updateField}
        />
      ) : (
        <label className="flex gap-2">
          <input
            name="remember"
            type="checkbox"
            checked={form.remember}
            onChange={updateField}
          />
          Remember me
        </label>
      )}

      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}

      <button className="btn w-full" type="submit" disabled={busy}>
        {busy ? "Please wait..." : register ? "Create account" : "Log in"}
      </button>

      <Link
        className="block text-center text-green-700"
        to={register ? "/login" : "/register"}
      >
        {register ? "I already have an account" : "Create an account"}
      </Link>
    </form>
  );
}
