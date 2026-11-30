import mongoose from "mongoose";
import { toJSON, isValidYear } from "./shared.js";

const authorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "name is required"],
      trim: true,
      minLength: [1, "name must be at least 1 character"],
      maxLength: [100, "name must be at most 100 characters"],
      unique: true,
    },
    born: {
      type: Number,
      min: [1000, "born must be 1000 or later"],
      validate: {
        validator: isValidYear,
        message: "born must be a whole year that is not in the future",
      },
    },
  },
  {
    timestamps: true,
    id: false,
    toJSON: { transform: toJSON },
  },
);

export default mongoose.model("Author", authorSchema);
