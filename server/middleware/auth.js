import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";
import { verifyToken } from "../token.js";

function unauthorized(res) {
  return res
    .status(401)
    .set("WWW-Authenticate", "Bearer")
    .json({ error: "Authentication required" });
}

export async function requireAuth(req, res, next) {
  const match = /^Bearer (\S+)$/.exec(req.get("Authorization") ?? "");
  if (!match) {
    return unauthorized(res);
  }
  let payload;
  try {
    payload = verifyToken(match[1]);
  } catch (err) {
    if (err instanceof jwt.JsonWebTokenError) {
      return unauthorized(res);
    }
    return next(err);
  }
  if (!mongoose.isObjectIdOrHexString(payload.sub)) {
    return unauthorized(res);
  }
  try {
    const user = await User.findById(payload.sub);
    if (!user) {
      return unauthorized(res);
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      return res
        .status(403)
        .json({ error: "You do not have permission to do this" });
    }
    next();
  };
}
