// Only a production build can load analytics or allow indexing.
// `bun run dev` and `bun run build:local` both remain private previews.
export const isProduction = import.meta.env.PROD && import.meta.env.MODE === 'production';
