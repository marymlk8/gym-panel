export default function Card({ children, className = "", padding = "p-5 sm:p-7" }) {
  return (
    <section className={`ui-card ${padding} ${className}`}>
      {children}
    </section>
  );
}
