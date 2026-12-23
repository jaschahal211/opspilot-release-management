const sendSuccess = (res, statusCode = 200, message = 'Success', data = null, pagination = undefined) => {
  const payload = {
    success: true,
    message,
    data,
  };
  if (pagination) {
    payload.pagination = pagination;
  }
  return res.status(statusCode).json(payload);
};

module.exports = { sendSuccess };
