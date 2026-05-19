require('dotenv').config();
const { Telegraf } = require('telegraf');

const sessionMiddleware = require('./middlewares/session');
const { startHandler, supportHandler } = require('./handlers/start');
const { showCategories, showProductsByCategory } = require('./handlers/catalog');
const { showCart, addToCart, updateQuantity, removeFromCart } = require('./handlers/cart');
const {
  initiateCheckout,
  showOrderSummary,
  confirmOrder,
  showUserOrders,
} = require('./handlers/order');
const {
  showAdminPanel,
  showProductList,
  toggleProduct,
  showAllOrders,
  updateOrderStatus,
  startAddProduct,
  handleAddProductStep,
} = require('./handlers/admin');
const { mainMenuKeyboard, adminMenuKeyboard } = require('./utils/keyboard');

if (!process.env.BOT_TOKEN || process.env.BOT_TOKEN === 'YOUR_TOKEN') {
  console.error('❌ BOT_TOKEN manquant dans .env');
  process.exit(1);
}

const bot = new Telegraf(process.env.BOT_TOKEN);
const ADMIN_ID = parseInt(process.env.ADMIN_ID, 10);
const isAdmin = (ctx) => ctx.from?.id === ADMIN_ID;

// ─── Middleware ───────────────────────────────────────────────────────────────
bot.use(sessionMiddleware);

// ─── Commandes ────────────────────────────────────────────────────────────────
bot.start(startHandler);

bot.command('admin', async (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply('⛔ Accès refusé.');
  await showAdminPanel(ctx);
});

// ─── Menu principal ───────────────────────────────────────────────────────────
bot.hears('🛍 Catalogue', showCategories);
bot.hears('🛒 Mon Panier', showCart);
bot.hears('📦 Mes Commandes', showUserOrders);
bot.hears('💬 Support', supportHandler);
bot.hears('🔙 Menu principal', async (ctx) =>
  ctx.reply('Menu principal :', mainMenuKeyboard())
);

// ─── Menu admin ───────────────────────────────────────────────────────────────
bot.hears('➕ Ajouter un produit', async (ctx) => {
  if (!isAdmin(ctx)) return;
  await startAddProduct(ctx);
});

bot.hears('📋 Liste des produits', async (ctx) => {
  if (!isAdmin(ctx)) return;
  await showProductList(ctx);
});

bot.hears('📦 Toutes les commandes', async (ctx) => {
  if (!isAdmin(ctx)) return;
  await showAllOrders(ctx);
});

// ─── Callback queries ─────────────────────────────────────────────────────────
bot.on('callback_query', async (ctx) => {
  const data = ctx.callbackQuery.data;

  // Catégorie
  if (data.startsWith('cat_')) {
    const categoryId = parseInt(data.slice(4), 10);
    return showProductsByCategory(ctx, categoryId);
  }

  // Ajouter au panier
  if (data.startsWith('add_')) {
    const productId = parseInt(data.slice(4), 10);
    return addToCart(ctx, productId);
  }

  // Quantité panier
  if (data.startsWith('qty_minus_')) {
    const productId = parseInt(data.slice(10), 10);
    return updateQuantity(ctx, productId, -1);
  }
  if (data.startsWith('qty_plus_')) {
    const productId = parseInt(data.slice(9), 10);
    return updateQuantity(ctx, productId, 1);
  }
  if (data.startsWith('qty_info_')) {
    return ctx.answerCbQuery('Utilisez ➖ / ➕ pour modifier la quantité.');
  }

  // Supprimer du panier
  if (data.startsWith('remove_')) {
    const productId = parseInt(data.slice(7), 10);
    return removeFromCart(ctx, productId);
  }

  // Livraison
  if (data === 'delivery_pickup') return initiateCheckout(ctx, 'pickup');
  if (data === 'delivery_home') return initiateCheckout(ctx, 'home');

  // Confirmation commande
  if (data === 'confirm_order') return confirmOrder(ctx);

  // Annuler commande
  if (data === 'cancel_order') {
    ctx.session.checkoutDeliveryType = null;
    ctx.session.checkoutDeliveryAddress = null;
    await ctx.answerCbQuery('Commande annulée.');
    return ctx.reply('Commande annulée.', mainMenuKeyboard());
  }

  // Retour menu principal
  if (data === 'back_main') {
    await ctx.answerCbQuery();
    return ctx.reply('Menu principal :', mainMenuKeyboard());
  }

  // Admin : toggle produit
  if (data.startsWith('toggle_') && isAdmin(ctx)) {
    const productId = parseInt(data.slice(7), 10);
    return toggleProduct(ctx, productId);
  }

  // Admin : changer statut commande (format: status_<orderId>_<newStatus>)
  if (data.startsWith('status_') && isAdmin(ctx)) {
    const parts = data.split('_');
    const orderId = parseInt(parts[1], 10);
    const newStatus = parts[2];
    return updateOrderStatus(ctx, bot, orderId, newStatus);
  }

  // Admin : retour liste commandes
  if (data === 'admin_orders' && isAdmin(ctx)) {
    await ctx.answerCbQuery();
    return showAllOrders(ctx);
  }

  // Admin : retour liste produits
  if (data === 'admin_products' && isAdmin(ctx)) {
    await ctx.answerCbQuery();
    return showProductList(ctx);
  }

  await ctx.answerCbQuery();
});

// ─── Messages texte libres (flows multi-étapes) ───────────────────────────────
bot.on('text', async (ctx) => {
  // Ajout produit (admin)
  if (isAdmin(ctx) && ctx.session.addingProduct) {
    return handleAddProductStep(ctx);
  }

  // Saisie adresse de livraison
  if (ctx.session.awaitingAddress) {
    const text = ctx.message.text;
    if (text === '❌ Annuler') {
      ctx.session.awaitingAddress = false;
      ctx.session.checkoutDeliveryType = null;
      return ctx.reply('Commande annulée.', mainMenuKeyboard());
    }
    ctx.session.awaitingAddress = false;
    ctx.session.checkoutDeliveryAddress = text;
    return showOrderSummary(ctx);
  }
});

// ─── Gestion des erreurs ──────────────────────────────────────────────────────
bot.catch((err, ctx) => {
  console.error(`Erreur bot [${ctx.updateType}]:`, err.message);
});

// ─── Démarrage ────────────────────────────────────────────────────────────────
bot
  .launch({ dropPendingUpdates: true })
  .then(() => {
    console.log('🤖 Bot démarré avec succès !');
    console.log(`🔐 Admin ID : ${ADMIN_ID}`);
    console.log('💡 Envoyez /start dans Telegram pour commencer');
  })
  .catch((err) => {
    console.error('❌ Impossible de démarrer le bot :', err.message);
    process.exit(1);
  });

process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
