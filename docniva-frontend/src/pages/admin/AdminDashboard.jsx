import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import Card from "../../components/common/Card";
import { api } from "../../lib/api";

const rupees = (paise) => `₹${(paise / 100).toLocaleString("en-IN")}`;

const when = (value) =>
  new Date(value).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

const ACTION_LABELS = {
  "doctor.approve": "approved doctor",
  "doctor.revoke": "revoked doctor",
  "doctor.block": "blocked doctor",
  "doctor.unblock": "unblocked doctor",
  "patient.block": "blocked patient",
  "patient.unblock": "unblocked patient",
  "appointment.cancel": "cancelled appointment",
};

function StatCard({ label, value, to, highlight }) {
  const body = (
    <Card className="h-full p-5">
      <p className="text-sm text-[var(--text-secondary)]">{label}</p>
      <p
        className={`mt-2 text-3xl font-bold ${
          highlight ? "text-[var(--primary)]" : "text-[var(--text-primary)]"
        }`}
      >
        {value}
      </p>
    </Card>
  );

  return to ? (
    <Link to={to} className="block">
      {body}
    </Link>
  ) : (
    body
  );
}

function AdminDashboard() {
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    const load = async () => {
      const res = await api("/api/admin/stats", { signal: controller.signal });
      if (res.aborted) return;

      if (res.status === 401) {
        navigate("/admin/login", { replace: true });
        return;
      }

      if (!res.ok) setError(res.data.message || "Unable to load dashboard.");
      else setData(res.data);
      setLoading(false);
    };

    load();
    return () => controller.abort();
  }, [navigate]);

  if (loading) {
    return (
      <main className="px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <Card className="p-8 text-center">
            <p className="text-[var(--text-secondary)]">Loading dashboard...</p>
          </Card>
        </div>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {error || "Unable to load dashboard."}
          </div>
        </div>
      </main>
    );
  }

  const { stats, recentActivity } = data;
  const byStatus = stats.appointments.byStatus || {};

  const apptCards = [
    ["Pending", byStatus.pending || 0],
    ["Confirmed", byStatus.confirmed || 0],
    ["Completed", byStatus.completed || 0],
    ["Cancelled", byStatus.cancelled || 0],
    ["Rejected", byStatus.rejected || 0],
  ];

  return (
    <main className="px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8">
          <p className="font-semibold text-[var(--primary)]">Admin</p>
          <h1 className="mt-2 text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
            Dashboard
          </h1>
        </div>

        {stats.doctors.pending > 0 && (
          <Link
            to="/admin/doctors?status=pending"
            className="mb-6 flex flex-col gap-1 rounded-xl border border-[var(--border)] bg-[var(--primary-light)] p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="text-sm font-medium text-[var(--text-primary)]">
              {stats.doctors.pending} doctor{stats.doctors.pending > 1 ? "s are" : " is"} waiting for approval
            </span>
            <span className="text-sm font-semibold text-[var(--primary)]">Review now →</span>
          </Link>
        )}

        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--text-muted)]">
          People
        </h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Pending doctors" value={stats.doctors.pending} to="/admin/doctors?status=pending" highlight />
          <StatCard label="Verified doctors" value={stats.doctors.verified} to="/admin/doctors?status=verified" />
          <StatCard label="Blocked doctors" value={stats.doctors.blocked} to="/admin/doctors?status=blocked" />
          <StatCard label="Patients" value={stats.patients.total} to="/admin/patients" />
        </div>

        <h2 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-wide text-[var(--text-muted)]">
          Appointments
        </h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
          <StatCard label="Today (paid)" value={stats.todayAppointments} to="/admin/appointments" highlight />
          {apptCards.map(([label, value]) => (
            <StatCard key={label} label={label} value={value} to={`/admin/appointments?status=${label.toLowerCase()}`} />
          ))}
        </div>

        <h2 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-wide text-[var(--text-muted)]">
          Payments
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Received (active)" value={rupees(stats.money.paid)} />
          <StatCard label="Refund in progress" value={rupees(stats.money.refundPending)} />
          <StatCard label="Refunded" value={rupees(stats.money.refunded)} />
        </div>

        <Card className="mt-8 p-6">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">Recent Activity</h2>

          {recentActivity.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--text-secondary)]">
              Admin actions will appear here.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[var(--border)]">
              {recentActivity.map((item) => (
                <li key={item._id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-[var(--text-primary)]">
                    <span className="font-medium">{item.admin?.name || "Admin"}</span>{" "}
                    {ACTION_LABELS[item.action] || item.action}{" "}
                    <span className="font-medium">{item.targetLabel}</span>
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">{when(item.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </main>
  );
}

export default AdminDashboard;