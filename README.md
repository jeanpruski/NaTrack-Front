# NaTrack

Suivi de la course, de la marche, de la natation, du vélo et du renforcement musculaire. Le logo NaTrack ramène à l’accueil en conservant les filtres de sport et de période. Sous les filtres, l’accueil présente directement les huit dernières séances visibles et le classement des séances partagées. **Activités** affiche les totaux de la sélection et regroupe les séances par jour. **Classement** affiche le podium puis le détail par membre. L’année en cours est présélectionnée. Sans connexion, **Tout** regroupe les cinq sports. Après connexion, le sport par défaut du compte s’applique à toutes les vues sportives, y compris les bilans des autres membres. Un filtre choisi manuellement ou précisé dans le lien reste prioritaire, y compris **Tout** (`mode=all`). Changer le sport par défaut dans **Mon compte** l’applique immédiatement. **Terrestre** limite la vue à la course et à la marche. Le classement affiche les trois médailles puis le même anneau NaTrack pour tous les autres membres. Choisir un prénom pour ouvrir son tableau de bord ou **Mon bilan** pour retrouver son propre historique avec Strava. Les profils donnent accès au calendrier, à l’historique et aux repères de distance.

Aperçus avec données fictives · [Ordinateur](docs/preview/ordinateur.png) · [Mobile](docs/preview/mobile.png) · [Tracé GPS](docs/preview/trace.png) · [Tracé sur mobile](docs/preview/trace-mobile.png) · [Renforcement](docs/preview/renforcement.png) · [Renforcement sur mobile](docs/preview/renforcement-mobile.png)

## Déploiement sur la base existante

L’API est dans le dépôt voisin `natrack-back`. Les deux dépôts se déploient séparément. Ne pas publier le nouveau front avant la migration et l’API.

1. Désactiver les tâches cron `bot-daily.js` et `bot-challenges-daily.js`. Dans `natrack-back` sur l’hébergement, lancer `npm run backup` avant toute migration. Vérifier et mettre en lieu sûr l’archive SQL sans bots selon les instructions du `README.md` de l’API.
2. Lancer `npm run purge-bots` pour simuler la suppression. Si des tables MyISAM sont signalées, suspendre les écritures et les convertir avec `npm run purge-bots -- --prepare`. Vérifier à nouveau la simulation avant `npm run purge-bots -- --apply`. Les bots et leurs séances sont supprimés définitivement. La sauvegarde conserve les douze personnes, dont les quatre profils hors classement.
3. Exécuter `migrate-walk.sql` sur la base actuelle. Le script ajoute `walk` à l’ENUM éventuel et `duration_s` nullable, sans supprimer les anciennes tables ou sessions.
4. Exécuter ensuite `migrate-strava.sql` sur la même base pour les titres et les notifications en attente, puis `migrate-strength.sql` pour le type `strength`. Exécuter `migrate-team.sql`, `migrate-team-route.sql`, `migrate-team-csv.sql` puis `migrate-sync-visibility.sql` pour les préférences et les partages de l’équipe.
5. Lancer `npm run team` dans le dossier de l’API. Au premier passage, vérifier les huit membres, les quatre profils hors classement et les 127 courses d’Antoinette à reclasser. Puis lancer `npm run team -- --apply`. La commande refait une sauvegarde avant de modifier la base. Les sept nages d’Antoinette et de Camille restent en natation.
6. Appliquer `migrate-account.sql` dans la base NaTrack. Déployer l’API avec `account.js`, `sessions.js`, `strava-activities.js`, `route-analysis.js` et les deux scripts de tâches planifiées désactivés.
7. Vérifier `/api/health` puis déployer le front. Le workflow de la branche `master` publie le build React.
8. Vérifier la connexion d’un compte, la saisie manuelle et un import sur le profil du propriétaire. La [fiche Strava](docs/strava/DEVELOPER_PROGRAM_SUBMISSION.md) décrit les flux.

## Utilisation

Les onglets Récaps, Calendrier et Explorer utilisent les filtres de sport et de période du profil. Récaps ouvre l’année par défaut et conserve les volumes par sport, les statistiques, le rythme et l’historique. Le suivi des chaussures reste accessible depuis **Mon compte → Chaussures**. Pour un seul sport, le graphique indique le meilleur mois ou la meilleure semaine selon la mesure sélectionnée. Les repères de course comparent, pour chaque distance, les meilleurs efforts mesurés par Strava et les séances de cette distance exacte quand aucun effort n’est fourni pour la séance. Si aucun chrono précis n’est disponible, une sortie proche peut apparaître avec sa distance réelle. Toucher un repère ouvre la séance et ses temps par distance. Les repères ne dépendent pas du chargement des tracés GPS.

Le calendrier (`?vue=calendrier`) montre le tracé disponible ou le pictogramme du sport. Cliquer sur une journée pour sélectionner sa fiche, puis sur **Voir la séance**. Sur un téléphone, une touche ouvre directement la séance. Si plusieurs activités sont enregistrées le même jour, choisir celle à ouvrir.

Le bilan et la carte (`?vue=carte`) s’ouvrent sur le dernier tracé GPS du sport et de la période choisis. Le bouton **Voir tous les tracés** cadre tous les parcours de la sélection, même après avoir isolé un parcours. La cible revient au plus récent. La liste présente les parcours par date de dernière sortie, avec un tri facultatif **Par fréquence**. Les parcours Strava sont privés par défaut. Les GPX explicitement partagés restent accessibles aux membres connectés. La fréquence compte les séances distinctes traversant chaque zone. Deux parcours sont regroupés s’ils correspondent au même sport et présentent des distances, des points de départ, d’arrivée et des passages intermédiaires proches dans le même sens. Cette détection est approximative.

Les chiffres du bilan et du groupe viennent de NaTrack. La géométrie des séances liées à Strava est chargée séparément par année via `/me/route-previews`. Le serveur conserve temporairement ces aperçus en mémoire pendant 20 minutes au maximum. Le détail demande les flux d’allure et d’altitude disponibles. **Comparer deux passages** apparaît lorsqu’une autre séance Strava chronométrée du profil correspond dans la sélection. Les temps intermédiaires utilisent les kilomètres complets fournis par Strava. Un tracé sans mesures garde sa carte. Une panne GPS laisse les données de séance accessibles.

Le bloc **Fréquence cardiaque** se trouve uniquement dans **Mon bilan** pour un compte connecté à Strava. **Activer et importer** enregistre les moyennes et les pics des séances déjà liées pour l’année choisie. Les prochaines synchronisations les actualisent. **Gérer** permet de reprendre une autre année ou de désactiver le suivi en supprimant les mesures de NaTrack.

La courbe suit la période et le sport. En vue **Tout** ou **Terrestre**, choisir un sport dans le bloc. La moyenne donne le même poids à chaque séance mesurée. La comparaison partage en deux l’intervalle entre les dates de la première et de la dernière mesure. Elle retient les allures à ± 5 % de la médiane du sport, sauf en renforcement où toutes les séances mesurées comptent. Il faut au moins trois séances comparables dans chaque moitié. Le terrain et les conditions peuvent varier.

Après connexion, les lignes du membre sont surlignées dans le fil et le classement. Dans **Mon bilan**, le bloc **Rythme hebdomadaire** suit les filtres de sport et de période. Les moyennes incluent toutes les semaines du lundi au dimanche touchées par la période, même partielles ou sans séance, jusqu’à aujourd’hui au plus tard. Pour tout l’historique, le calcul commence à la première séance visible. Le graphique compte les séances par jour de la semaine et souligne en vert les jours les plus fréquents. La meilleure série compte les semaines actives consécutives.

L’historique est replié à l’ouverture de chaque bilan, même sans connexion. Cliquer sur **Historique** en bas de page pour consulter les séances. La liste reste ouverte pendant les changements de filtre sur le même profil.

### Explorer et bilans

L’onglet **Explorer** apparaît dès qu’un parcours GPS est accessible dans l’historique de la personne. Les filtres sportifs dépendent des tracés de la période sélectionnée. **Terrestre** apparaît si la course et la marche ont toutes les deux des tracés. Les séances sans GPS restent dans Récaps et Calendrier.

- **Nouveaux chemins** compare chaque sortie aux tracés disponibles plus anciens du même sport, toutes années confondues. Le premier tracé constitue la référence. L’estimation échantillonne le parcours tous les 15 m environ, tolère 35 m de décalage et retient les portions nouvelles d’au moins 60 m. Les passages répétés au cours de la même sortie sont comptés selon la distance parcourue. La relecture suit la distance GPS à vitesse constante.
- **Villes et pays** estime une seule ville par sortie avec la localité la plus souvent proche des points du tracé, à 20 km au maximum. Le pays est celui de la localité. Les secteurs regroupent les passages par zones d’environ 600 m, une fois par séance. Les positions et les noms sont indicatifs. Les calculs restent dans le navigateur et n’utilisent que les tracés autorisés. Les fichiers publics de référence sont indépendants des séances. Sources et licences dans [public/atlas/SOURCES.txt](public/atlas/SOURCES.txt), préparation avec `scripts/atlas.py`.
- L’onglet **Récaps** inclut toutes les séances visibles, même manuelles ou sans GPS. Les distances et durées proviennent de NaTrack. La variation compare le total à la période civile précédente. Le classement du mois porte sur les séances partagées. Les comparaisons de temps et d’allure utilisent les séances chronométrées.
- La cloche affiche les 40 derniers encouragements reçus sur les séances publiques du compte connecté. L’API `GET /me/like-notifications` est relue chaque minute quand la page est visible. L’ouverture marque les identifiants comme lus sur ce navigateur et pour ce compte uniquement.

### Mon compte

En haut à droite, la photo, la roue dentée ou l’initiale ouvrent **Mon compte**. **Profil** permet de modifier le nom affiché et le sport par défaut. Le lien du bilan reste stable. La photo est recadrée et réduite sur l’appareil avant enregistrement. Chaque nouvelle photo est privée par défaut. Le titulaire voit sa photo dans le fil, le classement, le podium, le bilan et les fiches de séance. À ces endroits, cliquer sur la photo pour l’agrandir. Cocher la case de partage puis enregistrer pour la rendre visible à tous à ces mêmes endroits. **Sécurité** demande le mot de passe actuel et déconnecte les autres appareils après modification.

**Chaussures** suit une paire active. Indiquer son modèle, la date de début, un objectif en kilomètres et, si nécessaire, les kilomètres déjà parcourus avant cette date. Le compteur ajoute toutes les courses depuis la date incluse, indépendamment de la période sélectionnée. Le bilan public ne compte que les courses visibles et le kilométrage initial. Remplacer ou retirer la paire conserve les séances.

### Activités et droits

Les séances manuelles des huit membres de l’équipe sont publiques. Les autres comptes conservent leur historique privé. Le formulaire propose par défaut la marche à Antoinette et la course à Camille. Une fois connecté, utiliser le bouton **Ajouter** pour saisir une séance, ou **Mon compte → Voir mon bilan** pour consulter et modifier son historique. Le gestionnaire désigné dans l’API peut aussi modifier ou supprimer les séances publiques des autres membres, y compris les séances synchronisées. Ouvrir la fiche depuis le fil, le calendrier ou l’historique, puis utiliser le crayon ou la corbeille dans la barre du haut. La suppression demande une confirmation. Ces actions modifient uniquement NaTrack. Une synchronisation peut rétablir les valeurs de Strava ou réimporter une séance supprimée. Les copies de fichiers partagées restent en lecture seule.

Dans **Mon compte → Strava**, connecter Strava pour les nouvelles séances ou lancer une récupération des 30 derniers jours, limitée aux 200 dernières activités. Les randonnées sont comptées comme marches. Le réglage **Mon compte → Partages → Rendre publiques mes séances synchronisées** s’applique à tout l’historique lié et aux nouvelles séances, y compris « Moi uniquement ». Il est désactivé par défaut pour les nouveaux comptes. Les six membres déjà liés ont donné leur accord selon l’administrateur. Une fois le partage activé, même sans connexion, le fil, les profils et le classement utilisent le prénom, le jour, le sport, la distance et la durée. Le titre, les horaires et l’identifiant externe restent réservés au propriétaire. L’accès aux tracés demande un accord distinct. Décocher la case retire les résumés publics au prochain chargement, sans effacer les séances.

### Gérer la liaison Strava d’un profil

Seul un administrateur actif voit **Compte** à côté d’**Importer** et **Exporter** sur le profil d’un membre. **Vérifier la liaison** teste l’accès aux activités sans importer de séance. **Synchroniser les 30 jours** récupère les nouvelles sorties et applique les corrections de Strava aux séances liées (200 activités maximum). **Compléter l’année** conserve les distances des séances déjà liées et rapproche les nouvelles activités des saisies manuelles. L’administrateur reçoit les compteurs d’import. Ces actions ne donnent aucun droit GPS.

En cas d’absence de liaison ou d’autorisation révoquée, utiliser **Copier le lien de connexion**. Le lien du profil ouvre une invitation NaTrack. La personne se connecte à son propre compte et valide elle-même la demande sur Strava. Copier le lien ne déclenche aucun envoi.

### Demander les tracés d’un membre

Une fois connecté, choisir **Demander ses tracés** sur le profil d’un membre lié à Strava ou sur une de ses séances synchronisées. La personne reçoit une pastille sur son compte. Dans **Mon compte → Partages → Partage des tracés GPS**, elle peut accepter, refuser ou retirer l’accès. Le demandeur peut annuler sa demande. L’autorisation est individuelle et à sens unique. Les changements sont vérifiés après chaque action, au retour dans l’onglet et toutes les minutes.

Le membre autorisé peut voir le tracé simplifié des séances synchronisées passées et futures dont le résumé est publié, dans le bilan, le calendrier, la carte et les fiches. Les séances « Moi uniquement » et les visibilités inconnues sont exclues. Les [zones masquées sur Strava](https://support.strava.com/en-us/articles/15402012-how-do-i-edit-my-map-visibility-on-strava) ne sont pas automatiquement masquées sur NaTrack. Toute autorisation nécessite un choix du propriétaire, même pour l’administrateur. Pour le périmètre d’accès et la capacité déclarée de l’application, voir les [conditions Strava, articles 5.13 et 6](https://www.strava.com/legal/api_policy).

**Retour** reprend la dernière vue visitée dans NaTrack avec ses filtres, la recherche, les lignes supplémentaires et la position. Une ouverture directe du profil renvoie à l’accueil.

Dans **Ajouter → Renforcement** (« Renfo » sur mobile), saisir la date et la durée totale, repos compris. Le filtre **Renforcement** affiche les durées, le nombre de séances et le classement par temps cumulé. En vue **Tout**, le bouton **Durée** du graphique permet de comparer les cinq sports. Le renforcement contribue au temps total et aux jours actifs. Les moyennes de distance et de vitesse, les kilomètres et le suivi des chaussures conservent leurs sports respectifs.

Strava synchronise les séances de musculation (`WeightTraining`), les entraînements (`Workout`) et le Pilates (`Pilates`) en renforcement. La durée écoulée est prioritaire pour ce sport, avec le temps de déplacement en repli. Dans l’historique, **Détails → Actualiser la séance** permet de reprendre les valeurs de Strava.

Ouvrir une séance dans le fil, l’historique ou le calendrier. Quand plusieurs séances se trouvent le même jour, choisir celle à afficher. Depuis **Mon bilan**, ouvrir la séance pour afficher le parcours d’une sortie liée à Strava. La connexion Strava doit être active. Les coordonnées sont chargées à la demande, sans enregistrement dans la base. Le fond OpenStreetMap est facultatif. Son activation communique les zones affichées au service de cartographie jusqu’à sa désactivation, au rechargement de la page ou à la déconnexion. Les activités sans GPS gardent leurs statistiques.

Pour une saisie NaTrack, **Ajouter un parcours GPX** permet de prévisualiser le trajet avant de confirmer son partage avec les membres actifs connectés. Seules les coordonnées sont conservées. Pour le retirer, modifier la séance et cocher **Retirer le tracé à l’enregistrement**. Un administrateur peut gérer les séances NaTrack de l’équipe. Chaque membre peut modifier les siennes.

Le webhook existant `/api/strava/webhook` reçoit aussi les modifications et suppressions. Une suppression confirmée ou un passage à un sport non suivi retire la séance liée. Les saisies manuelles indépendantes restent intactes. Au retour sur l’onglet, le profil personnel recharge les données NaTrack.

[Strava signale les changements de titre, de sport et de confidentialité](https://developers.strava.com/docs/webhooks/). Pour une correction de distance ou de durée, utiliser **Détails de la séance → Actualiser la séance**, quelle que soit sa date. La synchronisation reprend les valeurs de Strava, même si la séance a été modifiée dans NaTrack.

Pour la course, la marche et la natation, la date et la distance suffisent une fois le sport choisi. On peut ajouter une durée pour obtenir la vitesse ou choisir **Saisir une vitesse** en km/h pour calculer la durée. Par exemple, 5 km à 10 km/h donnent 30 min. Avec Strava, NaTrack utilise d’abord le temps de déplacement, puis le temps écoulé, puis la vitesse moyenne avec la distance. La vitesse moyenne est égale à 3,6 fois le total des mètres chronométrés divisé par les secondes correspondantes. Une durée inconnue est affichée par un tiret.

## Reprendre l’historique

Une notification Strava fournit l’identifiant de la sortie. L’API NaTrack récupère les valeurs et les enregistre dans MySQL. Le fil, le classement, le calendrier et les graphiques chargent ensuite les séances depuis NaTrack. La consultation du tracé d’une séance Strava demande la géométrie à Strava.

Pour retrouver des durées ou des sorties manquantes, choisir **Mon compte → Strava → Compléter une année depuis Strava**. Cette action ponctuelle complète uniquement les durées manquantes des séances liées de même date et sport. Elle ajoute les séances absentes et conserve les distances des séances déjà liées. Les saisies manuelles suivent les règles de rapprochement ci-dessous. Aucune séance n’est supprimée. La synchronisation des 30 derniers jours et l’actualisation d’une activité restent disponibles pour reprendre les corrections de Strava.

Dans **Mon compte → Données → Importer**, choisir le fichier `activities.csv` extrait de l’archive Strava. Vérifier l’aperçu en particulier pour les distances. NaTrack reconnaît les en-têtes français et anglais. Si « Distance » apparaît deux fois, la seconde valeur est en mètres. Une colonne « Distance » unique dans l’archive Strava est interprétée en kilomètres par défaut. Le sélecteur d’unité permet de corriger cette valeur avant l’import. Les autres sports et les lignes invalides sont comptés séparément des séances retenues.

- Pendant un import CSV, un identifiant Strava connu complète la durée si elle manque. Les autres données déjà saisies sont conservées.
- Pour un fichier avec identifiants Strava, cocher **Associer automatiquement** pour rapprocher les correspondances uniques. Sans cette option, NaTrack demande une décision pour chaque rapprochement avec une saisie manuelle.
- Pour le renforcement, les colonnes `Date,Type,Durée (s)` suffisent. La durée doit être positive. L’export laisse la distance et la vitesse vides.
- Pour les sports à distance, le CSV NaTrack accepte aussi l’ancien format `Date,Métrage (m),Type`. Une durée en secondes ou au format `HH:MM:SS` et une vitesse en km/h sont facultatives. En l’absence de durée, une vitesse renseignée permet de la calculer. Une ancienne ligne sans sport est traitée comme de la natation.
- L’import fonctionne par lots de 200 lignes. Après une interruption, relancer le même fichier pour traiter la suite. **Tout exporter** télécharge l’historique personnel. **Exporter** sur un profil suit les filtres de période et de sport.

## Imports à vérifier

Pour une nouvelle activité Strava, NaTrack regarde les saisies manuelles de la même personne, du même sport et du même jour local. Une distance unique à 5 % près de la saisie manuelle, avec un écart maximal de 1 km, permet une association automatique. La durée ne sert jamais à identifier une activité. Une saisie de renforcement, un tracé GPX manuel ou deux activités susceptibles de correspondre à la même saisie nécessitent un choix.

En cas de doute, la fenêtre **Imports à vérifier** s’ouvre après la synchronisation ou le fichier. Pour les notifications reçues en arrière-plan, le bouton **Activités Strava à vérifier** apparaît sur la page et dans **Mon compte**. Le titulaire peut choisir pour ses séances. Un administrateur actif peut aussi traiter les demandes des membres qui publient leurs résumés.

- **Mettre à jour la sélection** conserve la séance NaTrack choisie et ses « J’aime ». La distance et le temps viennent de Strava. Un temps absent laisse la durée existante intacte. La liaison remplace le GPX manuel éventuel et applique les réglages de visibilité Strava du compte.
- **Créer une nouvelle séance** garde les saisies existantes et ajoute une activité distincte.
- **Ne pas importer** mémorise le refus pour cette activité, y compris lors des synchronisations suivantes.

Fermer la fenêtre reporte la décision. Les activités en attente ne comptent pas dans les totaux.

## Développement

`npm ci` puis `npm start`. Pour tester avec l’API locale, régler `REACT_APP_API_BASE=http://localhost:3001/api` dans `.env.development.local` et autoriser l’origine du front dans `CORS_ORIGIN`. Vérifier cette variable avant les écritures, car le proxy par défaut cible le site hébergé.

`CI=true npm test -- --watchAll=false --runInBand` exécute les tests. `npm run build` crée la version optimisée.

Les routes sont `/`, `/activites`, `/classement`, `/user/:slug` et l’archive `/events`. Les liens acceptent `mode=all|land|run|walk|swim|strength` et `range=month|3m|6m|all|AAAA`. Le filtre propose l’année en cours, même avant la première séance, et les autres années avec une activité visible pour le profil ou l’équipe et le sport sélectionnés. Une année devenue indisponible ramène à l’année en cours. Le choix explicite de tout l’historique est conservé dans le lien avec `range=all`.

### Partager un fichier avec l’équipe

Chaque membre connecté retrouve ses séances Strava dans son fil chronologique et dans **Mon bilan**. Le cadenas signale une séance dont le résumé est privé. Le résumé public actualisé est prioritaire sur un fichier partagé pour éviter un double comptage. Si le propriétaire a partagé un relevé de fichier pour la même séance, son fil affiche une seule ligne et ouvre son détail privé. Lorsque les résumés publics sont désactivés, les membres actifs peuvent importer leur fichier original `activities.csv` et cocher le partage. Le fil, le classement et les profils de l’équipe connectée utilisent alors la date, le sport, la distance et la durée fournis dans le fichier, sans titre, heure précise, identifiant externe ni tracé. Ces valeurs sont indépendantes des mises à jour automatiques. Une suppression de la séance retire aussi le relevé. Un nouvel import avec partage remplace les valeurs des lignes correspondantes. Le partage n’est pas proposé sur un réexport NaTrack.

Pour retirer tous ses relevés, ouvrir **Mon compte → Partage de mes fichiers avec l’équipe → Retirer mes partages de fichiers**. Les séances personnelles sont conservées. Le serveur requiert la migration `migrate-team-csv.sql`.
