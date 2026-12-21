## Préparer la playlist Steam

La [fiche des cinq cartes](fixtures/steam-awards-2026.json) contient le titre, la description, l’ordre des finalistes et leurs identifiants Steam. Dans le parcours de création habituel, créer la playlist privée, puis ajouter les cinq cartes dans cet ordre avec des visuels dont les droits sont validés. Chaque fiche de jeu est accessible à https://store.steampowered.com/app/ suivi de son appId. Les images provisoires de la recette sont réservées à l’aperçu.

Au déploiement, appliquer la migration additive avant de démarrer la nouvelle version. Toutes les cases sont initialement décochées. Dans Administration → Playlists, cocher « Mettre en avant » pour trois playlists publiques contenant au moins une carte. Explorer les trie par date de création décroissante, puis par identifiant décroissant. Décocher libère une place. Pour Steam, valider les visuels et publier avant de cocher la case, puis la décocher à la clôture.

**Recette locale.** Sur la base locale jetable pos_test migrée, définir DB_PORT, DB_USER, DB_PASSWORD et PREVIEW_OWNER_ID (utilisateur de test existant), puis exécuter `node docs/fixtures/preview-steam.mjs` depuis la racine. Cocher « Mettre en avant » depuis Administration → Playlists. Le fichier public/moment-steam.jpg généré est réservé à la recette.
