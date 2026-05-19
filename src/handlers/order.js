const { cartQueries, orderQueries } = require('../database/db');
const {
  confirmOrderKeyboard,
  mainMenuKeyboard,
  cancelKeyboard,
} = require('../utils/keyboard');

const STATUS_LABELS = {
  pending:   '⏳ En attente',
  confirmed: '✅ Confirmée',
  shipped:   '🚚 Expédiée',
  delivered: '📬 Livrée',
};

const initiateCheckout = async (ctx, deliveryType) => {
  try {
    const items = cartQueries.getByUser(ctx.from.id);
    if (!items.length) {
      return ctx.answerCbQuery('Votre panier est vide.', { show_alert: true });
    }

    ctx.session.checkoutDeliveryType = deliveryType;

    if (deliveryType === 'home') {
      ctx.session.awaitingAddress = true;
      await ctx.answerCbQuery();
      return ctx.reply(
        '📍 Veuillez entrer votre adresse de livraison complète :',
        cancelKeyboard()
      );
    }

    ctx.session.checkoutDeliveryAddress = null;
    await ctx.answerCbQuery();
    await showOrderSummary(ctx);
  } catch (err) {
    console.error('initiateCheckout error:', err);
    await ctx.answerCbQuery('Erreur lors du checkout.');
  }
};

const showOrderSummary = async (ctx) => {
  try {
    const userId = ctx.from.id;
    const items = cartQueries.getByUser(userId);
    const total = cartQueries.getTotal(userId);
    const deliveryType = ctx.session.checkoutDeliveryType;
    const deliveryAddress = ctx.session.checkoutDeliveryAddress;

    let summary = '📋 *Récapitulatif de votre commande*\n\n';
    for (const item of items) {
      summary += `• ${item.name} × ${item.quantity} — ${(item.price * item.quantity).toFixed(2)} €\n`;
    }
    summary += `\n💰 *Total : ${total.toFixed(2)} €*\n`;
    summary += `\n🚚 Livraison : ${deliveryType === 'pickup' ? '🏪 Retrait en magasin' : '🚚 À domicile'}`;
    if (deliveryAddress) {
      summary += `\n📍 Adresse : ${deliveryAddress}`;
    }
    summary += '\n\nConfirmez-vous cette commande ?';

    await ctx.reply(summary, {
      parse_mode: 'Markdown',
      ...confirmOrderKeyboard(),
    });
  } catch (err) {
    console.error('showOrderSummary error:', err);
    await ctx.reply('Erreur lors de l\'affichage du récapitulatif.');
  }
};

const confirmOrder = async (ctx) => {
  try {
    const userId = ctx.from.id;
    const items = cartQueries.getByUser(userId);

    if (!items.length) {
      return ctx.answerCbQuery('Votre panier est vide.', { show_alert: true });
    }

    const total = cartQueries.getTotal(userId);
    const deliveryType = ctx.session.checkoutDeliveryType || 'pickup';
    const deliveryAddress = ctx.session.checkoutDeliveryAddress || null;

    const order = orderQueries.create(userId, total, deliveryType, deliveryAddress);
    const orderId = order.lastInsertRowid;

    for (const item of items) {
      orderQueries.addItem(orderId, item.product_id, item.quantity, item.price);
    }

    cartQueries.clearCart(userId);
    ctx.session.checkoutDeliveryType = null;
    ctx.session.checkoutDeliveryAddress = null;

    await ctx.answerCbQuery('✅ Commande confirmée !');
    await ctx.reply(
      `🎉 *Commande confirmée !*\n\n` +
        `📦 Numéro de commande : *#${orderId}*\n` +
        `💰 Total : *${total.toFixed(2)} €*\n` +
        `🚚 ${deliveryType === 'pickup' ? 'Retrait en magasin' : 'Livraison à domicile'}\n\n` +
        `Vous serez notifié(e) à chaque changement de statut.`,
      { parse_mode: 'Markdown', ...mainMenuKeyboard() }
    );
  } catch (err) {
    console.error('confirmOrder error:', err);
    await ctx.answerCbQuery('Erreur lors de la confirmation.');
  }
};

const showUserOrders = async (ctx) => {
  try {
    const orders = orderQueries.getByUser(ctx.from.id);

    if (!orders.length) {
      return ctx.reply(
        '📦 Vous n\'avez pas encore passé de commande.',
        mainMenuKeyboard()
      );
    }

    await ctx.reply(
      `📦 *Vos commandes* (${orders.length}) :`,
      { parse_mode: 'Markdown' }
    );

    for (const order of orders) {
      const items = orderQueries.getItems(order.id);
      const itemList = items.map((i) => `• ${i.name} × ${i.quantity}`).join('\n');
      const date = new Date(order.created_at).toLocaleDateString('fr-FR');

      await ctx.reply(
        `📦 *Commande #${order.id}*\n` +
          `📅 ${date}  |  ${STATUS_LABELS[order.status] || order.status}\n` +
          `💰 Total : *${order.total.toFixed(2)} €*\n` +
          `🚚 ${order.delivery_type === 'pickup' ? 'Retrait' : 'Domicile'}\n\n` +
          `Articles :\n${itemList}`,
        { parse_mode: 'Markdown' }
      );
    }
  } catch (err) {
    console.error('showUserOrders error:', err);
    await ctx.reply('Une erreur est survenue. Veuillez réessayer.');
  }
};

module.exports = { initiateCheckout, showOrderSummary, confirmOrder, showUserOrders };
