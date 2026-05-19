const { mainMenuKeyboard } = require('../utils/keyboard');

const startHandler = async (ctx) => {
  try {
    const name = ctx.from.first_name || 'cher client';
    await ctx.reply(
      `Bienvenue *${name}* dans notre boutique ! 🛍\n\nQue souhaitez-vous faire ?`,
      { parse_mode: 'Markdown', ...mainMenuKeyboard() }
    );
  } catch (err) {
    console.error('startHandler error:', err);
  }
};

const supportHandler = async (ctx) => {
  try {
    await ctx.reply(
      '💬 *Support client*\n\n' +
        'Pour toute question :\n' +
        '📧 support@shop.com\n' +
        '📞 +33 1 23 45 67 89\n\n' +
        'Nous répondons sous 24h.',
      { parse_mode: 'Markdown', ...mainMenuKeyboard() }
    );
  } catch (err) {
    console.error('supportHandler error:', err);
  }
};

module.exports = { startHandler, supportHandler };
