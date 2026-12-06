import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";

import Home from "../pages/public/Home";
import RoleSelection from "../pages/public/RoleSelection";
import NotFound from "../pages/public/NotFound";

import PatientLogin from "../pages/patient/PatientLogin";
import PatientForgotPassword from "../pages/patient/PatientForgotPassword";
import PatientResetPassword from "../pages/patient/PatientResetPassword";
import PatientDashboard from "../pages/patient/PatientDashboard";
import FindDoctor from "../pages/patient/FindDoctor";
import PatientDoctorProfile from "../pages/patient/DoctorProfile";
import BookAppointment from "../pages/patient/BookAppointment";
import AppointmentConfirmed from "../pages/patient/AppointmentConfirmed";
import PatientAppointments from "../pages/patient/PatientAppointment";
import PatientProfile from "../pages/patient/PatientProfile";

import DoctorLogin from "../pages/doctor/DoctorLogin";
import DoctorForgotPassword from "../pages/doctor/DoctorForgotPassword";
import DoctorDashboard from "../pages/doctor/DoctorDashboard";
import DoctorProfile from "../pages/doctor/DoctorProfile";
import DoctorSchedule from "../pages/doctor/DoctorSchedule";
import DoctorAppointments from "../pages/doctor/DoctorAppointment";

import AdminLogin from "../pages/admin/AdminLogin";
import AdminLayout from "../pages/admin/AdminLayout";
import AdminDashboard from "../pages/admin/AdminDashboard";
import ManageDoctors from "../pages/admin/ManageDoctors";
import ManagePatients from "../pages/admin/ManagePatients";
import ManageAppointments from "../pages/admin/ManageAppointments";

function AppRoutes() {
  return (
    <Routes>
      {/* ================= PUBLIC ================= */}
      <Route path="/" element={<Home />} />
      <Route path="/role" element={<RoleSelection />} />

      {/* ================= PATIENT ================= */}
      <Route path="/patient/login" element={<PatientLogin />} />
      <Route
        path="/patient/register"
        element={<Navigate to="/patient/login?signup=1" replace />}
      />
      <Route path="/patient/forgot-password" element={<PatientForgotPassword />} />
      <Route path="/patient/reset-password" element={<PatientResetPassword />} />
      <Route path="/patient/dashboard" element={<PatientDashboard />} />
      <Route path="/patient/profile" element={<PatientProfile />} />
      <Route path="/patient/find-doctor" element={<FindDoctor />} />
      <Route path="/patient/doctor/:id" element={<PatientDoctorProfile />} />
      <Route path="/patient/book/:id" element={<BookAppointment />} />
      <Route path="/patient/appointment-confirmed" element={<AppointmentConfirmed />} />
      <Route path="/patient/appointments" element={<PatientAppointments />} />

      {/* ================= DOCTOR ================= */}
      <Route path="/doctor/login" element={<DoctorLogin />} />
      <Route
        path="/doctor/register"
        element={<Navigate to="/doctor/login?signup=1" replace />}
      />
      <Route path="/doctor/forgot-password" element={<DoctorForgotPassword />} />
      <Route path="/doctor/dashboard" element={<DoctorDashboard />} />
      <Route path="/doctor/profile" element={<DoctorProfile />} />
      <Route path="/doctor/schedule" element={<DoctorSchedule />} />
      <Route path="/doctor/appointments" element={<DoctorAppointments />} />

      {/* ================= ADMIN ================= */}
      <Route path="/admin/login" element={<AdminLogin />} />

      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboard />} />
        <Route path="doctors" element={<ManageDoctors />} />
        <Route path="patients" element={<ManagePatients />} />
        <Route path="appointments" element={<ManageAppointments />} />
      </Route>

      {/* ================= 404 ================= */}
      <Route path="/404" element={<NotFound />} />
      <Route path="*" element={<Navigate to="/404" replace />} />
    </Routes>
  );
}

export default AppRoutes;