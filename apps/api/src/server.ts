import { app } from "./app.ts";
app.listen(
  Number(process.env.PORT || 3000),
  process.env.HOST || "127.0.0.1",
  () => console.log("SamjhaDo API ready"),
);
