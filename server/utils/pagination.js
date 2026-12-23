const parsePagination = (query = {}, defaultLimit = 10, maxLimit = 100) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

const buildPaginationMeta = (page, limit, total) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});

const parseSort = (sortParam, allowedFields = ['createdAt'], defaultSort = '-createdAt') => {
  if (!sortParam || typeof sortParam !== 'string') return defaultSort;
  const trimmed = sortParam.trim();
  const isDesc = trimmed.startsWith('-');
  const field = isDesc ? trimmed.slice(1) : trimmed;
  if (!allowedFields.includes(field)) return defaultSort;
  return isDesc ? `-${field}` : field;
};

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = { parsePagination, buildPaginationMeta, parseSort, escapeRegex };
