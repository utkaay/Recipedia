import "dotenv/config";
import { connectOutlook } from "./lib/outlook.js";
import { app } from "./app.js";

const port = Number(process.env.PORT || 3000);
app.listen(port, function () {
  console.log("Recipedia API listening on port", port);
  if (process.env.MAIL_PROVIDER === "outlook") connectOutlook();
});
