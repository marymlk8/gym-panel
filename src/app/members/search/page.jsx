
import MemberSearchForm from "./MemberSearchForm";

export default function SearchPage() {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-surface-muted p-6"
      dir="rtl"
    >
      <div className="w-full max-w-md rounded-[28px] border border-border bg-surface p-7 shadow-sm sm:p-8">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-800">
            <span className="text-xl">⌕</span>
          </div>

          <h1 className="text-xl font-bold text-foreground">
            جستجوی شاگرد
          </h1>

          <p className="mt-2 text-xs leading-6 text-muted-foreground">
            نام، کد ملی یا شناسه شاگرد را وارد کنید.
          </p>
        </div>

        <MemberSearchForm />
      </div>
    </div>
  );
}
