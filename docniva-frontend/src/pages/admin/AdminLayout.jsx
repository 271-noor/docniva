import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";

import Button from "../../components/common/Button";
import Card from "../../components/common/Card";
import { api } from "../../lib/api";

const links = [
  ["/admin/dashboard", "Dashboard"],
  ["/admin/doctors", "Doctors"],
  ["/admin/patients", "Patients"],
  ["/admin/appointments", "Appointments"],
];

function AdminLayout() {
  const navigate = useNavigate();

  const [admin, setAdmin] = useState(null);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const check = async () => {
      setChecking(true);
      setError("");

      const res = await api("/api/admin/me", { signal: controller.signal });
      if (res.aborted) return;

      if (res.status === 401 || res.status === 403) {
        navigate("/admin/login", { replace: true });
        return;
      }

      if (!res.ok) {
        setError(res.data.message || "Unable to reach the server.");
      } else {
        setAdmin(res.data.admin);
      }
      setChecking(false);
    };

    check();
    return () => controller.abort();
  }, [navigate, retryKey]);

  const handleLogout = async () => {
    await api("/api/admin/logout", { method: "POST" });
    navigate("/admin/login", { replace: true });
  };

  if (checking) {
    return (
      <main className="min-h-[calc(100vh-72px)] bg-[var(--soft-background)] px-4 py-10">
        <div className="mx-auto max-w-md">
          <Card className="p-8 text-center">
            <p className="text-[var(--text-secondary)]">Checking your session...</p>
          </Card>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-[calc(100vh-72px)] bg-[var(--soft-background)] px-4 py-10">
        <div className="mx-auto max-w-md">
          <Card className="p-8 text-center">
            <p className="text-sm text-red-600">{error}</p>
            <Button className="mt-4" onClick={() => setRetryKey((key) => key + 1)}>
              Try Again
            </Button>
          </Card>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-[calc(100vh-72px)] bg-[var(--soft-background)]">
      <div className="border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <nav className="-mx-1 flex gap-1 overflow-x-auto px-1" aria-label="Admin">
            {links.map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition ${
                    isActive
                      ? "bg-[var(--primary)] text-white"
                      : "text-[var(--text-secondary)] hover:bg-[var(--primary-light)] hover:text-[var(--primary)]"
                  }`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center justify-between gap-3 lg:justify-end">
            <span className="truncate text-sm text-[var(--text-secondary)]">
              {admin?.name || admin?.email}
            </span>
            <Button variant="outline" size="sm" onClick={handleLogout}>
              Logout
            </Button>
          </div>
        </div>
      </div>

      <Outlet />
    </div>
  );
}

export default AdminLayout;