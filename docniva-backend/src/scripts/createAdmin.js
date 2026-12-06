import "dotenv/config";
import mongoose from "mongoose";
import Admin from "../models/Admin.js";
import { hashPassword, passwordChangedStamp } from "../utils/authHelpers.js";

const [emailArg, passwordArg, ...nameParts] = process.argv.slice(2);

const email = emailArg?.trim().toLowerCase();
const password = passwordArg;
const name = nameParts.join(" ").trim() || "DocNiva Admin";

const usage =
  'Usage: npm run create-admin -- you@example.com "StrongPassword123" "Your Name"';

if (!process.env.MONGO_URI) {
  console.error("MONGO_URI is not set in .env");
  process.exit(1);
}

if (!email || !/^\S+@\S+\.\S+$/.test(email) || !password) {
  console.error(usage);
  process.exit(1);
}

if (password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
  console.error("Admin password must be at least 10 characters with a letter and a number.");
  process.exit(1);
}

try {
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });

  const hashed = await hashPassword(password);
  const existing = await Admin.findOne({ email }).select("_id");

  if (existing) {
    await Admin.updateOne(
      { _id: existing._id },
      {
        $set: {
          password: hashed,
          name,
          isActive: true,
          loginAttempts: 0,
          passwordChangedAt: passwordChangedStamp(),
        },
        $unset: { lockUntil: 1 },
      }
    );
    console.log(`Admin updated: ${email} (password reset, sessions logged out)`);
  } else {
    await Admin.create({ name, email, password: hashed });
    console.log(`Admin created: ${email}`);
  }
} catch (err) {
  console.error("Failed:", err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}