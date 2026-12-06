import bcrypt from "bcryptjs";
import Admin from "../../models/Admin.js";
import {
  fakePasswordCheck,
  isLocked,
  recordFailedLogin,
  clearLoginFailures,
} from "../../utils/authHelpers.js";
import { issueAuthCookie, clearAuthCookie } from "../../utils/tokens.js";

const publicAdmin = (a) => ({ id: a._id, name: a.name, email: a.email });

// POST /api/admin/login
// Admin ka session sirf cookie me rehta hai (token response me nahi bhejte), 1 din ka.
export const loginAdmin = async (req, res) => {
  const { email, password } = req.validated.body;

  const admin = await Admin.findOne({ email }).select(
    "+password +loginAttempts +lockUntil"
  );

  if (!admin) {
    await fakePasswordCheck(password);
    return res
      .status(401)
      .json({ success: false, message: "Invalid email or password" });
  }

  if (isLocked(admin)) {
    return res.status(429).json({
      success: false,
      message: "Too many failed attempts. Please try again in 15 minutes.",
    });
  }

  const valid = await bcrypt.compare(password, admin.password);

  if (!valid) {
    await recordFailedLogin(Admin, admin);
    return res
      .status(401)
      .json({ success: false, message: "Invalid email or password" });
  }

  if (!admin.isActive) {
    return res
      .status(403)
      .json({ success: false, message: "This admin account is disabled" });
  }

  await clearLoginFailures(Admin, admin);

  issueAuthCookie(res, { id: admin._id, role: "admin" }, false);

  return res.status(200).json({
    success: true,
    message: "Login successful",
    admin: publicAdmin(admin),
  });
};

// POST /api/admin/logout
export const logoutAdmin = (req, res) => {
  clearAuthCookie(res);
  return res.status(200).json({ success: true, message: "Logged out" });
};

// GET /api/admin/me
export const getAdminMe = async (req, res) => {
  const admin = await Admin.findById(req.user.id).lean();

  if (!admin) {
    return res
      .status(401)
      .json({ success: false, message: "Account not available" });
  }

  return res.status(200).json({ success: true, admin: publicAdmin(admin) });
};