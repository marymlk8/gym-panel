import MemberSearchForm from "./MemberSearchForm";

export default function SearchPage() {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-[var(--surface-muted)] p-6"
      dir="rtl"
    >
      <div className="ui-card w-full max-w-md p-7 sm:p-8">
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
