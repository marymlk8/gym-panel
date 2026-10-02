export default function Footer() {
  return (
    <footer
      dir="rtl"
      style={{
        backgroundColor: "var(--surface)",
        borderColor: "var(--border-soft)",
      }}
      className="mt-12 border-t px-4 py-6 text-center text-[11px] font-medium text-[var(--text-muted)]"
    >
      <p>تمامی حقوق محفوظ است © {new Date().getFullYear()} · پنل مدیریت باشگاه</p>
    </footer>
  );
}
