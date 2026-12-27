import { useContext, useEffect, useRef, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Check, Trash2 } from "lucide-react";
import { api, msg, rs, date, Ctx } from "./lib";

// --------------------------------------------------
// Shared challenge loader
// --------------------------------------------------

function useChallenges() {
  const [list, setList] = useState();
  const [id, setId] = useState("");
  const [error, setError] = useState("");
  const requestRef = useRef(0);

  const load = async (preferredId) => {
    const requestId = ++requestRef.current;
    setError("");

    try {
      const { data } = await api.get("/challenges");

      if (requestId !== requestRef.current) return;

      setList(data);

      const selected = data.find((challenge) => challenge._id === preferredId);

      setId(selected?._id || data[0]?._id || "");
    } catch (error) {
      if (requestId === requestRef.current) {
        setError(msg(error));
      }
      throw error;
    }
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  return { list, id, setId, load, error };
}

// --------------------------------------------------
// Dashboard
// --------------------------------------------------

export function Dashboard() {
  const { list, id, setId, load, error: loadError } = useChallenges();

  const [data, setData] = useState();
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [pick, setPick] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const fetchData = async (challengeId) => {
    const [dashboardResponse, savingsResponse] = await Promise.all([
      api.get(`/dashboard/${challengeId}`),
      api.get(`/challenges/${challengeId}/savings`),
    ]);

    return {
      id: challengeId,
      stats: dashboardResponse.data,
      days: savingsResponse.data,
    };
  };

  // Prevent old requests from replacing newer challenge data.
  useEffect(() => {
    let live = true;

    setData(undefined);
    setError("");

    if (id) {
      fetchData(id)
        .then((result) => {
          if (live) setData(result);
        })
        .catch((error) => {
          if (live) setError(msg(error));
        });
    }

    return () => {
      live = false;
    };
  }, [id]);

  const run = async (fn) => {
    if (busy) return;

    setBusy(true);
    setError("");

    try {
      await fn();
    } catch (error) {
      setError(msg(error));
    } finally {
      setBusy(false);
    }
  };

  const create = async (event) => {
    event.preventDefault();

    const form = event.currentTarget;
    const payload = Object.fromEntries(new FormData(form));

    await run(async () => {
      const response = await api.post("/challenges", payload);

      form.reset();
      setFilter("all");
      setSearch("");

      await load(response.data._id);
    });
  };

  const toggle = async () => {
    if (!pick || !id) return;

    const selectedDay = pick;

    await run(async () => {
      const action = selectedDay.status === "pending" ? "complete" : "undo";

      await api.post(
        `/challenges/${id}/savings/${selectedDay.dayNumber}/${action}`,
      );

      setPick(null);

      const refreshed = await fetchData(id);
      setData(refreshed);
    });
  };

  const remove = async () => {
    if (!id || busy) return;

    const confirmed = window.confirm(
      "Delete this challenge and all its savings records? This cannot be undone.",
    );

    if (!confirmed) return;

    await run(async () => {
      await api.delete(`/challenges/${id}`);

      setData(undefined);
      setPick(null);
      setFilter("all");
      setSearch("");

      await load();
    });
  };

  if (!list) {
    return <p className="p-4">{loadError || "Loading challenges..."}</p>;
  }

  const current = list.find((challenge) => challenge._id === id);
  const stats = data?.id === id ? data.stats : null;
  const days = data?.id === id ? data.days : [];

  const percentage =
    stats && stats.target > 0 ? (stats.saved / stats.target) * 100 : 0;

  const visibleDays = days.filter(
    (day) =>
      (filter === "all" || day.status === filter) &&
      (!search || day.dayNumber === Number(search)),
  );

  return (
    <div className="space-y-5">
      {/* Create challenge */}

      <form onSubmit={create} className="card flex flex-wrap gap-3">
        <input
          name="name"
          required
          minLength={2}
          maxLength={60}
          className="input sm:!w-64"
          placeholder="Challenge name"
          aria-label="Challenge name"
        />

        <input
          name="startDate"
          required
          type="date"
          aria-label="Start date"
          className="input sm:!w-48"
        />

        <button className="btn" type="submit" disabled={busy}>
          Create challenge
        </button>
      </form>

      {(error || loadError) && (
        <p role="alert" className="text-red-700">
          {error || loadError}
        </p>
      )}

      {!list.length && (
        <p>No challenges yet. Create your first challenge above.</p>
      )}

      {/* Challenge selection */}

      {current && (
        <div className="flex flex-wrap items-center gap-3">
          <select
            className="input !w-auto"
            value={id}
            disabled={busy}
            onChange={(event) => {
              setId(event.target.value);
              setPick(null);
              setFilter("all");
              setSearch("");
            }}
          >
            {list.map((challenge) => (
              <option key={challenge._id} value={challenge._id}>
                {challenge.name}
              </option>
            ))}
          </select>

          <span className="text-sm">
            {date(current.startDate)} to {date(current.endDate)} (end excluded)
            {" · "}
            {current.status === "completed" ? "Completed" : "Active"}
          </span>

          <button
            type="button"
            className="alt"
            onClick={remove}
            disabled={busy}
            aria-label="Delete challenge"
            title="Delete challenge"
          >
            <Trash2 size={18} />
          </button>
        </div>
      )}

      {/* Loading */}

      {id && !stats && !error && <p>Loading challenge data...</p>}

      {/* Statistics */}

      {stats && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {[
              ["Target", rs(stats.target)],
              ["Saved", rs(stats.saved)],
              ["Remaining", rs(stats.target - stats.saved)],
              ["Completed days", stats.completed],
              ["Pending days", stats.pending],
            ].map(([label, value]) => (
              <div key={label} className="card">
                <p className="text-sm">{label}</p>
                <p className="text-2xl font-extrabold">{value}</p>
              </div>
            ))}
          </div>

          {/* Progress */}

          <div className="space-y-1">
            <progress
              className="w-full accent-green-600"
              max="100"
              value={Math.min(100, percentage)}
              aria-label="Savings progress"
            />
            <p className="text-sm">{percentage.toFixed(2)}% of target saved</p>
          </div>

          {/* Charts and recent activity */}

          <div className="grid gap-3 md:grid-cols-2">
            <div className="card h-56">
              {stats.months?.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.months}>
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="amount" name="Saved ₹" fill="#16A34A" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p>Your monthly chart appears after your first saving.</p>
              )}
            </div>

            <div className="card">
              <h2 className="mb-3 font-semibold">Recent activity</h2>

              {stats.recent?.length ? (
                stats.recent.map((day) => (
                  <p key={day._id} className="mb-2 text-sm">
                    Day {day.dayNumber}: {rs(day.amount)} on{" "}
                    {date(day.completedAt)}
                  </p>
                ))
              ) : (
                <p className="text-sm">No savings recorded yet.</p>
              )}
            </div>
          </div>

          {/* Day filters */}

          <div className="flex flex-wrap items-center gap-2">
            {["all", "completed", "pending"].map((value) => (
              <button
                key={value}
                type="button"
                className={
                  filter === value ? "btn capitalize" : "alt capitalize"
                }
                onClick={() => setFilter(value)}
              >
                {value}
              </button>
            ))}

            <input
              className="input sm:!w-44"
              type="number"
              min="1"
              max="365"
              placeholder="Find day"
              aria-label="Find day number"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            <span className="text-sm">
              Pale green = pending. Dark green = saved.
            </span>
          </div>

          {/* Savings days */}

          {days.length > 0 ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(3.5rem,1fr))] gap-2">
              {visibleDays.map((day) => (
                <button
                  key={day._id}
                  type="button"
                  disabled={busy}
                  onClick={() => setPick(day)}
                  aria-label={`Day ${day.dayNumber}, ${day.status}`}
                  className={`aspect-square cursor-pointer rounded-xl border-2 transition hover:-translate-y-0.5 focus:border-orange-400 disabled:cursor-not-allowed disabled:opacity-60 ${
                    day.status === "completed"
                      ? "border-green-700 bg-green-700 text-white"
                      : "border-gray-200 bg-green-50"
                  }`}
                >
                  <b className="block">{day.dayNumber}</b>
                  <span className="text-xs">{rs(day.amount)}</span>

                  {day.status === "completed" && (
                    <Check size={12} className="mx-auto" />
                  )}
                </button>
              ))}
            </div>
          ) : (
            <p>No savings days found.</p>
          )}

          {visibleDays.length === 0 && (
            <p className="text-sm">No days match your filters.</p>
          )}
        </>
      )}

      {/* Complete / undo confirmation */}

      {pick && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busy) {
              setPick(null);
            }
          }}
        >
          <div
            className="card w-full max-w-sm shadow-xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="saving-dialog-title"
          >
            <h2 id="saving-dialog-title" className="mb-4 text-lg font-semibold">
              {pick.status === "pending"
                ? `Have you saved ${rs(pick.amount)} for Day ${pick.dayNumber}?`
                : `Undo Day ${pick.dayNumber} savings of ${rs(pick.amount)}?`}
            </h2>

            <div className="flex gap-2">
              <button
                type="button"
                className="btn"
                autoFocus
                disabled={busy}
                onClick={toggle}
              >
                {busy
                  ? "Please wait..."
                  : pick.status === "pending"
                    ? "Confirm Savings"
                    : "Undo Savings"}
              </button>

              <button
                type="button"
                className="alt"
                disabled={busy}
                onClick={() => setPick(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// --------------------------------------------------
// History
// --------------------------------------------------

export function History() {
  const { list = [] } = useChallenges();

  const [query, setQuery] = useState({
    challengeId: "",
    day: "",
    sort: "newest",
    page: 1,
  });

  const [data, setData] = useState();
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;

    setData(undefined);
    setError("");

    // Do not send empty optional filters to the backend.
    const params = Object.fromEntries(
      Object.entries(query).filter(
        ([key, value]) => key === "page" || value !== "",
      ),
    );

    api
      .get("/history", { params })
      .then((response) => {
        if (live) setData(response.data);
      })
      .catch((error) => {
        if (live) setError(msg(error));
      });

    return () => {
      live = false;
    };
  }, [query]);

  const updateFilter = (key) => (event) => {
    setQuery((previous) => ({
      ...previous,
      [key]: event.target.value,
      page: 1,
    }));
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">Savings History</h1>

      <div className="grid gap-2 sm:grid-cols-3">
        <select
          className="input"
          value={query.challengeId}
          onChange={updateFilter("challengeId")}
        >
          <option value="">All challenges</option>

          {list.map((challenge) => (
            <option key={challenge._id} value={challenge._id}>
              {challenge.name}
            </option>
          ))}
        </select>

        <input
          className="input"
          type="number"
          min="1"
          max="365"
          placeholder="Search day number"
          aria-label="Search day number"
          value={query.day}
          onChange={updateFilter("day")}
        />

        <select
          className="input"
          value={query.sort}
          onChange={updateFilter("sort")}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="high">Highest amount</option>
          <option value="low">Lowest amount</option>
        </select>
      </div>

      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}

      {!data ? (
        <p>Loading history...</p>
      ) : !data.items.length ? (
        <p className="card">No completed days match.</p>
      ) : (
        data.items.map((day) => (
          <div
            key={day._id}
            className="card flex flex-wrap justify-between gap-2"
          >
            <b>
              Day {day.dayNumber}: {rs(day.amount)}
            </b>

            <span>{day.challengeId?.name || "Challenge"}</span>

            <span>Completed {date(day.completedAt)}</span>
          </div>
        ))
      )}

      {data && (
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="alt"
            disabled={query.page <= 1}
            onClick={() =>
              setQuery((previous) => ({
                ...previous,
                page: previous.page - 1,
              }))
            }
          >
            Previous
          </button>

          <span>
            Page {data.page} of {data.pages}
          </span>

          <button
            type="button"
            className="alt"
            disabled={query.page >= data.pages}
            onClick={() =>
              setQuery((previous) => ({
                ...previous,
                page: previous.page + 1,
              }))
            }
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

// --------------------------------------------------
// Profile
// --------------------------------------------------

export function Profile() {
  const { user, setUser } = useContext(Ctx);

  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const send = (url, onSuccess) => async (event) => {
    event.preventDefault();

    if (busy) return;

    const form = event.currentTarget;
    const formData = Object.fromEntries(new FormData(form));

    setBusy(true);
    setNote("");

    try {
      const response = await api.put(url, formData);

      onSuccess?.(response.data, form);
      setNote("Saved successfully.");
    } catch (error) {
      setNote(msg(error));
    } finally {
      setBusy(false);
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();

    if (busy) return;

    const form = event.currentTarget;
    const formData = Object.fromEntries(new FormData(form));

    if (formData.password !== formData.confirmPassword) {
      setNote("New passwords do not match.");
      return;
    }

    delete formData.confirmPassword;

    setBusy(true);
    setNote("");

    try {
      await api.put("/users/change-password", formData);

      form.reset();
      setNote("Password changed successfully. Please log in again.");
      setUser(null);
    } catch (error) {
      setNote(msg(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-extrabold">My Profile</h1>

      {note && (
        <p role="status" aria-live="polite">
          {note}
        </p>
      )}

      {/* Update profile */}

      <form
        className="card space-y-3"
        onSubmit={send("/users/profile", (data) => setUser(data))}
      >
        <p>
          {user.email}
          <br />
          Member since {date(user.createdAt)}
        </p>

        <label className="block text-sm font-medium" htmlFor="profile-name">
          Full name
        </label>

        <input
          id="profile-name"
          className="input"
          name="name"
          defaultValue={user.name}
          minLength={2}
          maxLength={60}
          required
        />

        <button className="btn" type="submit" disabled={busy}>
          Save name
        </button>
      </form>

      {/* Change password */}

      <form className="card space-y-3" onSubmit={changePassword}>
        <h2 className="font-semibold">Change Password</h2>

        <input
          className="input"
          name="current"
          type="password"
          placeholder="Current password"
          autoComplete="current-password"
          required
        />

        <input
          className="input"
          name="password"
          type="password"
          placeholder="New password"
          autoComplete="new-password"
          required
        />

        <input
          className="input"
          name="confirmPassword"
          type="password"
          placeholder="Confirm new password"
          autoComplete="new-password"
          required
        />

        <button className="btn" type="submit" disabled={busy}>
          Change password
        </button>
      </form>
    </div>
  );
}
