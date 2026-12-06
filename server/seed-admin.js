import mongoose from "mongoose";
import User from "./models/User.js";
import { checkPassword, hashPassword } from "./password.js";

const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/readinglist";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

if (!ADMIN_EMAIL) {
  console.error("ADMIN_EMAIL is missing. Set it in server/.env.");
  process.exit(1);
}
if (!ADMIN_PASSWORD) {
  console.error("ADMIN_PASSWORD is missing. Set it in server/.env.");
  process.exit(1);
}
const passwordError = checkPassword(ADMIN_PASSWORD);
if (passwordError) {
  console.error(`ADMIN_PASSWORD is invalid: ${passwordError}`);
  process.exit(1);
}

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await User.init();
  const email = ADMIN_EMAIL.trim().toLowerCase();
  const passwordHash = await hashPassword(ADMIN_PASSWORD);
  const admin = await User.findOneAndUpdate(
    { email },
    { email, passwordHash, role: "admin" },
    { upsert: true, returnDocument: "after", runValidators: true },
  );
  console.log(`Administrator ready: ${admin.email}`);
} catch (err) {
  console.error(`Creating the administrator failed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
