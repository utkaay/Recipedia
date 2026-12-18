import { Buffer } from "node:buffer";
import sharp from "sharp";
import { z } from "zod";

const maxBytes = 120 * 1024;
export const imageSchema = z
  .base64()
  .max(160 * 1024)
  .nullable()
  .optional();

export async function prepareImage(req, res, next) {
  const { imageBase64, ...fields } = req.body;
  req.body = fields;
  if (imageBase64 === undefined) return next();
  if (imageBase64 === null) {
    fields.image = null;
    return next();
  }

  try {
    const bytes = Buffer.from(imageBase64, "base64");
    if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255) {
      return res.status(400).json({ error: "Choose a JPEG photo." });
    }
    const image = await sharp(bytes, { limitInputPixels: 900 * 900 })
      .rotate()
      .resize(840, 840, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 78, mozjpeg: true })
      .toBuffer();
    if (image.length > maxBytes) {
      return res.status(400).json({ error: "Choose a smaller photo." });
    }
    fields.image = image;
  } catch {
    return res
      .status(400)
      .json({
        error: "The photo is invalid or too large. Choose another one.",
      });
  }
  next();
}

export function recipeResponse(recipe) {
  const { image, ...fields } = recipe;
  let imageBase64 = null;
  if (image) imageBase64 = Buffer.from(image).toString("base64");
  return { ...fields, imageBase64 };
}
