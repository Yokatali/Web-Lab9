import bcrypt from "bcrypt";

const BCRYPT_COST = 12;

export function checkPassword(password) {
  if (password.length < 8) {
    return "password must be at least 8 characters";
  }
  if (Buffer.byteLength(password, "utf8") > 72) {
    return "password must be at most 72 bytes";
  }
  return null;
}

export function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_COST);
}
