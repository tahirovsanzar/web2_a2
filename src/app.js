const express = require('express');
const requestId = require('./middleware/requestId');
const logger = require('./middleware/logger');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const taskRoutes = require('./routes/task.routes');
const { info } = require('./controllers/task.controller');
const methodNotAllowed = require('./middleware/methodNotAllowed');

const app = express();
app.disable('x-powered-by');
app.use(requestId);
app.use(logger);
app.use(express.json());
app.route('/').head(methodNotAllowed(['GET'])).get(info).all(methodNotAllowed(['GET']));
app.use('/api/tasks', taskRoutes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
