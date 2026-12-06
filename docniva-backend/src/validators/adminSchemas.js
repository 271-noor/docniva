import { z } from "zod";
import { objectId } from "../middleware/validate.js";
import { isValidDateString } from "../utils/dateTime.js";

const page = z.coerce.number().int().min(1).default(1);
const limit = z.coerce.number().int().min(1).max(50).default(20);
const search = z.string().trim().max(80).optional();

export const idParams = z.object({ id: objectId });

export const doctorsQuery = z.object({
  page,
  limit,
  search,
  status: z.enum(["all", "pending", "verified", "blocked"]).default("all"),
});

export const patientsQuery = z.object({
  page,
  limit,
  search,
  status: z.enum(["all", "active", "blocked"]).default("all"),
});

export const appointmentsQuery = z.object({
  page,
  limit,
  status: z
    .enum(["pending", "confirmed", "rejected", "cancelled", "completed", "no-show"])
    .optional(),
  paymentStatus: z
    .enum(["pending", "paid", "failed", "refund_pending", "refunded"])
    .optional(),
  date: z
    .string()
    .refine(isValidDateString, "Date must be a valid YYYY-MM-DD date")
    .optional(),
});

export const doctorActionBody = z.object({
  action: z.enum(["approve", "revoke", "block", "unblock"], {
    error: "Invalid action",
  }),
});

export const patientActionBody = z.object({
  action: z.enum(["block", "unblock"], { error: "Invalid action" }),
});

export const adminCancelBody = z.object({
  reason: z.string().trim().max(300, "Reason is too long").optional(),
});