## Préparer la playlist Steam

La [fiche des cinq cartes](fixtures/steam-awards-2026.json) contient le titre, la description, l’ordre des finalistes et leurs identifiants Steam. Dans le parcours de création habituel, créer la playlist privée, puis ajouter les cinq cartes dans cet ordre avec des visuels dont les droits sont validés. Chaque fiche de jeu est accessible à https://store.steampowered.com/app/ suivi de son appId. Les images provisoires de la recette sont réservées à l’aperçu.

Après validation éditoriale, rendre la playlist publique et renseigner son identifiant réel dans STEAM_AWARDS_PLAYLIST_ID dans l’environnement du site. Recharger la configuration applicative. Sans identifiant configuré ou sans carte jouable et publique, Explorer omet la mise en avant. Les sélections et leur ordre sont définis dans app/services/explore_spotlights.ts. Dès le 2 janvier 2027 à 18 h UTC, toute nouvelle réponse Explorer replace Steam dans le catalogue ordinaire.

**Recette locale.** Sur la base locale jetable pos_test migrée, définir DB_PORT, DB_USER, DB_PASSWORD et PREVIEW_OWNER_ID (utilisateur de test existant), puis exécuter `node docs/fixtures/preview-steam.mjs` depuis la racine. Reporter l’identifiant affiché dans le .env local et relancer le serveur. Le fichier public/moment-steam.jpg généré est réservé à la recette.
