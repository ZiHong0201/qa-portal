import { connection } from "next/server";

// Which deployment is live right now, for UpdateWatcher
// (src/components/update-watcher.tsx). A page that was opened before a deploy
// keeps talking to the deployment it came from, so it asks here to find out
// whether it has been left behind.
//
// The value is the one Next.js hands every page it serves (the browser sees it
// as process.env.NEXT_DEPLOYMENT_ID), so the two compare like with like.
// Locally neither is set, and the watcher then does nothing.
export async function GET() {
  await connection();
  const id = process.env.NEXT_DEPLOYMENT_ID || process.env.VERCEL_DEPLOYMENT_ID || null;
  return Response.json({ id }, { headers: { "Cache-Control": "no-store" } });
}
