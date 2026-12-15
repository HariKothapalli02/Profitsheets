// Non-guessable encrypted Admin Portal base path (override via VITE_ADMIN_PATH if desired)
export const ADMIN_PORTAL_PATH = (
  import.meta.env.VITE_ADMIN_PATH || '/ps-x9k4m2v8q7n3r5w1'
).replace(/\/+$/, '');

