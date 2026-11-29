import { z } from "zod";
import { serverDb } from "@/lib/supabase/server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const input = z.uuid().safeParse((await params).id);
  const headers = {
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
  };
  if (!input.success)
    return new Response("Delivery not found.", { status: 404, headers });
  const db = await serverDb();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return new Response("Sign in required.", { status: 401, headers });
  const { data, error } = await db.rpc("tracking", {
    op: "share",
    p: { delivery_id: input.data },
  });
  if (error || typeof data?.token !== "string") {
    return new Response(
      "Driver link unavailable. Reopen tracking and create a new link.",
      { status: 404, headers },
    );
  }
  const phone = /^923\d{9}$/.test(data.driver_phone || "")
    ? data.driver_phone
    : "";
  const trip = new URL(`/track/${data.token}`, request.url);
  const share = new URL(`https://wa.me/${phone}`);
  share.searchParams.set(
    "text",
    `Assalam-o-Alaikum${data.driver_name ? ` ${data.driver_name}` : ""}. Open the PumpShield tracking link for ${data.vehicle} and tap Start Trip: ${trip}`,
  );
  return new Response(null, {
    status: 302,
    headers: { ...headers, Location: share.toString() },
  });
}
