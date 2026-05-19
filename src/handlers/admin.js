const { productQueries, categoryQueries, orderQueries } = require('../database/db');
const {
  adminMenuKeyboard,
  adminProductKeyboard,
  orderStatusKeyboard,
  mainMenuKeyboard,
  cancelKeyboard,
} = require('../utils/keyboard');

const STATUS_LABELS = {
  pending:   '⏳ En attente',
  confirmed: '✅ Confirmée',
  shipped:   '🚚 Expédiée',
  delivered: '📬 Livrée',
};

const showAdminPanel = async (ctx) => {
  try {
    await ctx.reply('🔐 *Panel Admin*\n\nChoisissez une action :', {
      parse_mode: 'Markdown',
      ...adminMenuKeyboard(),
    });
  } catch (err) {
    console.error('showAdminPanel error:', err);
  }
};

const showProductList = async (ctx) => {
  try {
    const products = productQueries.getAll();

    if (!products.length) {
      return ctx.reply('Aucun produit enregistré.', adminMenuKeyboard());
    }

    await ctx.reply(
      `📋 *Produits* (${products.length}) :`,
      { parse_mode: 'Markdown' }
    );

    for (const product of products) {
      await ctx.reply(
        `${product.is_active ? '🟢' : '🔴'} *${product.name}*\n` +
          `📁 ${product.category_name}  |  💰 ${product.price.toFixed(2)} €`,
        { parse_mode: 'Markdown', ...adminProductKeyboard(product) }
      );
    }
  } catch (err) {
    console.error('showProductList error:', err);
  }
};

const toggleProduct = async (ctx, productId) => {
  try {
    productQueries.toggleActive(productId);
    const product = productQueries.getById(productId);
    await ctx.answerCbQuery(
      `Produit ${product.is_active ? '🟢 activé' : '🔴 désactivé'}`
    );
    await ctx.editMessageReplyMarkup(adminProductKeyboard(product).reply_markup);
  } catch (err) {
    console.error('toggleProduct error:', err);
    await ctx.answerCbQuery('Erreur.');
  }
};

const showAllOrders = async (ctx) => {
  try {
    const orders = orderQueries.getAll();

    if (!orders.length) {
      return ctx.reply('Aucune commande enregistrée.', adminMenuKeyboard());
    }

    await ctx.reply(
      `📦 *Toutes les commandes* (${orders.length}) :`,
      { parse_mode: 'Markdown' }
    );

    for (const order of orders) {
      const date = new Date(order.created_at).toLocaleDateString('fr-FR');
      await ctx.reply(
        `📦 *Commande #${order.id}*\n` +
          `👤 User : ${order.user_id}\n` +
          `📅 ${date}  |  ${STATUS_LABELS[order.status] || order.status}\n` +
          `💰 ${order.total.toFixed(2)} €  |  🚚 ${order.delivery_type === 'pickup' ? 'Retrait' : 'Domicile'}\n` +
          `📦 ${order.item_count} article(s)`,
        { parse_mode: 'Markdown', ...orderStatusKeyboard(order.id, order.status) }
      );
    }
  } catch (err) {
    console.error('showAllOrders error:', err);
  }
};

const updateOrderStatus = async (ctx, bot, orderId, newStatus) => {
  try {
    const order = orderQueries.getById(orderId);
    if (!order) return ctx.answerCbQuery('Commande introuvable.');

    orderQueries.updateStatus(orderId, newStatus);
    await ctx.answerCbQuery(`✅ Statut : ${STATUS_LABELS[newStatus]}`);
    await ctx.editMessageReplyMarkup(
      orderStatusKeyboard(orderId, newStatus).reply_markup
    );

    // Notify customer
    try {
      await bot.telegram.sendMessage(
        order.user_id,
        `📦 *Commande #${orderId} mise à jour*\n\nNouveau statut : ${STATUS_LABELS[newStatus]}`,
        { parse_mode: 'Markdown' }
      );
    } catch (notifyErr) {
      console.error('Client notification failed:', notifyErr.message);
    }
  } catch (err) {
    console.error('updateOrderStatus error:', err);
    await ctx.answerCbQuery('Erreur lors de la mise à jour.');
  }
};

// ─── Multi-step product creation ──────────────────────────────────────────────

const startAddProduct = async (ctx) => {
  try {
    ctx.session.addingProduct = { step: 'name' };
    await ctx.reply(
      '➕ *Ajouter un produit*\n\nÉtape 1/5 — Entrez le *nom* du produit :',
      { parse_mode: 'Markdown', ...cancelKeyboard() }
    );
  } catch (err) {
    console.error('startAddProduct error:', err);
  }
};

const handleAddProductStep = async (ctx) => {
  try {
    const state = ctx.session.addingProduct;
    if (!state) return;

    const text = ctx.message.text;

    if (text === '❌ Annuler') {
      ctx.session.addingProduct = null;
      return ctx.reply('Ajout annulé.', adminMenuKeyboard());
    }

    switch (state.step) {
      case 'name':
        state.name = text;
        state.step = 'description';
        await ctx.reply('Étape 2/5 — Entrez la *description* :', {
          parse_mode: 'Markdown',
        });
        break;

      case 'description':
        state.description = text;
        state.step = 'price';
        await ctx.reply('Étape 3/5 — Entrez le *prix* (ex: 19.99) :', {
          parse_mode: 'Markdown',
        });
        break;

      case 'price': {
        const price = parseFloat(text.replace(',', '.'));
        if (isNaN(price) || price <= 0) {
          return ctx.reply('❌ Prix invalide. Entrez un nombre positif (ex: 19.99)');
        }
        state.price = price;
        state.step = 'category';
        const categories = categoryQueries.getAll();
        const catList = categories.map((c) => `${c.id}. ${c.name}`).join('\n');
        await ctx.reply(
          `Étape 4/5 — Choisissez la *catégorie* (entrez le numéro) :\n\n${catList}`,
          { parse_mode: 'Markdown' }
        );
        break;
      }

      case 'category': {
        const catId = parseInt(text);
        const category = categoryQueries.getById(catId);
        if (!category) {
          return ctx.reply('❌ Numéro invalide. Entrez un numéro de la liste.');
        }
        state.categoryId = catId;
        state.step = 'photo';
        await ctx.reply(
          'Étape 5/5 — Entrez l\'URL de la photo (ou *skip* pour ignorer) :',
          { parse_mode: 'Markdown' }
        );
        break;
      }

      case 'photo': {
        const photoUrl = text.toLowerCase() === 'skip' ? null : text;
        const result = productQueries.create(
          state.name,
          state.description,
          state.price,
          state.categoryId,
          photoUrl
        );
        ctx.session.addingProduct = null;
        await ctx.reply(
          `✅ *Produit ajouté !*\n\n` +
            `🆔 #${result.lastInsertRowid}\n` +
            `📝 ${state.name}\n` +
            `💰 ${state.price.toFixed(2)} €`,
          { parse_mode: 'Markdown', ...adminMenuKeyboard() }
        );
        break;
      }
    }
  } catch (err) {
    console.error('handleAddProductStep error:', err);
    ctx.session.addingProduct = null;
    await ctx.reply('Erreur. Veuillez réessayer.', adminMenuKeyboard());
  }
};

module.exports = {
  showAdminPanel,
  showProductList,
  toggleProduct,
  showAllOrders,
  updateOrderStatus,
  startAddProduct,
  handleAddProductStep,
};
