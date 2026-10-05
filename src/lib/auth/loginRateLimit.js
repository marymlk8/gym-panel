// محدودیت تلاش ناموفق ورود (in-memory).
//
// فرض: برنامه روی یک پروسه‌ی Node اجرا می‌شود (سرور داخلی باشگاه). اگر چند instance
// دارید، شمارنده بین آن‌ها مشترک نیست و باید به Redis/DB منتقل شود. با ری‌استارت سرور صفر می‌شود.
//
// سه شمارنده‌ی مستقل:
//  • ip + username  → جلوی حدس رمز یک حساب از یک مبدأ
//  • username       → جلوی حدس رمز توزیع‌شده (IPهای جعلی/متفاوت) روی یک حساب
//  • ip             → جلوی امتحان کردن چندین نام کاربری از یک مبدأ
// تلاش موفق فقط شمارنده‌ی ip+username را پاک می‌کند، نه شمارنده‌ی سراسری username را.

const WINDOW_MS = 15 * 60 * 1000;

const LIMITS = {
  ipUser: 5,
  user: 20,
  ip: 30,
};

const buckets = new Map(); // key -> { count, resetAt }

function keyOf(kind, value) {
  return `${kind}:${value}`;
}

function read(key, now) {
  const entry = buckets.get(key);
  if (!entry) return null;
  if (entry.resetAt <= now) {
    buckets.delete(key);
    return null;
  }
  return entry;
}

function bump(key, now) {
  const entry = read(key, now);
  if (entry) {
    entry.count += 1;
  } else {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
  }
}

function keysFor(ip, username) {
  const u = String(username || "").trim().toLowerCase();
  return {
    ipUser: keyOf("ipUser", `${ip}|${u}`),
    user: keyOf("user", u),
    ip: keyOf("ip", ip),
  };
}

// پاکسازی گاه‌به‌گاه تا Map بی‌نهایت بزرگ نشود
let lastSweep = 0;
function sweep(now) {
  if (now - lastSweep < WINDOW_MS) return;
  lastSweep = now;
  for (const [key, entry] of buckets) {
    if (entry.resetAt <= now) buckets.delete(key);
  }
}

export function getClientIp(req) {
  const headers = req?.headers;
  const get = (name) => {
    if (!headers) return "";
    if (typeof headers.get === "function") return headers.get(name) || "";
    return headers[name] || "";
  };
  const forwarded = String(get("x-forwarded-for")).split(",")[0].trim();
  return forwarded || String(get("x-real-ip")).trim() || "unknown";
}

/** اگر قفل باشد، تعداد ثانیه‌ی باقی‌مانده را برمی‌گرداند؛ وگرنه 0 */
export function checkLoginLock(ip, username) {
  const now = Date.now();
  sweep(now);
  const keys = keysFor(ip, username);

  let wait = 0;
  for (const [name, limit] of Object.entries(LIMITS)) {
    const entry = read(keys[name], now);
    if (entry && entry.count >= limit) {
      wait = Math.max(wait, Math.ceil((entry.resetAt - now) / 1000));
    }
  }
  return wait;
}

export function recordLoginFailure(ip, username) {
  const now = Date.now();
  const keys = keysFor(ip, username);
  bump(keys.ipUser, now);
  bump(keys.user, now);
  bump(keys.ip, now);
}

export function recordLoginSuccess(ip, username) {
  buckets.delete(keysFor(ip, username).ipUser);
}

export const LOGIN_LOCKED_ERROR = "TOO_MANY_ATTEMPTS";
