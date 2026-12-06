import express from "express";

import {
  loginAdmin,
  logoutAdmin,
  getAdminMe,
} from "../controllers/admin/adminAuthController.js";
import {
  getStats,
  listDoctors,
  updateDoctorStatus,
  listPatients,
  updatePatientStatus,
  listAppointments,
  cancelAppointmentAsAdmin,
} from "../controllers/admin/adminController.js";

import { protect, adminOnly } from "../middleware/authMiddleware.js";
import { validate } from "../middleware/validate.js";
import { loginSchema } from "../validators/authSchemas.js";
import {
  idParams,
  doctorsQuery,
  patientsQuery,
  appointmentsQuery,
  doctorActionBody,
  patientActionBody,
  adminCancelBody,
} from "../validators/adminSchemas.js";

const router = express.Router();

// ---------- PUBLIC ----------
router.post("/login", validate({ body: loginSchema }), loginAdmin);
router.post("/logout", logoutAdmin);

// ---------- SIRF LOGGED-IN ADMIN ----------
router.use(protect, adminOnly);

router.get("/me", getAdminMe);
router.get("/stats", getStats);

router.get("/doctors", validate({ query: doctorsQuery }), listDoctors);
router.patch(
  "/doctors/:id/status",
  validate({ params: idParams, body: doctorActionBody }),
  updateDoctorStatus
);

router.get("/patients", validate({ query: patientsQuery }), listPatients);
router.patch(
  "/patients/:id/status",
  validate({ params: idParams, body: patientActionBody }),
  updatePatientStatus
);

router.get("/appointments", validate({ query: appointmentsQuery }), listAppointments);
router.patch(
  "/appointments/:id/cancel",
  validate({ params: idParams, body: adminCancelBody }),
  cancelAppointmentAsAdmin
);

export default router;