import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
const env = new URL("../../../.env", import.meta.url);
if (existsSync(env)) loadEnvFile(env);
import { app } from "./app.ts";
const host = process.env.HOST || "127.0.0.1";
if (!["127.0.0.1", "::1", "localhost"].includes(host))
  throw Error(
    "The development API only binds loopback. Use npm run build:demo for a static public preview.",
  );
app.listen(Number(process.env.PORT || 3000), host, () =>
  console.log("SamjhaDo API ready"),
);
