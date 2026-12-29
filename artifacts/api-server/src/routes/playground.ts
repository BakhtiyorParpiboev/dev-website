import { Router, type IRouter, type RequestHandler } from "express";
import { asc, eq } from "drizzle-orm";
import { db, playgroundWordsTable } from "@workspace/db";
import {
  ListPlaygroundWordsResponse, CreatePlaygroundWordBody, CreatePlaygroundWordResponse,
  UpdatePlaygroundWordParams, UpdatePlaygroundWordBody, UpdatePlaygroundWordResponse,
  DeletePlaygroundWordParams,
} from "@workspace/api-zod";
import { requireOwner } from "../lib/owner";
import { normalizeWordInput } from "../lib/words";

const router: IRouter = Router();

const publicColumns = {
  id: playgroundWordsTable.id,
  name: playgroundWordsTable.name,
  description: playgroundWordsTable.description,
  createdAt: playgroundWordsTable.createdAt,
  updatedAt: playgroundWordsTable.updatedAt,
};

// The app also parses form bodies; word writes accept JSON only.
const requireJson: RequestHandler = (req, res, next) => {
  if (!req.is("application/json")) { res.status(415).json({ error: "Send the word as JSON." }); return; }
  next();
};

// The API host is public. Use the configured site origin for production writes
// so proxy headers sent to the API host cannot select an allowed origin.
const requireSiteOrigin: RequestHandler = (req, res, next) => {
  if (process.env.NODE_ENV === "production" &&
      req.get("origin") !== new URL(process.env.SITE_URL || "https://bakhtiyor.me").origin) {
    res.status(403).json({ error: "Cross-origin writes are not permitted." });
    return;
  }
  next();
};

const isUniqueViolation = (error: unknown) => {
  const e = error as { code?: string; cause?: { code?: string } } | null;
  return e?.code === "23505" || e?.cause?.code === "23505";
};
const DUPLICATE = { error: "A word with this name already exists." };
const isDecimalId = (id: unknown) => typeof id === "string" && /^[1-9]\d*$/.test(id);

router.get("/playground/words", async (_req, res) => {
  const rows = await db.select(publicColumns).from(playgroundWordsTable)
    .orderBy(asc(playgroundWordsTable.createdAt), asc(playgroundWordsTable.id));
  res.set("Cache-Control", "no-store").json(ListPlaygroundWordsResponse.parse(rows));
});

router.post("/playground/words", requireJson, requireOwner, requireSiteOrigin, async (req, res) => {
  const word = normalizeWordInput({ name: req.body?.name, description: req.body?.description });
  if (!word.ok) { res.status(400).json({ error: word.error }); return; }
  if (!CreatePlaygroundWordBody.safeParse(word.value).success) { res.status(400).json({ error: "Invalid word." }); return; }
  try {
    const [row] = await db.insert(playgroundWordsTable).values(word.value).returning(publicColumns);
    res.status(201).json(CreatePlaygroundWordResponse.parse(row));
  } catch (error) {
    if (isUniqueViolation(error)) { res.status(409).json(DUPLICATE); return; }
    throw error;
  }
});

router.put("/playground/words/:id", requireJson, requireOwner, requireSiteOrigin, async (req, res) => {
  const params = UpdatePlaygroundWordParams.safeParse(req.params);
  if (!params.success || !isDecimalId(req.params.id)) { res.status(400).json({ error: "Invalid word id." }); return; }
  const word = normalizeWordInput({ name: req.body?.name, description: req.body?.description });
  if (!word.ok) { res.status(400).json({ error: word.error }); return; }
  if (!UpdatePlaygroundWordBody.safeParse(word.value).success) { res.status(400).json({ error: "Invalid word." }); return; }
  try {
    const [row] = await db.update(playgroundWordsTable)
      .set({ ...word.value, updatedAt: new Date().toISOString() })
      .where(eq(playgroundWordsTable.id, params.data.id)).returning(publicColumns);
    if (!row) { res.status(404).json({ error: "Word not found." }); return; }
    res.json(UpdatePlaygroundWordResponse.parse(row));
  } catch (error) {
    if (isUniqueViolation(error)) { res.status(409).json(DUPLICATE); return; }
    throw error;
  }
});

router.delete("/playground/words/:id", requireOwner, requireSiteOrigin, async (req, res) => {
  const params = DeletePlaygroundWordParams.safeParse(req.params);
  if (!params.success || !isDecimalId(req.params.id)) { res.status(400).json({ error: "Invalid word id." }); return; }
  const deleted = await db.delete(playgroundWordsTable)
    .where(eq(playgroundWordsTable.id, params.data.id)).returning({ id: playgroundWordsTable.id });
  if (!deleted.length) { res.status(404).json({ error: "Word not found." }); return; }
  res.sendStatus(204);
});

export default router;
