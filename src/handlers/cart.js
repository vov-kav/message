const { cartQueries, productQueries } = require('../database/db');
const {
  cartItemKeyboard,
  checkoutKeyboard,
  mainMenuKeyboard,
} = require('../utils/keyboard');

const showCart = async (ctx) => {
  try {
    const userId = ctx.from.id;
    const items = cartQueries.getByUser(userId);

    if (!items.length) {
      return ctx.reply(
        '🛒 Votre panier est vide.\n\nAjoutez des produits depuis le catalogue !',
        mainMenuKeyboard()
      );
    }

    const total = cartQueries.getTotal(userId);

    await ctx.reply(
      `🛒 *Votre panier* (${items.length} article(s))\n\n💰 Total : *${total.toFixed(2)} €*`,
      { parse_mode: 'Markdown' }
    );

    for (const item of items) {
      const subtotal = (item.price * item.quantity).toFixed(2);
      await ctx.reply(
        `*${item.name}*\n` +
          `💰 ${item.price.toFixed(2)} € × ${item.quantity} = *${subtotal} €*`,
        { parse_mode: 'Markdown', ...cartItemKeyboard(item) }
      );
    }

    await ctx.reply(
      `✅ *Total : ${total.toFixed(2)} €*\n\nProcéder au paiement ?`,
      { parse_mode: 'Markdown', ...checkoutKeyboard() }
    );
  } catch (err) {
    console.error('showCart error:', err);
    await ctx.reply('Une erreur est survenue. Veuillez réessayer.');
  }
};

const addToCart = async (ctx, productId) => {
  try {
    const product = productQueries.getById(productId);

    if (!product || !product.is_active) {
      return ctx.answerCbQuery('Ce produit n\'est plus disponible.', {
        show_alert: true,
      });
    }

    cartQueries.addItem(ctx.from.id, productId);
    await ctx.answerCbQuery(`✅ ${product.name} ajouté au panier !`);
  } catch (err) {
    console.error('addToCart error:', err);
    await ctx.answerCbQuery('Erreur lors de l\'ajout au panier.');
  }
};

const updateQuantity = async (ctx, productId, delta) => {
  try {
    const userId = ctx.from.id;
    const items = cartQueries.getByUser(userId);
    const item = items.find((i) => i.product_id === productId);

    if (!item) return ctx.answerCbQuery('Article introuvable dans le panier.');

    const newQty = item.quantity + delta;
    cartQueries.updateQuantity(userId, productId, newQty);

    await ctx.answerCbQuery(
      newQty <= 0 ? '🗑 Article supprimé' : `Quantité : ${newQty}`
    );

    // Refresh cart view by deleting old message and resending
    try {
      await ctx.deleteMessage();
    } catch { /* ignore */ }
    await showCart(ctx);
  } catch (err) {
    console.error('updateQuantity error:', err);
    await ctx.answerCbQuery('Erreur lors de la mise à jour.');
  }
};

const removeFromCart = async (ctx, productId) => {
  try {
    cartQueries.removeItem(ctx.from.id, productId);
    await ctx.answerCbQuery('🗑 Article supprimé du panier.');

    try {
      await ctx.deleteMessage();
    } catch { /* ignore */ }
    await showCart(ctx);
  } catch (err) {
    console.error('removeFromCart error:', err);
    await ctx.answerCbQuery('Erreur lors de la suppression.');
  }
};

module.exports = { showCart, addToCart, updateQuantity, removeFromCart };
