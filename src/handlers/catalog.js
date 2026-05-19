const { categoryQueries, productQueries } = require('../database/db');
const {
  categoriesInlineKeyboard,
  productInlineKeyboard,
} = require('../utils/keyboard');

const showCategories = async (ctx) => {
  try {
    const categories = categoryQueries.getAll();
    await ctx.reply('🛍 *Catalogue*\n\nChoisissez une catégorie :', {
      parse_mode: 'Markdown',
      ...categoriesInlineKeyboard(categories),
    });
  } catch (err) {
    console.error('showCategories error:', err);
    await ctx.reply('Une erreur est survenue. Veuillez réessayer.');
  }
};

const showProductsByCategory = async (ctx, categoryId) => {
  try {
    const category = categoryQueries.getById(categoryId);
    if (!category) return ctx.answerCbQuery('Catégorie introuvable.');

    const products = productQueries.getByCategory(categoryId);

    if (!products.length) {
      await ctx.answerCbQuery();
      return ctx.reply(
        'Aucun produit disponible dans cette catégorie.',
        categoriesInlineKeyboard(categoryQueries.getAll())
      );
    }

    await ctx.answerCbQuery();
    await ctx.reply(
      `📦 *${category.name}* — ${products.length} produit(s) :`,
      { parse_mode: 'Markdown' }
    );

    for (const product of products) {
      const caption =
        `*${product.name}*\n` +
        `${product.description}\n\n` +
        `💰 *${product.price.toFixed(2)} €*`;

      try {
        await ctx.replyWithPhoto(product.photo_url, {
          caption,
          parse_mode: 'Markdown',
          ...productInlineKeyboard(product, categoryId),
        });
      } catch {
        await ctx.reply(caption, {
          parse_mode: 'Markdown',
          ...productInlineKeyboard(product, categoryId),
        });
      }
    }
  } catch (err) {
    console.error('showProductsByCategory error:', err);
    await ctx.reply('Une erreur est survenue. Veuillez réessayer.');
  }
};

module.exports = { showCategories, showProductsByCategory };
