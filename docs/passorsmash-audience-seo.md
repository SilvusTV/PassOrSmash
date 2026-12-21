# Pass or Smash : mesure du jeu et référencement

## Mise en ligne : ordre des vérifications

1. Dans GA4, **Administration → Flux de données → flux Web PassOrSmash** : vérifie que l’ID du flux correspond à `VITE_GOOGLE_ANALYTICS_ID` en production. La variable existante ne change pas ; aucun ID de secours ni autre tag n’est ajouté.
2. Sur le flux PassOrSmash, les **pages vues automatiques liées à l’historique
   du navigateur ont déjà été désactivées** : Inertia envoie ses pages vues à
   la main avec `send_page_view: false`. Laisse les autres mesures améliorées
   inchangées et n’ajoute pas un deuxième script gtag ou GTM.
3. Déploie pendant une courte fenêtre. Applique d’abord la migration `1793802000000_create_site_seo_table`, puis redémarre la nouvelle version. Aucune playlist n’est modifiée par la migration. Sur une fenêtre de test, ouvre **Realtime** ou **DebugView** via Tag Assistant, vérifie que tu regardes le bon flux, puis ouvre une playlist publique à partir d’un lien balisé. Ne change pas le mode debug pour le public par défaut.
4. Vérifie : avant accord, aucune requête Analytics ; après accord, une seule `page_view` par écran public ; une `playlist_start` en arrivant sur une playlist ; un premier vote, les votes suivants puis une fin de partie. Fais un rejeu, refuse depuis « Gérer les cookies », et vérifie que le jeu fonctionne toujours sans collecte. Contrôle les requêtes réelles dans Network/Tag Assistant et pas uniquement la présence de la balise ; un bloqueur peut aussi empêcher la collecte.
5. Pour l’attribution : dans **Acquisition du trafic**, filtre sur source/support _de la session_ et vérifie la campagne une fois les données traitées. Un lien de test qui porte `utm_source=youtube&utm_medium=social&utm_campaign=steam_awards_2026&utm_content=short_1` est suffisant. Pas d’UTM pour le maillage interne. La préférence est enregistrée localement ; les UTM ne sont lus qu’après accord sur la première page publique mesurée, ne sont pas propagés dans les liens internes et n’apparaissent ni dans la canonique ni dans le partage. Si le visiteur quitte la page d’arrivée avant de consentir, le canal de cette entrée n’est pas garanti. N’utilise que des jetons de campagne, jamais de nom, d’adresse e-mail ou d’identifiant de joueur.

Aide officielle : [pages vues manuelles](https://developers.google.com/analytics/devguides/collection/ga4/views), [mesure des applications monopages](https://developers.google.com/analytics/devguides/collection/ga4/single-page-applications), [acquisition du trafic](https://support.google.com/analytics/answer/12923437).

## Quoi lire

| Événement             | Ce qu’il compte                                                                                                                            |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `page_view`           | Arrivée ou changement d’écran public, après consentement. Pas les écrans privés ou d’administration, ni les écrans de jeu sur la même URL. |
| `home_play_click`     | Clic sur le bouton de jeu existant côté accueil.                                                                                           |
| `play_cta_click`      | Clic vers un jeu depuis le guide ou Explorer, avec le placement (`hero`, `suggestions`, `spotlight`, `catalogue`).                         |
| `playlist_start`      | Affichage d’une playlist publique jouable ou clic sur Rejouer. Ce n’est pas un vote.                                                       |
| `playlist_first_vote` | Premier vote confirmé par le serveur pour cette partie.                                                                                    |
| `playlist_vote`       | Vote effectivement inséré, avec position et choix. Un rejet ne compte pas.                                                                 |
| `playlist_complete`   | Dernier vote confirmé lorsque toutes les cartes de la partie ont un vote accepté.                                                          |
| `playlist_link_copy`  | Copie effective du lien de la playlist publique. Ce n’est pas un clic sur un partage.                                                      |

Les événements de jeu renseignent `playlist_id` (ID public stable).
Les pages de jeu sont regroupées sous `/p/playlist` dans GA4 ; aucun titre ou
slug de playlist n’est envoyé. Leurs URLs et canoniques publiques, elles,
ne changent pas. Les ouvertures
renseignent `origin`. Ni
l’identifiant du compte, ni celui du navigateur ou de la partie n’est transmis
par ces événements. La mesure ne représente que les visiteurs ayant accepté ;
une partie commencée avant accord n’est pas reconstituée.

Dans GA4, **`playlist_complete` est déjà marqué comme événement clé**. Les
dimensions à portée événement `playlist_id`, `origin` et `placement` sont
déjà créées sur le flux du site ; elles ne recréent pas l’historique. Dans une
exploration de l’entonnoir, compare ouverture, premier vote et fin par canal
et appareil.
Ne divise pas aveuglément les fins de partie par les débuts de l’ancien suivi :
les instruments, le périmètre et le consentement ont changé. Compare des
fenêtres entièrement postérieures à la mise en ligne. L’exploration GA4 mesure
des utilisateurs qui franchissent les étapes, pas des identifiants de partie.

## Administration : personnaliser le référencement

- Ouvre **Administration → Référencement**. Choisis l’accueil, le guide du jeu ou
  Explorer pour modifier le titre SEO, la description et l’URL HTTPS de partage.
  Un texte laissé vide reprend le défaut. Les textes saisis sont du texte
  simple : aucun HTML ni script n’est exécuté.
- Dans le **guide du jeu**, le titre visible, l’introduction, le bouton et son
  lien, ainsi que l’ordre des trois suggestions sont modifiables. Sans
  destination choisie, le bouton ouvre Explorer.
- Dans **Explorer**, choisis le titre des « Playlists du moment » et,
  séparément, une éventuelle playlist à la une du catalogue. Les cases
  **Administration → Playlists → Mettre en avant** pilotent toujours le bloc
  des playlists du moment. Une playlist ne s’affiche pas deux fois. La mise
  en avant du catalogue auparavant fixe disparaît tant qu’aucune playlist
  n’est choisie : pour conserver « Chiens adorables » à la une, sélectionne-la
  une fois ici. Elle reste publique et présente dans le catalogue dans tous les cas.
- Depuis une fiche **Administration → Playlists → Référencement de cette
  playlist**, tu peux personnaliser ses métadonnées, son introduction et ses
  liens vers d’autres jeux. Les recommandations ne peuvent viser que des
  playlists publiques et non vides ; une sélection retirée du public disparaît
  automatiquement. Aucun jeu n’est épinglé par défaut. Les slugs n’ont pas à
  changer.

Premiers champs à renseigner si tu veux mettre en valeur ces sélections :

- **GTA VI personnages** : « Smash or Pass GTA VI : quels personnages tu valides ? »
  avec une description sur Jason, Lucia et les personnages annoncés ;
  relie les autres sélections GTA VI si elles sont publiques.
- **Chiens adorables** : « Smash or Pass chiens : quels chiens adores-tu ? »
  avec une description sur les choix photo et le vote sans compte.
- **Guide** : sélectionne les deux playlists ci-dessus en suggestions. Garde
  le bouton vers Explorer si tu veux laisser le choix du thème au visiteur.

## Référencement : valider après la mise en ligne

- Accueil conservé ; `/jeu-smash-or-pass` reste distinct, avec l’intention « jouer
  en ligne, en français et sans compte » et des règles immédiatement utiles.
  Les liens du guide sont de vrais liens accessibles sans JavaScript.
- Maillage vers les sélections publiques et jouables. Les pages GTA VI,
  Chiens adorables et les règles ne créent pas de nouveaux slugs : vérifier
  l’URL exacte du sitemap et la canonique déclarée, y compris les `%3A` dans
  les slugs historiques. Les versions UTM et non encodées ne sont pas des pages
  à indexer séparément.
- Dans Search Console, inspecte l’accueil, le guide et les sélections
  Personnages GTA VI et Chiens adorables. Vérifie le HTML rendu et la canonique,
  puis demande l’indexation des deux pages prioritaires si pertinent. Le sitemap
  reste à `/sitemap.xml` : s’il est déjà lu avec succès, pas besoin de le
  resoumettre à chaque changement. Contrôle que les playlists privées et vides
  n’y figurent pas.
- À quatre semaines : compare clics, impressions et CTR hors marque sur les
  requêtes « smash or pass », « en ligne », « en français », en segmentant
  mobile et ordinateur. Croise avec GA4 sans assimiler clics Google, sessions et
  parties. Pas de promesse de classement ni d’indexation immédiate.

Aide officielle : [bonnes pratiques SEO](https://developers.google.com/search/docs/fundamentals/seo-starter-guide), [sitemaps](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).
