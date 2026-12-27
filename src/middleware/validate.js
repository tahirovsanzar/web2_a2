module.exports = function validate(validator, partial = false) {
  return function validateBody(req, res, next) {
    const { data, errors } = validator(req.body, partial);
    if (errors.length) {
      return res.status(400).json({ error: { status: 400, message: 'Validation failed', details: errors } });
    }
    req.validated = data;
    next();
  };
};
