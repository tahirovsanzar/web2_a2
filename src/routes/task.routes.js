const express = require('express');
const controller = require('../controllers/task.controller');
const model = require('../models/task.model');
const validate = require('../middleware/validate');
const methodNotAllowed = require('../middleware/methodNotAllowed');

const router = express.Router();
router.route('/')
  .head(methodNotAllowed(['GET', 'POST']))
  .get(controller.list)
  .post(validate(model.validate), controller.create)
  .all(methodNotAllowed(['GET', 'POST']));
router.route('/:id')
  .head(methodNotAllowed(['GET', 'PUT', 'PATCH', 'DELETE']))
  .get(controller.get)
  .put(validate(model.validate), controller.replace)
  .patch(validate(model.validate, true), controller.patch)
  .delete(controller.remove)
  .all(methodNotAllowed(['GET', 'PUT', 'PATCH', 'DELETE']));

module.exports = router;
