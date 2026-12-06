import "server-only";

/**
 * Server environment. MongoDB holds all campaign data and administrator
 * accounts. There is no separate auth provider; admin sessions are signed here.
 */
const mongodbUri = process.env.MONGODB_URI?.trim() ?? "";

export const env = {
  mongodbUri,
  mongodbDb: process.env.MONGODB_DB?.trim() || "friendship_wrapped",
  authSecret: process.env.AUTH_SECRET?.trim() ?? "",
  siteUrl:
    process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000",
  turnstileSiteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "",
  turnstileSecretKey: process.env.TURNSTILE_SECRET_KEY?.trim() ?? "",
  throttleSalt:
    process.env.THROTTLE_IP_SALT?.trim() || "development-only-salt",
};

export const isMongoConfigured = Boolean(mongodbUri);
export const isAuthConfigured = Boolean(
  env.authSecret && env.authSecret.length >= 32,
);

/**
 * Local-only escape hatch so the admin shell can be reviewed without a
 * database. It cannot activate in a production build.
 */
export const isDevAdminBypass =
  process.env.NODE_ENV !== "production" &&
  process.env.DEV_ADMIN_BYPASS === "true";
