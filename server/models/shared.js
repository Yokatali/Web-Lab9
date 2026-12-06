export function toJSON(doc, ret) {
  ret.id = ret._id.toString();
  delete ret._id;
  delete ret.__v;
  delete ret.passwordHash;
  return ret;
}

export function isValidYear(value) {
  return (
    value === null ||
    value === undefined ||
    (Number.isInteger(value) && value <= new Date().getFullYear())
  );
}
