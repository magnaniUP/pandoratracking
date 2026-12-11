import { handleTrackingRedirect } from "@/lib/tracking/redirectHandler";

export const dynamic = "force-dynamic";

export async function GET(request, { params }) {
  return handleTrackingRedirect(request, params);
}
