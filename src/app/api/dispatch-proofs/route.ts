import { z } from "zod";
import { commandInput } from "@/lib/command-contract";
import {
  dispatchFileColumns,
  dispatchFileKinds,
  dispatchFileType,
  MAX_DISPATCH_FILE_BYTES,
} from "@/lib/dispatch-manifest";
import { serverDb } from "@/lib/supabase/server";

const noStore = { "Cache-Control": "private, no-store" };
const error = (message: string, status: number) =>
  Response.json({ error: message }, { status, headers: noStore });
const bucket = "dispatch-proofs";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return error("Origin not allowed", 403);
  const contentType = request.headers.get("content-type");
  if (!request.body || !contentType?.startsWith("multipart/form-data;"))
    return error("Choose supported dispatch proof files.", 415);
  const db = await serverDb();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return error("Sign in required", 401);
  const { data: member } = await db
    .from("memberships")
    .select("workspace_id,role,active")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!member?.active || member.role !== "owner")
    return error("Owner access required", 403);

  let size = 0;
  let form: FormData;
  let payload: Record<string, unknown>;
  const limit = MAX_DISPATCH_FILE_BYTES + 208_192;
  try {
    const stream = request.body.pipeThrough(
      new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, controller) {
          size += chunk.byteLength;
          if (size > limit) controller.error(new Error("Request too large"));
          else controller.enqueue(chunk);
        },
      }),
    );
    form = await new Response(stream, {
      headers: { "content-type": contentType },
    }).formData();
    const raw = form.get("payload");
    if (
      typeof raw !== "string" ||
      new TextEncoder().encode(raw).length > 200_000
    )
      return error("The dispatch data is too large.", 413);
    const parsed = z.record(z.string(), z.unknown()).safeParse(JSON.parse(raw));
    if (!parsed.success) return error("Invalid dispatch data.", 400);
    payload = parsed.data;
  } catch {
    return size > limit
      ? error("Proof files must total 4 MB or less.", 413)
      : error("Unable to read the dispatch upload.", 400);
  }

  const station = z.uuid().safeParse(payload.station_id);
  if (!station.success) return error("Choose a receiving station.", 400);
  const { data: receivingStation } = await db
    .from("stations")
    .select("id")
    .eq("id", station.data)
    .eq("workspace_id", member.workspace_id)
    .maybeSingle();
  if (!receivingStation) return error("Station not found.", 404);

  const uploads = [];
  let fileBytes = 0;
  for (const kind of dispatchFileKinds) {
    const file = form.get(kind);
    const column = dispatchFileColumns[kind];
    delete payload[column];
    if (file === null) continue;
    if (!(file instanceof File) || !file.size)
      return error("Choose a non-empty file.", 400);
    fileBytes += file.size;
    if (fileBytes > MAX_DISPATCH_FILE_BYTES)
      return error("Proof files must total 4 MB or less.", 413);
    const type = dispatchFileType(
      new Uint8Array(await file.slice(0, 8).arrayBuffer()),
    );
    if (!type || (kind === "seals" && type.mime === "application/pdf"))
      return error(
        "Choose a PDF, JPEG or PNG. Seal photos must be JPEG or PNG.",
        415,
      );
    const path = `${member.workspace_id}/${station.data}/${user.id}/${crypto.randomUUID()}.${type.extension}`;
    payload[column] = path;
    uploads.push({ path, file, mime: type.mime });
  }
  const parsed = commandInput.safeParse({ op: "delivery", p: payload });
  if (
    !parsed.success ||
    (payload.dispatch_dip_type === "DEPOT_SLIP_PHOTO" &&
      !payload.depot_dip_slip_url)
  )
    return error(
      "Check the manifest fields and select the required depot dip proof.",
      400,
    );

  const storage = db.storage.from(bucket);
  const saved: string[] = [];
  for (const upload of uploads) {
    const { error: uploadError } = await storage.upload(
      upload.path,
      upload.file,
      { contentType: upload.mime, upsert: false },
    );
    if (uploadError) {
      if (saved.length) await storage.remove(saved);
      return error(
        "Could not save a proof file. Check your connection and try again.",
        502,
      );
    }
    saved.push(upload.path);
  }
  const result = await db.rpc("command", parsed.data);
  if (result.error) {
    if (saved.length && result.error.code) await storage.remove(saved);
    return error(
      result.error.code === "P0001"
        ? result.error.message
        : result.error.code === "23505"
          ? "A delivery already uses this reference."
          : "Unable to save dispatch. Check your values and try again.",
      400,
    );
  }
  return Response.json(result.data, { headers: noStore });
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const input = z
    .object({ id: z.uuid(), kind: z.enum(dispatchFileKinds) })
    .safeParse({ id: params.get("id"), kind: params.get("kind") });
  if (!input.success) return error("Document not found.", 404);
  const db = await serverDb();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return error("Sign in required", 401);
  const { data: path } = await db.rpc("dispatch_proof", {
    delivery_id: input.data.id,
    kind: input.data.kind,
  });
  if (typeof path !== "string") return error("Document not found.", 404);
  const { data } = await db.storage.from(bucket).download(path);
  if (!data) return error("Document unavailable.", 404);
  const type = dispatchFileType(
    new Uint8Array(await data.slice(0, 8).arrayBuffer()),
  );
  if (!type) return error("Document unavailable.", 404);
  const disposition = params.get("view") === "1" ? "inline" : "attachment";
  return new Response(data, {
    headers: {
      ...noStore,
      "Content-Type": type.mime,
      "Content-Disposition": `${disposition}; filename="${input.data.kind}-proof.${type.extension}"`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
