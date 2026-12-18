export function validate(schema) {
  return function (req, res, next) {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const issue = result.error.issues[0];
      const field = issue.path.join(".");
      let error = issue.message;
      if (field) error = field + ": " + error;
      return res.status(400).json({ error });
    }
    req.body = result.data;
    next();
  };
}
