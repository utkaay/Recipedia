import {
  imageSchema,
  prepareImage,
  recipeResponse,
} from "../lib/recipeImage.js";
import { z } from "zod";
import { validate } from "../middleware/validation.js";
import express from "express";
import prisma from "../lib/prismaClient.js";

const router = express.Router();

router.get("/", async function (req, res) {
  const recipes = await prisma.recipe.findMany({
    where: { userId: req.user.id },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  res.json({ data: recipes.map(recipeResponse) });
});

router.get("/:id", async function (req, res) {
  const recipe = await prisma.recipe.findUnique({
    where: { id: req.params.id, userId: req.user.id },
  });
  if (!recipe) return res.status(404).json({ error: "Recipe not found." });
  res.json({ data: recipeResponse(recipe) });
});

const line = z.string().trim().min(1);
const recipeSchema = z.strictObject({
  name: line,
  category: z.enum(["Breakfast", "Lunch", "Dinner", "Dessert"]),
  imageBase64: imageSchema,
  preparationTime: z.int().positive().max(2147483647),
  ingredients: z.array(line).min(1),
  instructions: z.array(line).min(1),
});

router.post(
  "/",
  validate(recipeSchema),
  prepareImage,
  async function (req, res) {
    const recipe = await prisma.recipe.create({
      data: { ...req.body, userId: req.user.id },
    });
    res.status(201).json({ data: recipeResponse(recipe) });
  }
);

const changes = recipeSchema.partial().refine(function (body) {
  return Object.keys(body).length > 0;
}, "Provide at least one change.");

router.patch(
  "/:id",
  validate(changes),
  prepareImage,
  async function (req, res) {
    const recipe = await prisma.recipe.update({
      where: { id: req.params.id, userId: req.user.id },
      data: req.body,
    });
    res.json({ data: recipeResponse(recipe) });
  }
);

router.delete("/:id", async function (req, res) {
  const recipe = await prisma.recipe.delete({
    where: { id: req.params.id, userId: req.user.id },
  });
  res.json({ data: { id: recipe.id } });
});

export default router;
