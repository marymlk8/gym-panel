export default function Footer() {
  return (
    <footer dir="rtl" className="mt-10 border-t border-[var(--border)] bg-[var(--surface)]/80 px-4 py-4 text-center text-xs font-medium text-[var(--text-muted)]">
      <p>© {new Date().getFullYear()} پنل مدیریت باشگاه</p>
    </footer>
  );
}
