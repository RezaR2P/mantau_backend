const format = (prefix, id) => `${prefix}_${String(id).padStart(3, '0')}`;

const parse = (prefix, value) => {
  const match = new RegExp(`^${prefix}_(\\d{1,9})$`).exec(value);
  return match ? Number(match[1]) : null;
};

module.exports = { format, parse };
