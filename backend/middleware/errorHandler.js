export function notFound(req, res) {
  res.status(404).json({ error: "Endpoint not found." });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON." });
  }
  if (error.type === "entity.too.large") {
    return res.status(413).json({ error: "Request is too large." });
  }
  if (error.code === "P2002") {
    return res.status(409).json({ error: "This email is already registered." });
  }
  if (error.code === "P2025") {
    return res.status(404).json({ error: "Record not found." });
  }
  console.error("Request failed", req.method, error.code || error.name);
  res.status(500).json({ error: "The server could not complete your request. Please try again." });
}
