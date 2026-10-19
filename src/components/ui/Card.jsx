export default function Card({
  children,
  className = "",
  padding = "p-5",
  as: Tag = "section",
  interactive = false,
}) {
  return (
    <Tag className={`ui-card ${interactive ? "ui-card-interactive" : ""} ${padding} ${className}`}>
      {children}
    </Tag>
  );
}
