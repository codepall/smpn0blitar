export default function handler(_req, res) {
  res.status(200).json({
    vercel: process.env.VERCEL === "1",
    vercelEnv: process.env.VERCEL_ENV || null,
    hasFirebaseApiKey: Boolean(process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY),
    hasProjectId: Boolean(process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID),
    hasAdminEmailSecret: Boolean(process.env.FIREBASE_TEST_EMAIL),
    hasAdminPasswordSecret: Boolean(process.env.FIREBASE_TEST_PASSWORD),
    hasCronSecret: Boolean(process.env.CRON_SECRET),
    node: process.version,
  });
}
