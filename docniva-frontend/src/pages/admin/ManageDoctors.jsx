import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import Badge from "../../components/common/Badge";
import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import Pagination from "../../components/common/Pagination";
import useDebounce from "../../hooks/useDebounce";
import { api } from "../../lib/api";

const TABS = [
  ["all", "All"],
  ["pending", "Pending approval"],
  ["verified", "Verified"],
  ["blocked", "Blocked"],
];

const CONFIRM = {
  approve: "Approve this doctor? They will be able to log in and appear in search.",
  revoke:
    "Revoke verification? The doctor will lose access, disappear from search, and their upcoming appointments will be cancelled and refunded.",
  block:
    "Block this doctor? They will lose access, and their upcoming appointments will be cancelled and refunded.",
  unblock: "Unblock this doctor?",
};

const inputClass =
  "w-full rounded-xl border border-[var(--border)] bg-[var(--input-background)] px-4 py-3 text-sm text-[var(--input-text)] outline-none transition focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20";

const stateOf = (d) => {
  if (d.isBlocked) return ["danger", "Blocked"];
  if (d.isVerified) return ["confirmed", "Verified"];
  return ["pending", "Pending approval"];
};

const joined = (value) =>
  new Date(value).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

function Detail({ label, value }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-[var(--text-muted)]">{label}</p>
      <p className="mt-1 break-words text-sm font-medium text-[var(--text-primary)]">
        {value || "—"}
      </p>
    </div>
  );
}

function ManageDoctors() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const requested = searchParams.get("status");
  const status = TABS.some(([key]) => key === requested) ? requested : "all";

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search);
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);

  const [doctors, setDoctors] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    const load = async () => {
      setLoading(true);
      setError("");

      const params = new URLSearchParams({ page: String(page), limit: "20", status });
      if (debouncedSearch) params.set("search", debouncedSearch);

      const res = await api(`/api/admin/doctors?${params}`, { signal: controller.signal });
      if (res.aborted) return;

      if (res.status === 401) {
        navigate("/admin/login", { replace: true });
        return;
      }

      if (!res.ok) {
        setError(res.data.message || "Unable to load doctors.");
      } else {
        setDoctors(res.data.doctors);
        setPagination(res.data.pagination);
      }
      setLoading(false);
    };

    load();
    return () => controller.abort();
  }, [status, debouncedSearch, page, refreshKey, navigate]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const changeTab = (key) => {
    setSearchParams(key === "all" ? {} : { status: key });
    setPage(1);
    setNotice("");
  };

  const act = async (doctor, action) => {
    if (busyId) return;
    if (!window.confirm(`${doctor.name}\n\n${CONFIRM[action]}`)) return;

    setBusyId(doctor._id);
    setError("");
    setNotice("");

    const res = await api(`/api/admin/doctors/${doctor._id}/status`, {
      method: "PATCH",
      body: { action },
    });

    setBusyId(null);

    if (res.status === 401) {
      navigate("/admin/login", { replace: true });
      return;
    }

    if (!res.ok) {
      setError(res.data.message || "Action failed.");
      return;
    }

    setNotice(res.data.message);
    setRefreshKey((key) => key + 1);
  };

  return (
    <main className="px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6">
          <p className="font-semibold text-[var(--primary)]">Admin</p>
          <h1 className="mt-2 text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
            Manage Doctors
          </h1>
          <p className="mt-2 text-[var(--text-secondary)]">
            Approve new doctors and manage existing accounts.
          </p>
        </div>

        <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1">
            {TABS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => changeTab(key)}
                className={`whitespace-nowrap rounded-full border px-4 py-2 text-sm font-medium transition ${
                  status === key
                    ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                    : "border-[var(--border)] bg-[var(--card)] text-[var(--text-secondary)] hover:border-[var(--primary)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name, email, city, registration no."
            aria-label="Search doctors"
            className={`${inputClass} lg:max-w-sm`}
          />
        </div>

        {error && (
          <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {error}
          </div>
        )}

        {notice && (
          <div role="status" className="mb-5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-700">
            {notice}
          </div>
        )}

        {loading ? (
          <Card className="p-8 text-center">
            <p className="text-[var(--text-secondary)]">Loading doctors...</p>
          </Card>
        ) : doctors.length === 0 ? (
          <Card className="p-10 text-center">
            <div className="text-4xl">🩺</div>
            <p className="mt-3 text-sm text-[var(--text-secondary)]">No doctors found.</p>
          </Card>
        ) : (
          <div className="space-y-4">
            {doctors.map((doctor) => {
              const [badge, label] = stateOf(doctor);
              const busy = busyId === doctor._id;

              return (
                <Card key={doctor._id} className="p-5 sm:p-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h2 className="text-lg font-bold text-[var(--text-primary)]">{doctor.name}</h2>
                      <p className="mt-1 text-sm text-[var(--primary)]">
                        {doctor.specialization} · {doctor.qualification}
                      </p>
                    </div>
                    <Badge status={badge}>{label}</Badge>
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Detail label="Email" value={doctor.email} />
                    <Detail label="Phone" value={doctor.phone} />
                    <Detail label="Registration no." value={doctor.registrationNumber} />
                    <Detail label="City" value={doctor.city} />
                    <Detail label="Experience" value={`${doctor.experience} years`} />
                    <Detail label="Fee" value={`₹${doctor.consultationFee}`} />
                    <Detail label="Age / Gender" value={`${doctor.age ?? "—"} / ${doctor.gender || "—"}`} />
                    <Detail label="Registered" value={joined(doctor.createdAt)} />
                  </div>

                  <div className="mt-5 flex flex-col gap-3 border-t border-[var(--border)] pt-5 sm:flex-row sm:justify-end">
                    {!doctor.isVerified && !doctor.isBlocked && (
                      <Button disabled={busy} onClick={() => act(doctor, "approve")}>
                        {busy ? "Working..." : "Approve"}
                      </Button>
                    )}

                    {doctor.isVerified && !doctor.isBlocked && (
                      <Button variant="outline" disabled={busy} onClick={() => act(doctor, "revoke")}>
                        Revoke verification
                      </Button>
                    )}

                    {doctor.isBlocked ? (
                      <Button disabled={busy} onClick={() => act(doctor, "unblock")}>
                        {busy ? "Working..." : "Unblock"}
                      </Button>
                    ) : (
                      <Button variant="outline" disabled={busy} onClick={() => act(doctor, "block")}>
                        Block
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        <Pagination page={page} pages={pagination?.pages} onChange={setPage} />
      </div>
    </main>
  );
}

export default ManageDoctors;