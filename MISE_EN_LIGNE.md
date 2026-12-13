# Formulaire stagiaires AAMB - v2.3 (piloté par le Google Sheet)

## Principe
- Le service de formation inscrit ses stagiaires (index.html) : établissement, facturation,
  stagiaires, récapitulatif + convention PDF.
- Chaque stagiaire reçoit un email avec un lien personnel (complement.html) : il voit
  UNIQUEMENT sa propre fiche, pré-remplie et modifiable, puis répond aux questions qui
  lui sont réservées (n° d'adhérent, régime alimentaire…).
- Les questions, types de réponse, propositions, textes, adresses email de l'AAMB et tarifs
  se règlent dans le Google Sheet, feuilles « Configuration » et « Paramètres »
  (mode d'emploi : feuille « Aide »). Rien à modifier sur GitHub.

## Feuilles du Google Sheet
- Configuration : une ligne par élément du formulaire (A étape, B bloc, G fiche de chaque
  stagiaire, H questions du stagiaire, 1 à 8 types de réponse, propositions en colonnes K…).
- Paramètres : titre, lieu/dates, emailContact, emailCopie (AAMB en copie de chaque
  inscription), copieValidationStagiaire, adresseRetourConvention, tarifs, date limite…
- Aide : mode d'emploi.
- Inscriptions : une ligne par établissement. Stagiaires : une ligne par stagiaire
  (statut En attente / Complété / Supprimé, corrections faites par le stagiaire).
- « Inscriptions Stagiaires » : ancienne feuille (v1), n'est plus utilisée.

## Mise à jour du script (Extensions > Apps Script)
1. Code.gs : remplacer par apps-script/Code.gs.
2. Fichier « Configuration » (Fichiers > + > Script) : coller apps-script/Configuration.gs.
3. Enregistrer, puis Déployer > Gérer les déploiements > crayon > Version « Nouvelle version » > Déployer.
   Ne PAS faire « Nouveau déploiement » (l'adresse changerait).
4. Dans le Google Sheet (recharger la page) : menu AAMB Stagiaires > Initialiser la configuration
   (une seule fois). Tant que ce n'est pas fait, les formulaires utilisent les questions d'origine.

## Pour le développeur
config-defaut.js = copie de secours des questions. Après l'avoir modifié :
`node apps-script/build.js` régénère Configuration.gs.

## v2.3
- Questionnaire et textes repris du « Dossier stagiaires TOULOUSE 2027 » (présentation + image
  Diagora.jpg, mode de facturation CHORUS PRO / email, prise en charge ANFH / ordre de mission,
  qualité du responsable, page « Convention de formation » avec les articles 1 et 2).
- Nouveau type de ligne « I - Image » dans la feuille Configuration.
- Lors d'une modification : deux bons de commande joints (rectificatif = modifications seules
  avec l'écart à facturer ou à déduire, + complet mis à jour).
- Chaque stagiaire garde le tarif du jour de son inscription (700 € / 800 € selon la date limite).
- Menu AAMB Stagiaires > Remplacer les questions par la version du site : remplace la feuille
  Configuration (copie de l'ancienne conservée) et met à jour dates/lieu/tarifs/textes de la
  feuille Paramètres, sans toucher aux adresses email.
