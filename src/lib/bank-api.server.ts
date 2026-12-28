// Plumbing for the REST API under /api: recognises the signed-in staff member,
// gives the handler a database client that acts as them, and turns errors into JSON.
import { createClient } from "@supabase/supabase-js";
import { ZodError, type z } from "zod";

import { authenticateRequest } from "@/integrations/supabase/auth-factory.server";
import type { Database } from "@/integrations/supabase/types";

import { BankError, type Db } from "./bank.server";

const NO_STORE = { "Cache-Control": "private, no-store" };

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: NO_STORE });
}

async function dbForRequest(request: Request): Promise<Db> {
  const authenticated = await authenticateRequest(request).catch(() => null);
  if (!authenticated) throw new BankError("Sign in to use the API", 401);
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new BankError("The backend is not configured", 500);
  return createClient<Database>(url, key, {
    global: {
      headers: { Authorization: `Bearer ${authenticated.accessToken}` },
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Parses a JSON body against a schema; anything else is a 400. */
export async function readBody<S extends z.ZodType>(request: Request, schema: S): Promise<z.infer<S>> {
  if (!(request.headers.get("content-type") ?? "").includes("application/json")) {
    throw new BankError("Send the body as application/json", 415);
  }
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new BankError("The body is not valid JSON", 400);
  }
  return schema.parse(raw);
}

export async function handleApi(
  request: Request,
  run: (db: Db) => Promise<unknown>,
  successStatus = 200,
): Promise<Response> {
  try {
    const db = await dbForRequest(request);
    return json({ data: await run(db) }, successStatus);
  } catch (error) {
    if (error instanceof BankError) return json({ error: error.message }, error.status);
    if (error instanceof ZodError) {
      return json({ error: error.issues[0]?.message ?? "Invalid input", issues: error.issues }, 400);
    }
    console.error("[bank api]", error);
    return json({ error: "Something went wrong" }, 500);
  }
}
