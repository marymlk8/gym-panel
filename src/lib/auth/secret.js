// منبع واحد secret احراز هویت.
// هم auth.js (امضای توکن) و هم proxy.js (خواندن توکن) باید دقیقاً همین مقدار را بخوانند،
// وگرنه اگر AUTH_SECRET و NEXTAUTH_SECRET هر دو ست و متفاوت باشند، proxy توکن را نمی‌خواند.
export function getAuthSecret() {
  return process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
}
