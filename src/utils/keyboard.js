const { Markup } = require('telegraf');

const mainMenuKeyboard = () =>
  Markup.keyboard([
    ['🛍 Catalogue', '🛒 Mon Panier'],
    ['📦 Mes Commandes', '💬 Support'],
  ]).resize();

const adminMenuKeyboard = () =>
  Markup.keyboard([
    ['➕ Ajouter un produit', '📋 Liste des produits'],
    ['📦 Toutes les commandes'],
    ['🔙 Menu principal'],
  ]).resize();

const cancelKeyboard = () => Markup.keyboard([['❌ Annuler']]).resize();

const categoriesInlineKeyboard = (categories) => {
  const buttons = categories.map((cat) => [
    Markup.button.callback(cat.name, `cat_${cat.id}`),
  ]);
  buttons.push([Markup.button.callback('🔙 Menu principal', 'back_main')]);
  return Markup.inlineKeyboard(buttons);
};

const productInlineKeyboard = (product, categoryId) =>
  Markup.inlineKeyboard([
    [Markup.button.callback('🛒 Ajouter au panier', `add_${product.id}`)],
    [Markup.button.callback('🔙 Retour au catalogue', `cat_${categoryId}`)],
  ]);

const cartItemKeyboard = (item) =>
  Markup.inlineKeyboard([
    [
      Markup.button.callback('➖', `qty_minus_${item.product_id}`),
      Markup.button.callback(`${item.quantity}`, `qty_info_${item.product_id}`),
      Markup.button.callback('➕', `qty_plus_${item.product_id}`),
    ],
    [Markup.button.callback('🗑 Supprimer', `remove_${item.product_id}`)],
  ]);

const checkoutKeyboard = () =>
  Markup.inlineKeyboard([
    [Markup.button.callback('🏪 Retrait en magasin', 'delivery_pickup')],
    [Markup.button.callback('🚚 Livraison à domicile', 'delivery_home')],
    [Markup.button.callback('❌ Annuler', 'cancel_order')],
  ]);

const confirmOrderKeyboard = () =>
  Markup.inlineKeyboard([
    [Markup.button.callback('✅ Confirmer la commande', 'confirm_order')],
    [Markup.button.callback('❌ Annuler', 'cancel_order')],
  ]);

const orderStatusKeyboard = (orderId, currentStatus) => {
  const labels = {
    pending: '⏳ En attente',
    confirmed: '✅ Confirmée',
    shipped: '🚚 Expédiée',
    delivered: '📬 Livrée',
  };
  const nextStatus = {
    pending: 'confirmed',
    confirmed: 'shipped',
    shipped: 'delivered',
  };

  const buttons = [];
  if (nextStatus[currentStatus]) {
    buttons.push([
      Markup.button.callback(
        `Passer à : ${labels[nextStatus[currentStatus]]}`,
        `status_${orderId}_${nextStatus[currentStatus]}`
      ),
    ]);
  }
  buttons.push([Markup.button.callback('🔙 Retour commandes', 'admin_orders')]);
  return Markup.inlineKeyboard(buttons);
};

const adminProductKeyboard = (product) =>
  Markup.inlineKeyboard([
    [
      Markup.button.callback(
        product.is_active ? '🔴 Désactiver' : '🟢 Activer',
        `toggle_${product.id}`
      ),
    ],
    [Markup.button.callback('🔙 Retour produits', 'admin_products')],
  ]);

module.exports = {
  mainMenuKeyboard,
  adminMenuKeyboard,
  cancelKeyboard,
  categoriesInlineKeyboard,
  productInlineKeyboard,
  cartItemKeyboard,
  checkoutKeyboard,
  confirmOrderKeyboard,
  orderStatusKeyboard,
  adminProductKeyboard,
};
