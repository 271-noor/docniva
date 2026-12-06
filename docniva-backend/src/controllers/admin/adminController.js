import mongoose from "mongoose";
import Doctor from "../../models/Doctor.js";
import Patient from "../../models/Patient.js";
import Appointment from "../../models/Appointment.js";
import AuditLog from "../../models/AuditLog.js";
import { refundAppointment } from "../../services/paymentService.js";
import { todayIST } from "../../utils/dateTime.js";
import {
  sendMailInBackground,
  getClientUrl,
  emailTemplate,
} from "../../utils/mailer.js";

const ACTIVE = ["pending", "confirmed"];
const APPT_PEOPLE = {
  patient: "name email phone",
  doctor: "name specialization city",
};

const fail = (res, code, message) =>
  res.status(code).json({ success: false, message });

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const pagination = (page, limit, total) => ({
  page,
  limit,
  total,
  pages: Math.max(1, Math.ceil(total / limit)),
});

// Audit log fail ho to bhi admin ka kaam rukna nahi chahiye
const audit = (adminId, action, targetType, targetId, label, note) =>
  AuditLog.create({
    admin: adminId,
    action,
    targetType,
    targetId,
    targetLabel: label,
    note,
  }).catch((err) => console.error("Audit log failed:", err.message));

// Aane wali active appointments cancel. Paid wali ka refund maintenance job karta hai.
const cancelUpcoming = async (owner, reason) => {
  const result = await Appointment.updateMany(
    {
      ...owner,
      date: mongoose.trusted({ $gte: todayIST() }),
      status: mongoose.trusted({ $in: ACTIVE }),
    },
    {
      $set: {
        status: "cancelled",
        cancelledBy: "admin",
        cancelledAt: new Date(),
        cancelReason: reason,
      },
      $unset: { expiresAt: 1 },
    }
  );
  return result.modifiedCount;
};

// ---------------------------------------------------------------
// GET /api/admin/stats
// ---------------------------------------------------------------
export const getStats = async (req, res) => {
  const [doctorAgg, patientAgg, apptAgg, moneyAgg, todayCount, recent] =
    await Promise.all([
      Doctor.aggregate([
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            blocked: {
              $sum: { $cond: [{ $eq: ["$isBlocked", true] }, 1, 0] },
            },
            verified: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ["$isVerified", true] },
                      { $ne: ["$isBlocked", true] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            pending: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $ne: ["$isVerified", true] },
                      { $ne: ["$isBlocked", true] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),

      Patient.aggregate([
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            blocked: {
              $sum: { $cond: [{ $eq: ["$isBlocked", true] }, 1, 0] },
            },
          },
        },
      ]),

      Appointment.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),

      Appointment.aggregate([
        {
          $match: {
            paymentStatus: { $in: ["paid", "refund_pending", "refunded"] },
          },
        },
        { $group: { _id: "$paymentStatus", total: { $sum: "$amount" } } },
      ]),

      Appointment.countDocuments({
        date: todayIST(),
        status: mongoose.trusted({ $in: ACTIVE }),
        paymentStatus: "paid",
      }),

      AuditLog.find()
        .sort({ createdAt: -1 })
        .limit(8)
        .populate("admin", "name")
        .lean(),
    ]);

  const d = doctorAgg[0] || {};
  const p = patientAgg[0] || {};
  const byStatus = Object.fromEntries(apptAgg.map((a) => [a._id, a.count]));
  const money = Object.fromEntries(moneyAgg.map((m) => [m._id, m.total]));

  return res.status(200).json({
    success: true,
    stats: {
      doctors: {
        total: d.total || 0,
        verified: d.verified || 0,
        pending: d.pending || 0,
        blocked: d.blocked || 0,
      },
      patients: { total: p.total || 0, blocked: p.blocked || 0 },
      appointments: {
        total: apptAgg.reduce((sum, a) => sum + a.count, 0),
        byStatus,
      },
      todayAppointments: todayCount,
      // Paise me
      money: {
        paid: money.paid || 0,
        refundPending: money.refund_pending || 0,
        refunded: money.refunded || 0,
      },
    },
    recentActivity: recent,
  });
};

// ---------------------------------------------------------------
// DOCTORS
// ---------------------------------------------------------------
const DOCTOR_FIELDS =
  "name email phone registrationNumber qualification specialization experience consultationFee city gender age isVerified isBlocked createdAt";

// GET /api/admin/doctors
export const listDoctors = async (req, res) => {
  const { page, limit, search, status } = req.validated.query;

  const filter = {};

  if (status === "pending") {
    filter.isVerified = mongoose.trusted({ $ne: true });
    filter.isBlocked = mongoose.trusted({ $ne: true });
  } else if (status === "verified") {
    filter.isVerified = true;
    filter.isBlocked = mongoose.trusted({ $ne: true });
  } else if (status === "blocked") {
    filter.isBlocked = true;
  }

  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");
    filter.$or = [
      { name: regex },
      { email: regex },
      { city: regex },
      { specialization: regex },
      { registrationNumber: regex },
    ];
  }

  const [doctors, total] = await Promise.all([
    Doctor.find(filter)
      .select(DOCTOR_FIELDS)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Doctor.countDocuments(filter),
  ]);

  return res
    .status(200)
    .json({ success: true, doctors, pagination: pagination(page, limit, total) });
};

// PATCH /api/admin/doctors/:id/status   body: { action }
export const updateDoctorStatus = async (req, res) => {
  const { id } = req.validated.params;
  const { action } = req.validated.body;

  const doctor = await Doctor.findById(id).select("name email isVerified isBlocked");
  if (!doctor) return fail(res, 404, "Doctor not found");

  const rules = {
    approve: [!doctor.isVerified, { isVerified: true }, "Doctor is already verified"],
    revoke: [doctor.isVerified, { isVerified: false }, "Doctor is not verified"],
    block: [!doctor.isBlocked, { isBlocked: true }, "Doctor is already blocked"],
    unblock: [doctor.isBlocked, { isBlocked: false }, "Doctor is not blocked"],
  };

  const [allowed, changes, conflictMessage] = rules[action];
  if (!allowed) return fail(res, 409, conflictMessage);

  await Doctor.updateOne({ _id: doctor._id }, { $set: changes });

  let cancelled = 0;
  if (action === "block" || action === "revoke") {
    cancelled = await cancelUpcoming(
      { doctor: doctor._id },
      action === "block"
        ? "Doctor account was suspended"
        : "Doctor verification was withdrawn"
    );
  }

  if (action === "approve") {
    sendMailInBackground({
      to: doctor.email,
      subject: "Your DocNiva account is approved",
      html: emailTemplate({
        title: "You're approved!",
        intro: `Hi ${doctor.name}, our team has verified your account. You can now log in, set your schedule and start receiving appointments.`,
        buttonText: "Log in",
        link: `${getClientUrl()}/doctor/login`,
        footer: "If you did not register on DocNiva, please ignore this email.",
      }),
    });
  }

  audit(
    req.user.id,
    `doctor.${action}`,
    "doctor",
    doctor._id,
    doctor.name,
    cancelled ? `${cancelled} upcoming appointment(s) cancelled` : undefined
  );

  const messages = {
    approve: "Doctor approved",
    revoke: "Verification revoked",
    block: "Doctor blocked",
    unblock: "Doctor unblocked",
  };

  return res.status(200).json({
    success: true,
    message: cancelled
      ? `${messages[action]}. ${cancelled} upcoming appointment(s) cancelled and will be refunded.`
      : messages[action],
    cancelledAppointments: cancelled,
  });
};

// ---------------------------------------------------------------
// PATIENTS
// ---------------------------------------------------------------
const PATIENT_FIELDS =
  "name email phone age gender city isBlocked isEmailVerified createdAt";

// GET /api/admin/patients
export const listPatients = async (req, res) => {
  const { page, limit, search, status } = req.validated.query;

  const filter = {};

  if (status === "blocked") filter.isBlocked = true;
  if (status === "active") filter.isBlocked = mongoose.trusted({ $ne: true });

  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }, { city: regex }];
  }

  const [patients, total] = await Promise.all([
    Patient.find(filter)
      .select(PATIENT_FIELDS)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Patient.countDocuments(filter),
  ]);

  return res
    .status(200)
    .json({ success: true, patients, pagination: pagination(page, limit, total) });
};

// PATCH /api/admin/patients/:id/status   body: { action }
export const updatePatientStatus = async (req, res) => {
  const { id } = req.validated.params;
  const { action } = req.validated.body;

  const patient = await Patient.findById(id).select("name isBlocked");
  if (!patient) return fail(res, 404, "Patient not found");

  if (action === "block" && patient.isBlocked) {
    return fail(res, 409, "Patient is already blocked");
  }
  if (action === "unblock" && !patient.isBlocked) {
    return fail(res, 409, "Patient is not blocked");
  }

  await Patient.updateOne(
    { _id: patient._id },
    { $set: { isBlocked: action === "block" } }
  );

  let cancelled = 0;
  if (action === "block") {
    cancelled = await cancelUpcoming(
      { patient: patient._id },
      "Patient account was suspended"
    );
  }

  audit(
    req.user.id,
    `patient.${action}`,
    "patient",
    patient._id,
    patient.name,
    cancelled ? `${cancelled} upcoming appointment(s) cancelled` : undefined
  );

  return res.status(200).json({
    success: true,
    message:
      action === "block"
        ? cancelled
          ? `Patient blocked. ${cancelled} upcoming appointment(s) cancelled and will be refunded.`
          : "Patient blocked"
        : "Patient unblocked",
    cancelledAppointments: cancelled,
  });
};

// ---------------------------------------------------------------
// APPOINTMENTS
// ---------------------------------------------------------------

// GET /api/admin/appointments
export const listAppointments = async (req, res) => {
  const { page, limit, status, paymentStatus, date } = req.validated.query;

  const filter = {};
  if (status) filter.status = status;
  if (paymentStatus) filter.paymentStatus = paymentStatus;
  if (date) filter.date = date;

  const [appointments, total] = await Promise.all([
    Appointment.find(filter)
      .populate("patient", APPT_PEOPLE.patient)
      .populate("doctor", APPT_PEOPLE.doctor)
      .sort({ date: -1, selectedTime: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Appointment.countDocuments(filter),
  ]);

  return res.status(200).json({
    success: true,
    appointments,
    pagination: pagination(page, limit, total),
  });
};

// PATCH /api/admin/appointments/:id/cancel   body: { reason? }
export const cancelAppointmentAsAdmin = async (req, res) => {
  const { id } = req.validated.params;
  const { reason } = req.validated.body;

  const updated = await Appointment.findOneAndUpdate(
    { _id: id, status: mongoose.trusted({ $in: ACTIVE }) },
    {
      $set: {
        status: "cancelled",
        cancelledBy: "admin",
        cancelledAt: new Date(),
        cancelReason: reason || "Cancelled by admin",
      },
      $unset: { expiresAt: 1 },
    },
    { new: true }
  )
    .populate("patient", APPT_PEOPLE.patient)
    .populate("doctor", APPT_PEOPLE.doctor);

  if (!updated) {
    const exists = await Appointment.exists({ _id: id });
    return exists
      ? fail(res, 409, "Only pending or confirmed appointments can be cancelled")
      : fail(res, 404, "Appointment not found");
  }

  const wasPaid = updated.paymentStatus === "paid";

  if (wasPaid) {
    refundAppointment(updated._id, "Cancelled by admin").catch((err) =>
      console.error("Refund trigger failed:", err.message)
    );
  }

  audit(
    req.user.id,
    "appointment.cancel",
    "appointment",
    updated._id,
    `${updated.patient?.name || "Patient"} with ${updated.doctor?.name || "Doctor"} on ${updated.date}`,
    reason
  );

  return res.status(200).json({
    success: true,
    message: wasPaid
      ? "Appointment cancelled. The payment is being refunded."
      : "Appointment cancelled",
    appointment: updated,
  });
};