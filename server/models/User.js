import mongoose from "mongoose";
import { toJSON } from "./shared.js";

export const ROLES = ["user", "admin"];

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, "email is required"],
      trim: true,
      lowercase: true,
      maxLength: [254, "email must be at most 254 characters"],
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "email must be a valid email address",
      ],
      unique: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: ROLES,
        message: `role must be one of: ${ROLES.join(", ")}`,
      },
      default: "user",
    },
  },
  {
    timestamps: true,
    id: false,
    toJSON: { transform: toJSON },
  },
);

export default mongoose.model("User", userSchema);
