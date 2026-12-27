const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validate(body, partial = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { data: {}, errors: ['Body must be a JSON object'] };
  }
  const data = {};
  const errors = [];
  const rules = {
    title: value => typeof value === 'string' && value.trim() && value.length <= 100,
    description: value => typeof value === 'string',
    status: value => ['todo', 'in-progress', 'done'].includes(value),
    dueDate: validDate,
  };
  const messages = {
    title: 'title must be a non-empty string of at most 100 characters',
    description: 'description must be a string',
    status: 'status must be one of: todo, in-progress, done',
    dueDate: 'dueDate must be a valid date in YYYY-MM-DD format',
  };
  for (const [field, rule] of Object.entries(rules)) {
    if (!Object.hasOwn(body, field)) {
      if (!partial && ['title', 'status'].includes(field)) errors.push(`${field} is required`);
    } else if (!rule(body[field])) {
      errors.push(messages[field]);
    } else {
      data[field] = body[field];
    }
  }
  if (partial && !Object.keys(data).length && !errors.length) errors.push('At least one task field is required');
  return { data, errors };
}

function createTaskModel(file = process.env.TASKS_FILE || path.join(__dirname, '../../data/tasks.json')) {
  let pending = Promise.resolve();
  async function read() {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  }
  function change(mutator) {
    const operation = pending.then(async () => {
      const records = await read();
      const result = mutator(records);
      if (result.changed) await fs.writeFile(file, JSON.stringify(records, null, 2) + '\n');
      return result.value;
    });
    pending = operation.catch(() => {});
    return operation;
  }
  return {
    validate,
    async list(status) {
      const records = await read();
      return status === undefined ? records : records.filter(task => task.status.toLowerCase() === String(status).toLowerCase());
    },
    async find(id) {
      return (await read()).find(task => task.id === id);
    },
    async create(data) {
      return change(records => {
        const now = new Date().toISOString();
        const task = { id: randomUUID(), ...data, createdAt: now, updatedAt: now };
        records.push(task);
        return { changed: true, value: task };
      });
    },
    async update(id, data, partial) {
      return change(records => {
        const index = records.findIndex(task => task.id === id);
        if (index < 0) return { changed: false };
        const old = records[index];
        const task = {
          ...(partial ? old : { id: old.id, createdAt: old.createdAt }),
          ...data,
          updatedAt: new Date().toISOString(),
        };
        records[index] = task;
        return { changed: true, value: task };
      });
    },
    async remove(id) {
      return change(records => {
        const index = records.findIndex(task => task.id === id);
        if (index < 0) return { changed: false, value: false };
        records.splice(index, 1);
        return { changed: true, value: true };
      });
    },
  };
}

module.exports = { ...createTaskModel(), createTaskModel };
