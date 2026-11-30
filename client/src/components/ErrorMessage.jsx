export default function ErrorMessage({ error, className = "error" }) {
  if (!error) {
    return null;
  }
  const details = error.details ?? [];
  return (
    <div className={className}>
      <p>{error.message}</p>
      {details.length > 0 && (
        <ul>
          {details.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
