import MemberSearchForm from "./MemberSearchForm";

export default function SearchPage() {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-[var(--surface-muted)] p-6"
      dir="rtl"
    >
      <div className="w-full max-w-md rounded-3xl border border-[var(--border-soft)] bg-[var(--surface)] p-7 shadow-sm sm:p-8">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)] shadow-sm">
            <span className="text-xl">⌕</span>
          </div>

          <h1 className="text-xl font-black text-[var(--foreground)]">
            جستجوی شاگرد
          </h1>

          <p className="mt-2 text-xs leading-6 font-medium text-[var(--text-muted)]">
            نام، کد ملی یا شناسه شاگرد را وارد کنید.
          </p>
        </div>

        <MemberSearchForm />
      </div>
    </div>
  );
}
