process.env.NODE_ENV = "test";
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  "postgresql://accesspass:accesspass_dev@127.0.0.1:5432/accesspass_test";
process.env.APP_ORIGIN = "http://127.0.0.1:4311";
process.env.LOGIN_RATE_LIMIT_MAX = "50";
process.env.VAPID_PUBLIC_KEY = "";
process.env.VAPID_PRIVATE_KEY = "";
