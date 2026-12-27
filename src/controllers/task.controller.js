const tasks = require('../models/task.model');

function missing(res) {
  return res.status(404).json({ error: { status: 404, message: 'Record not found' } });
}

exports.list = async (req, res) => {
  const data = await tasks.list(req.query.status);
  res.json({ count: data.length, data });
};
exports.get = async (req, res) => {
  const data = await tasks.find(req.params.id);
  if (!data) return missing(res);
  res.json({ data });
};
exports.create = async (req, res) => {
  const data = await tasks.create(req.validated);
  res.set('Location', `/api/tasks/${data.id}`).status(201).json({ data });
};
exports.replace = async (req, res) => {
  const data = await tasks.update(req.params.id, req.validated, false);
  if (!data) return missing(res);
  res.json({ data });
};
exports.patch = async (req, res) => {
  const data = await tasks.update(req.params.id, req.validated, true);
  if (!data) return missing(res);
  res.json({ data });
};
exports.remove = async (req, res) => {
  if (!await tasks.remove(req.params.id)) return missing(res);
  res.status(204).end();
};
exports.info = (req, res) => {
  res.json({
    name: 'Takhirov Sanzharbek', group: 'SE-2531', variant: 0, resource: 'tasks',
    endpoints: ['GET /', 'GET /api/tasks', 'GET /api/tasks/:id', 'POST /api/tasks',
      'PUT /api/tasks/:id', 'PATCH /api/tasks/:id', 'DELETE /api/tasks/:id'],
  });
};
