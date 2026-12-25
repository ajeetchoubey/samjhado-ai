import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
const env = new URL("../../../.env", import.meta.url);
if (existsSync(env)) loadEnvFile(env);
import { app } from "./app.ts";
app.listen(
  Number(process.env.PORT || 3000),
  process.env.HOST || "127.0.0.1",
  () => console.log("SamjhaDo API ready"),
);
