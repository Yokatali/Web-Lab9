import mongoose from "mongoose";
import { toJSON, isValidYear } from "./shared.js";

export const GENRES = [
  "fiction",
  "non-fiction",
  "science",
  "history",
  "fantasy",
  "other",
];

const bookSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "owner is required"],
    },
    title: {
      type: String,
      required: [true, "title is required"],
      trim: true,
      minLength: [1, "title must be at least 1 character"],
      maxLength: [100, "title must be at most 100 characters"],
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Author",
      required: [true, "author is required"],
    },
    year: {
      type: Number,
      required: [true, "year is required"],
      min: [1000, "year must be 1000 or later"],
      validate: {
        validator: isValidYear,
        message: "year must be a whole year that is not in the future",
      },
    },
    genre: {
      type: String,
      enum: {
        values: GENRES,
        message: `genre must be one of: ${GENRES.join(", ")}`,
      },
      default: "other",
    },
    read: {
      type: Boolean,
      default: false,
    },
    rating: {
      type: Number,
      default: null,
      min: [1, "rating must be from 1 to 5"],
      max: [5, "rating must be from 1 to 5"],
      validate: [
        {
          validator: (value) => value === null || Number.isInteger(value),
          message: "rating must be a whole number",
        },
        {
          validator: function (value) {
            return value === null || this.read === true;
          },
          message: "rating is allowed only when read is true",
        },
      ],
    },
    tags: {
      type: [
        {
          type: String,
          trim: true,
          lowercase: true,
          minLength: [1, "each tag must be at least 1 character"],
          maxLength: [20, "each tag must be at most 20 characters"],
        },
      ],
      validate: {
        validator: (tags) => tags.length <= 5,
        message: "a book can have at most 5 tags",
      },
    },
  },
  {
    timestamps: true,
    id: false,
    toJSON: { transform: toJSON },
  },
);

bookSchema.index(
  { owner: 1, title: 1, author: 1 },
  { unique: true, collation: { locale: "en", strength: 2 } },
);

export default mongoose.model("Book", bookSchema);
