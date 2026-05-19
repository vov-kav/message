const sessions = new Map();

const sessionMiddleware = (ctx, next) => {
  const userId = ctx.from?.id;
  if (!userId) return next();

  if (!sessions.has(userId)) {
    sessions.set(userId, {});
  }

  ctx.session = sessions.get(userId);
  return next();
};

module.exports = sessionMiddleware;
