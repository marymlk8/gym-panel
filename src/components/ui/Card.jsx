export default function Card({ children, className = "", padding = "p-5", as: Tag = "section" }) {
  return <Tag className={`ui-card ${padding} ${className}`}>{children}</Tag>;
}
