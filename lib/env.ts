import "server-only";

/**
 * Server environment. MongoDB holds all campaign data and administrator
 * accounts. There is no separate auth provider; admin sessions are signed here.
 */

/**
 * Atlas strings are often pasted with surrounding quotes, and the example
 * placeholder is easy to paste by accident. Both would make the app think it
 * is connected while every query fails, so treat only a real URI as configured.
 */
function readMongoUri(): string {
  const raw = process.env.MONGODB_URI?.trim() ?? "";
  if (!raw) return "";
  const unquoted = raw.replace(/^['"]+|['"]+$/g, "").trim();
  if (!/^mongodb(\+srv)?:\/\//i.test(unquoted)) return "";
  if (/^mongodb(\+srv)?:\/\/USER:PASSWORD@/i.test(unquoted)) return "";
  return unquoted;
}

function readSecret(value: string | undefined): string {
  return (value ?? "").trim().replace(/^['"]+|['"]+$/g, "");
}

const mongodbUri = readMongoUri();

export const env = {
  mongodbUri,
  mongodbDb: process.env.MONGODB_DB?.trim() || "friendship_wrapped",
  authSecret: readSecret(process.env.AUTH_SECRET),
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
