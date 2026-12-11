# Mise en ligne v2.0 - Formulaire stagiaires AAMB

Ordre conseillé : Google d'abord, GitHub ensuite.

## Ce qui change
- Le formulaire du service de formation passe à 3 étapes : Établissement & Facturation,
  Stagiaires (sans n° d'adhérent ni régime), Récapitulatif & Convention.
  L'étape « Logistique & Transport » est supprimée.
- Le référent reçoit, comme avant, l'email récapitulatif avec la convention PDF,
  plus un bouton « Modifier mon inscription ».
- Chaque stagiaire reçoit un email « Vous êtes inscrit(e) » avec un lien personnel
  (complement.html) pour saisir son n° d'adhérent et son régime (Aucun / Plat végétalien).
  Une fois validé, il reçoit un email de confirmation et sa ligne est complétée dans
  la feuille « Stagiaires » (colonne statut : En attente / Complété / Supprimé).

## 1. Google Apps Script
1. Google Sheet des inscriptions stagiaires > Extensions > Apps Script.
2. Sauvegarde : copiez l'ancien Code.gs dans un fichier texte sur votre ordinateur.
3. Remplacez tout le contenu de Code.gs par apps-script/Code.gs. Enregistrez.
4. Déployer > Gérer les déploiements > crayon (Modifier) > Version : « Nouvelle version » > Déployer.
   IMPORTANT : ne PAS faire « Nouveau déploiement », sinon l'adresse du script change.
5. Rechargez le Google Sheet : le menu « AAMB Stagiaires » apparaît
   (relance des stagiaires « En attente », test de l'envoi d'email).
Le stagiaire voit uniquement sa propre fiche et peut corriger ses coordonnées ; chaque correction est tracée
dans la colonne « correctionsStagiaire » de la feuille Stagiaires.
Les feuilles « Inscriptions », « Stagiaires » et « Historique » sont créées automatiquement
au premier envoi. Les anciennes feuilles ne sont pas touchées.

## 2. GitHub (site)
Dans le dépôt > Ajouter un fichier > Télécharger des fichiers, déposez :
index.html, complement.html, style.css, config.js, commun.js, app.js, complement.js,
pdf.js, jspdf.umd.min.js, sw.js, manifest.json. Validez.

## 3. Chaque année
Modifiez uniquement config.js (titre, lieu, dates, tarifs, date limite, texte des repas inclus).

## 4. Test
Inscrivez-vous avec votre adresse comme référent ET comme stagiaire :
- vous devez recevoir l'email récapitulatif + PDF, puis l'email « Vous êtes inscrit(e) » ;
- cliquez « Compléter mes informations », validez : email de validation reçu,
  ligne « Complété » dans la feuille Stagiaires ;
- cliquez « Modifier mon inscription » : le statut du stagiaire s'affiche et ses
  informations sont conservées.
