import recipes from "./routes/recipes.js";
import { requireAuth } from "./middleware/auth.js";
import auth from "./routes/auth.js";
import { notFound, errorHandler } from "./middleware/errorHandler.js";
import express from "express";
import cors from "cors";

export const app = express();
app.use(cors({ origin: process.env.WEB_ORIGIN || "http://localhost:8081" }));

app.get("/health", function (req, res) {
  res.json({ data: { status: "ok" } });
});

app.use("/auth", express.json({ limit: "100kb" }), auth);
app.use("/recipes", requireAuth, express.json({ limit: "260kb" }), recipes);
app.use(notFound);
app.use(errorHandler);
