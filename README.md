# Telegram Shop Bot

Bot Telegram de boutique complet — Node.js + Telegraf v4 + SQLite.

## Installation

```bash
npm install
```

## Configuration

Éditez `.env` :

```env
BOT_TOKEN=<token obtenu via @BotFather>
ADMIN_ID=<votre ID Telegram — @userinfobot pour le trouver>
NODE_ENV=development
```

## Lancement

```bash
npm start          # production
npm run dev        # avec rechargement automatique (nodemon)
```

## Fonctionnalités client

| Bouton | Action |
|--------|--------|
| 🛍 Catalogue | Parcourir les catégories et produits |
| 🛒 Mon Panier | Voir/modifier le panier, accéder au checkout |
| 📦 Mes Commandes | Historique des commandes avec statuts |
| 💬 Support | Coordonnées du support |

### Flux d'achat
1. **Catalogue** → choisir une catégorie → voir les produits avec photo
2. **Ajouter au panier** via le bouton inline sous chaque produit
3. **Mon Panier** → ajuster quantités (➖/➕) ou supprimer (🗑)
4. **Checkout** → choisir retrait ou livraison à domicile
5. **Récapitulatif** → confirmer → numéro de commande unique

## Fonctionnalités admin

Commande d'accès : `/admin`

| Bouton | Action |
|--------|--------|
| ➕ Ajouter un produit | Flow 5 étapes : nom → description → prix → catégorie → photo |
| 📋 Liste des produits | Voir tous les produits avec bouton activer/désactiver |
| 📦 Toutes les commandes | Voir toutes les commandes avec bouton de changement de statut |

### Cycle de statut commande
`⏳ En attente` → `✅ Confirmée` → `🚚 Expédiée` → `📬 Livrée`

Le client reçoit une notification Telegram à chaque changement.

## Base de données

Fichier SQLite créé automatiquement dans `data/shop.db`.

Données de démo insérées au premier démarrage :
- 3 catégories : Électronique, Vêtements, Livres
- 6 produits (2 par catégorie)

## Structure

```
src/
├── bot.js                  # Point d'entrée, routing
├── database/db.js          # SQLite, schéma, seed, queries
├── handlers/
│   ├── start.js            # /start et support
│   ├── catalog.js          # Catalogue et produits
│   ├── cart.js             # Panier
│   ├── order.js            # Checkout et historique
│   └── admin.js            # Panel admin
├── middlewares/session.js  # Session en mémoire
└── utils/keyboard.js       # Tous les claviers Telegraf
```
