import { questionRoute } from "./question.ts";
import { transcriptionRoute } from "./transcribe.ts";
import { speechRoute } from "./speech.ts";
import { explanationRoute } from "./explain.ts";
import express from "express";
import { randomBytes, createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { lesson, lookup, type Lesson } from "./flow.ts";
export const app = express();
app.disable("x-powered-by");
const sessions = new Map<
  string,
  { doc: Lesson; expires: number; owner: string }
>();
const key = () => randomBytes(24).toString("base64url");
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
function expire() {
  for (const [id, item] of sessions)
    if (item.expires <= Date.now()) sessions.delete(id);
}
setInterval(expire, 60000).unref();
app.use(
  "/api",
  (_req, res, next) => {
    res.set({ "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
    next();
  },
  express.json({ limit: "140kb" }),
);
app.get("/api/health", (_, res) =>
  res.json({ ok: true, configured: !!process.env.SARVAM_API_KEY?.trim() }),
);
app.post("/api/speech", speechRoute());
app.use("/api/transcribe", transcriptionRoute());
app.post("/api/explain", explanationRoute());
app.post("/api/question", questionRoute());
app.post("/api/ask", async (req, res) => {
  const parsed = z
    .object({ doc: lesson, query: z.string().trim().min(1).max(350) })
    .safeParse(req.body);
  if (!parsed.success) return res.sendStatus(400);
  const { index, answer } = await lookup.invoke(parsed.data);
  res.json({ index, answer });
});
app.post("/api/share", (req, res) => {
  expire();
  const parsed = lesson.safeParse(req.body);
  if (!parsed.success) return res.sendStatus(400);
  if (sessions.size >= 100) return res.sendStatus(429);
  const id = key(),
    owner = key(),
    expires = Date.now() + 24 * 3600000;
  sessions.set(digest(id), { doc: parsed.data, expires, owner: digest(owner) });
  res.status(201).json({ id, owner, expires });
});
app.get("/api/share/:id", (req, res) => {
  expire();
  const item = sessions.get(digest(req.params.id));
  if (!item) return res.sendStatus(404);
  res.json(item.doc);
});
app.delete("/api/share/:id", (req, res) => {
  const id = digest(req.params.id),
    item = sessions.get(id);
  if (!item || digest(req.get("X-Owner") || "") !== item.owner)
    return res.sendStatus(403);
  sessions.delete(id);
  res.sendStatus(204);
});
app.use(
  express.static(fileURLToPath(new URL("../../web/dist/", import.meta.url))),
);
