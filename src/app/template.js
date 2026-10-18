// با هر تغییر مسیر دوباره mount می‌شود، پس انیمیشن ورود صفحه هر بار پخش می‌شود
export default function Template({ children }) {
  return <div className="page-enter">{children}</div>;
}
