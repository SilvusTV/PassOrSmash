# Votes agrégés par playlist

Le mode est réglable par playlist dans Administration → Playlists → Modifier. Décochez « Suivi individuel des votes » pour le désactiver. Le suivi individuel est activé par défaut, sans changement pour les playlists existantes. Le réglage s’applique aux prochains votes et ne supprime aucun historique existant. Les compteurs sont conservés dans les deux modes.

- Le clic ne transmet au point d'entrée de vote que l'identifiant de la carte et le choix. La protection CSRF habituelle s'applique, mais l'application n'enregistre qu'une incrémentation de compteur sur la carte : aucune ligne dans `votes`, aucun reçu en session, aucun identifiant de votant ni heure individuelle. Le navigateur n'affiche pas l'historique des choix.
- Ni la page de jeu ni ses événements de jeu ne partent dans GA4 dans ce mode, même si le visiteur a accepté la mesure. L'ancien point d'entrée est bloqué pour ces playlists et le point d'entrée agrégé refuse les playlists privées ou standard.
- Vérifier sur l'infrastructure que le corps des requêtes à `POST /vote/aggregate` et les en-têtes d'identité ne sont pas collectés par le proxy, l'APM ou les journaux. Ne pas stocker d'images chez un tiers pour un lancement sensible. Du fait de l'absence de suivi individuel, une même personne peut rejouer ; ce sont des scores indicatifs, pas une mesure de votants uniques ni un sondage.
- Avant un éventuel retour à l'ancien code, rendre privées toutes les playlists agrégées. L'ancienne version ne sait pas séparer les deux modes.
