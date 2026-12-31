# Prochain arrêt recharge : installation

Contenu : `site/` (l'app), `maj.py` (lecture de la base nationale des bornes), `.github/workflows/bornes.yml` (mise à jour automatique).

## Étape 1 : mettre l'app en ligne (sans Google)
1. Sur GitHub, crée un dépôt **public** nommé `arrets-recharge`, branche `main`. (Les pages gratuites demandent un dépôt public. N'y mets jamais ta clé Google.)
2. Dans le dépôt : **Settings > Pages > Source > GitHub Actions**.
3. **Add file > Upload files** : glisse le dossier `site` et les fichiers `maj.py` et `LISEZMOI.md`, puis valide.
4. Le dossier `.github` est caché sur Mac et Windows, donc crée le fichier à la main : **Add file > Create new file**, nom `.github/workflows/bornes.yml`, colle le contenu du fichier `bornes.yml` fourni, puis valide.
5. Onglet **Actions** : attends la pastille verte. Ouvre l'étape « python maj.py » : elle liste chaque aire et ses bornes. Copie cette liste à Claude pour corriger les aires marquées « AUCUNE BORNE TROUVEE ».
6. L'app est à l'adresse `https://6mmyg6hvfn-cmd.github.io/arrets-recharge/`.

## Étape 2 : la clé Google
1. Va sur https://console.cloud.google.com, crée un projet `arrets-recharge` et associe un compte de facturation (carte demandée).
2. **API et services > Bibliothèque** : active **Maps JavaScript API**, **Routes API** et **Places UI Kit**. N'active pas « Places API » : ses conditions européennes ne prévoient pas cet usage.
3. **Identifiants > Créer des identifiants > Clé API**, puis restreins-la :
   - Restrictions liées aux applications : **Sites web**, avec `https://6mmyg6hvfn-cmd.github.io/*`
   - Restrictions liées aux API : uniquement les trois ci-dessus.
4. **Quotas** : fixe un plafond par jour, par exemple 150 requêtes pour Routes API et 150 pour Places UI Kit. C'est ce plafond qui protège ta carte : une alerte de budget prévient, mais ne bloque rien.
5. Dans l'app : **Réglages > Clé Google Maps**, colle la clé, enregistre.

## Étape 3 : sur l'iPhone
Ouvre l'adresse dans Safari, puis **Partager > Sur l'écran d'accueil**. Autorise la position. Saisis la clé dans l'app ouverte depuis l'icône : son stockage peut être séparé de celui de Safari.

## Tester à la maison
**Réglages > Simuler un départ** : choisis Beaune, Langres, Reims, etc. Vide le champ avant de prendre la route.

## À savoir
- GitHub relance la lecture environ toutes les 15 minutes, parfois avec du retard. L'app affiche toujours l'âge réel de l'info.
- GitHub suspend les tâches planifiées d'un dépôt public après 60 jours sans activité : il suffit de les réactiver dans l'onglet Actions.
- Pour ajouter ou corriger une aire : `site/aires.json`.
- En conduisant : passager ou à l'arrêt uniquement.

Données : Base nationale des IRVE, transport.data.gouv.fr, Licence Ouverte 2.0.
