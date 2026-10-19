import bcrypt from "bcryptjs";

/**
 * قوانین نام‌کاربری و رمز حساب مربی (فقط مدیر تعریف می‌کند).
 * نام‌کاربری در ورود دقیقاً همان‌طور که ذخیره شده تطبیق داده می‌شود (حساس به حروف).
 */

export const USERNAME_PATTERN = /^[A-Za-z0-9._-]{3,32}$/;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72; // سقف واقعی bcrypt

export function parseUsername(value) {
  const username = String(value ?? "").trim();
  if (!USERNAME_PATTERN.test(username)) {
    return {
      error: "نام کاربری باید ۳ تا ۳۲ کاراکتر و فقط شامل حروف انگلیسی، عدد، نقطه، خط تیره یا زیرخط باشد.",
    };
  }
  return { value: username };
}

export function parsePassword(value) {
  const password = String(value ?? "");
  if (password.length < PASSWORD_MIN_LENGTH) {
    return { error: `رمز عبور باید حداقل ${PASSWORD_MIN_LENGTH} کاراکتر باشد.` };
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return { error: `رمز عبور نباید بیشتر از ${PASSWORD_MAX_LENGTH} کاراکتر باشد.` };
  }
  if (password.trim() !== password) {
    return { error: "رمز عبور نباید با فاصله شروع یا تمام شود." };
  }
  return { value: password };
}

export function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

/** شکل خروجی حساب برای UI؛ هرگز passwordHash برنمی‌گردد. */
export function serializeCoachAccount(coach) {
  const user = coach.user;
  return {
    coachId: coach.id,
    firstname: coach.firstname,
    lastname: coach.lastname,
    phone: coach.phone,
    hasAccount: Boolean(user),
    isActive: user ? user.isActive : false,
    username: user?.username ?? null,
    createdAt: user?.createdAt ?? null,
    updatedAt: user?.updatedAt ?? null,
  };
}

export const COACH_ACCOUNT_SELECT = {
  id: true,
  firstname: true,
  lastname: true,
  phone: true,
  user: { select: { id: true, username: true, isActive: true, createdAt: true, updatedAt: true } },
};
