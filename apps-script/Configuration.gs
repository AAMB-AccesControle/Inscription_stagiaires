/* =====================================================================
   Configuration.gs  -  Questions et paramètres du formulaire STAGIAIRES
   ---------------------------------------------------------------------
   Fichier à placer à côté de Code.gs dans le projet Apps Script.
   (Généré par build.js à partir de config-defaut.js : ne pas modifier
   la variable CFG_DEFAUT à la main.)
   Il ajoute :
     - les feuilles « Configuration », « Paramètres » et « Aide » ;
     - le menu « AAMB Stagiaires » dans le Google Sheet ;
     - la lecture rapide (avec cache) de la configuration par le site.
   Aucune autorisation Google supplémentaire n'est nécessaire.
   ===================================================================== */

var CFG_SHEET = 'Configuration';
var CFG_PARAMS_SHEET = 'Paramètres';
var CFG_HELP_SHEET = 'Aide';
var CFG_CACHE_KEY = 'config_stagiaires_v1';
var CFG_NB_PROPOSITIONS = 20;

var CFG_TYPES = [
  'A - Nouvelle étape (page)', 'B - Titre de bloc', 'C - Texte d\'information', 'D - Sous-titre', 'F - Paragraphe (texte à lire)',
  'G - Fiche de chaque stagiaire', 'H - À compléter par le stagiaire', 'I - Image',
  '1 - Champ libre', '2 - Texte long', '3 - Email', '4 - Téléphone', '5 - Nombre',
  '6 - Menu déroulant', '7 - Choix unique (boutons)', '8 - Cases à cocher'
];
var CFG_HEADERS = ['Question / Titre', 'Type de réponse', 'Obligatoire', 'Quantité max (type 5)',
  'Texte d\'aide (sous la question)', 'Visible seulement si la question…', '…a pour réponse',
  'Libellé court (récap, emails, bon de commande)', 'Sur le bon de commande PDF', 'Identifiant (ne pas modifier)'];
var CFG_COL = { q: 1, type: 2, req: 3, max: 4, info: 5, condId: 6, condVal: 7, short: 8, bc: 9, id: 10, opt: 11 };

/* Identifiants utilisés par le programme : ne pas les renommer ni les supprimer */
var CFG_IDS_RESERVES = {
  etablissement: ['companyName', 'billingContactName', 'billingContactEmail'],
  fiche: ['nom', 'prenom', 'email']
};

var CFG_PARAMS = [
  ['titre', 'Titre affiché en haut des formulaires'],
  ['sousTitre', 'Sous-titre du formulaire du service de formation'],
  ['sousTitreStagiaire', 'Sous-titre de la page du stagiaire'],
  ['nomEvenement', 'Nom de l\'événement (emails et bon de commande)'],
  ['lieuDates', 'Lieu et dates (emails et bon de commande)'],
  ['adresseLieu', 'Adresse du lieu (affichée en haut des formulaires)'],
  ['imageLieu', 'Photo du lieu en bandeau en haut des formulaires (fichier image déposé sur GitHub, vide = pas de photo)'],
  ['association', 'Nom de l\'association (pied du bon de commande)'],
  ['emailContact', 'Email de contact affiché (adresse de réponse des emails)'],
  ['emailCopie', 'Email(s) AAMB en copie de chaque inscription (plusieurs : séparer par des virgules ; vide = aucune copie)'],
  ['copieValidationStagiaire', 'Mettre aussi l\'AAMB en copie quand un stagiaire complète ses informations (Oui / Non)'],
  ['adresseRetourConvention', 'Adresse à laquelle le service de formation renvoie le bon de commande signé'],
  ['mentionPreinscription', 'Mention « pré-inscription » (bon de commande PDF ; {adresse} = adresse de retour ci-dessus)'],
  ['texteCachet', 'Texte de la case cachet (bon de commande)'],
  ['prixAvant', 'Tarif par stagiaire AVANT la date limite (€ TTC)'],
  ['prixApres', 'Tarif par stagiaire À PARTIR de la date limite (€ TTC)'],
  ['dateLimite', 'Date limite du tarif réduit (format 2027-07-01)'],
  ['inclus', 'Ce que comprend l\'inscription (affiché sous le tarif et sur le bon de commande)'],
  ['maxStagiaires', 'Nombre maximum de stagiaires par inscription'],
  ['texteConvention', 'Case à cocher : texte d\'acceptation de la convention'],
  ['detailConvention', 'Case à cocher : texte détaillé sous l\'acceptation'],
  ['signataireAAMB', 'Signataire AAMB (non utilisé sur le bon de commande, conservé)']
];

/* Questions d'origine (copie de config-defaut.js) :
   utilisées pour remplir la feuille « Configuration » à l'initialisation,
   et tant que cette feuille n'existe pas. */
var CFG_DEFAUT = {
 "version": "defaut-toulouse-2027",
 "params": {
  "titre": "AAMB - JTB 2027 - Toulouse",
  "sousTitre": "Formulaire d'Inscription Stagiaires",
  "sousTitreStagiaire": "Compléter mon inscription",
  "nomEvenement": "AAMB - 45èmes Journées Techniques Biomédicales",
  "lieuDates": "Toulouse (Labège) - Espace DIAGORA - du 16 au 19 novembre 2027",
  "adresseLieu": "Espace DIAGORA - 150 rue Pierre Gilles de Gennes - 31670 Labège",
  "imageLieu": "diagora-web.jpg",
  "association": "AAMB - Association des Agents de Maintenance Biomédicale - N° SIRET 399 653 781 00027 - N° d'activité 726 402 303 64",
  "emailContact": "jtb.stagiaire@aamb.asso.fr",
  "emailCopie": "jtb.stagiaire@aamb.asso.fr",
  "copieValidationStagiaire": "Non",
  "adresseRetourConvention": "jtb.stagiaire@aamb.asso.fr",
  "mentionPreinscription": "PRÉ-INSCRIPTION : cette inscription n'est pas définitive. Pour la finaliser, merci de retourner ce bon de commande daté, signé et cacheté à {adresse}. Chaque stagiaire et son service de formation recevront ensuite une convocation.",
  "texteCachet": "Cachet de l'établissement",
  "prixAvant": 700,
  "prixApres": 800,
  "dateLimite": "2027-07-01",
  "inclus": "Les frais comprennent les repas du midi des 17 et 18 novembre 2027 et le repas du soir du 17 novembre 2027 (ainsi que le transport en car le cas échéant). Hébergement, transport et autres repas du soir à la charge de l'employeur.",
  "maxStagiaires": 30,
  "texteConvention": "J'ai pris connaissance de la convention de formation professionnelle (articles 1 et 2) et j'en accepte les conditions.",
  "detailConvention": "Je certifie que les stagiaires seront couverts par leur organisme employeur contre les risques d'accident du travail et de trajet. J'ai pris connaissance des conditions de règlement, de rétractation et de désistement.",
  "signataireAAMB": "Pour l'AAMB (Frank MISTECKI, Président)"
 },
 "rows": [
  {
   "type": "A",
   "q": "📋 Présentation"
  },
  {
   "type": "F",
   "q": "**45èmes Journées Techniques Biomédicales - Toulouse (Labège), du mardi 16 au vendredi 19 novembre 2027.**\n\nCe formulaire permet au service de formation d'inscrire un ou plusieurs stagiaires. Il remplace la fiche d'inscription papier et la convention de formation professionnelle.\n\n- **Date limite d'inscription : 30 octobre 2027.**\n- Frais de formation par stagiaire :\n  - **700 € TTC** pour toute inscription complète enregistrée au plus tard le **30 juin 2027** ;\n  - **800 € TTC** à compter du **1er juillet 2027**.\n- Les frais comprennent les repas du midi des 17 et 18 novembre et le repas du soir du 17 novembre (ainsi que le transport en car le cas échéant). L'hébergement n'est en aucun cas pris en charge.\n\nÀ la validation, vous recevez par email le récapitulatif et le **bon de commande** à retourner daté, signé et cacheté : c'est lui qui rend l'inscription définitive. Chaque stagiaire reçoit un email pour vérifier ses coordonnées et compléter son numéro d'adhérent et son régime alimentaire."
  },
  {
   "type": "B",
   "q": "Contacts"
  },
  {
   "type": "D",
   "q": "Gestion du dossier d'inscription"
  },
  {
   "type": "F",
   "q": "**jtb.stagiaire@aamb.asso.fr**\n- Mathieu GALAN - Centre Hospitalier de Rodez - Tél. 06 88 84 75 97\n- Emmanuel LAPORTE - Centre Hospitalier de Bagnols-sur-Cèze - Tél. 06 07 50 48 03\n- Référent handicap : sedric.blin@aamb.asso.fr"
  },
  {
   "type": "D",
   "q": "Organisation du congrès et des interventions"
  },
  {
   "type": "F",
   "q": "**aamb.toulouse@gmail.com**\n- Alain VALADE - CH de Villefranche-de-Rouergue - alain.valade@aamb.asso.fr - Tél. 05 65 65 30 67 / 06 83 33 27 82\n- Aliénor PIRAT - CHU de Toulouse - pirat.a@chu-toulouse.fr - Tél. 05 61 77 22 75 / 06 15 12 46 36\n- Sandrine AUDINOS LOUBIERES - CHU de Toulouse - audinos.loubieres@chu-toulouse.fr - Tél. 05 61 77 91 67 / 06 77 93 64 02\n- Sylvie AUDINOS - CHU de Toulouse - audinos.sylvie@gmail.com - Tél. 06 74 38 45 44"
  },
  {
   "type": "D",
   "q": "Renseignement financier, règlement et facturation"
  },
  {
   "type": "F",
   "q": "Christian BENDELE - Trésorier AAMB - 211 rue d'Altorf, 67120 Dachstein\n- christian.bendele@aamb.asso.fr / cbendele.aamb@aliceadsl.fr - Tél. 06 08 96 42 81"
  },
  {
   "type": "A",
   "q": "🏢 Établissement & Facturation"
  },
  {
   "type": "C",
   "q": "Depuis 2020, la facturation est totalement dématérialisée : la facture est soit déposée sur le portail CHORUS PRO, soit envoyée à l'adresse email du service de formation."
  },
  {
   "type": "B",
   "q": "Établissement employeur"
  },
  {
   "type": "1",
   "id": "companyName",
   "q": "Nom de l'établissement",
   "req": true,
   "short": "Établissement",
   "bc": true
  },
  {
   "type": "1",
   "id": "billingAddress",
   "q": "Adresse postale",
   "req": true,
   "short": "Adresse",
   "bc": true
  },
  {
   "type": "1",
   "id": "billingZip",
   "q": "Code postal",
   "req": true,
   "bc": true
  },
  {
   "type": "1",
   "id": "billingCity",
   "q": "Ville",
   "req": true,
   "bc": true
  },
  {
   "type": "1",
   "id": "billingSiret",
   "q": "N° SIRET",
   "req": true,
   "bc": true,
   "info": "N° SIRET de l'établissement de santé (14 chiffres)."
  },
  {
   "type": "B",
   "q": "Facturation",
   "info": "Établissement public : la facture est déposée sur CHORUS PRO. Il est indispensable de communiquer dès l'inscription le n° de commande, le n° SIRET et le code du service destinataire ; à défaut, l'inscription ne sera pas effective.\n\nÉtablissement privé ou prise en charge par une société : la facture est envoyée à l'adresse email du responsable."
  },
  {
   "type": "7",
   "id": "billingType",
   "q": "Mode de facturation",
   "req": true,
   "short": "Facturation",
   "bc": true,
   "options": [
    {
     "label": "CHORUS PRO (établissement public)"
    },
    {
     "label": "Facture par email (établissement privé / société)"
    }
   ]
  },
  {
   "type": "1",
   "id": "billingOrderNum",
   "q": "N° de commande",
   "req": true,
   "bc": true,
   "condId": "billingType",
   "condVal": "CHORUS PRO (établissement public)"
  },
  {
   "type": "1",
   "id": "billingServiceCode",
   "q": "Code du service destinataire",
   "short": "Code service",
   "req": true,
   "bc": true,
   "condId": "billingType",
   "condVal": "CHORUS PRO (établissement public)"
  },
  {
   "type": "7",
   "id": "priseEnCharge",
   "q": "Prise en charge de la formation",
   "short": "Prise en charge",
   "bc": true,
   "options": [
    {
     "label": "ANFH"
    },
    {
     "label": "Ordre de mission"
    },
    {
     "label": "Autre"
    }
   ]
  },
  {
   "type": "1",
   "id": "priseEnChargeRef",
   "q": "Référence de la prise en charge",
   "short": "Réf. prise en charge",
   "bc": true,
   "info": "N° de dossier ANFH, n° d'ordre de mission ou précision."
  },
  {
   "type": "B",
   "q": "Responsable (service de formation)",
   "info": "Le récapitulatif et le bon de commande sont envoyés à cet email : merci de l'inscrire très lisiblement. Le responsable signe le bon de commande."
  },
  {
   "type": "1",
   "id": "billingContactName",
   "q": "Nom et prénom du responsable",
   "req": true,
   "short": "Responsable",
   "bc": true
  },
  {
   "type": "1",
   "id": "billingContactQualite",
   "q": "Qualité / fonction",
   "req": true,
   "short": "Qualité",
   "bc": true
  },
  {
   "type": "3",
   "id": "billingContactEmail",
   "q": "Email",
   "req": true,
   "short": "Email du responsable",
   "bc": true
  },
  {
   "type": "4",
   "id": "billingContactPhone",
   "q": "Téléphone",
   "req": true,
   "short": "Téléphone du responsable",
   "bc": true
  },
  {
   "type": "A",
   "q": "👥 Les Stagiaires"
  },
  {
   "type": "C",
   "q": "Chaque stagiaire recevra un email confirmant son inscription par votre service, avec un lien personnel pour vérifier ses coordonnées et compléter lui-même son numéro d'adhérent et son régime alimentaire. Son adresse email est donc indispensable."
  },
  {
   "type": "G",
   "q": "Stagiaire",
   "info": "Ces champs sont remplis par le service de formation pour chaque stagiaire. Le stagiaire les retrouve pré-remplis sur sa page et peut les corriger."
  },
  {
   "type": "1",
   "id": "nom",
   "q": "Nom",
   "req": true,
   "bc": true
  },
  {
   "type": "1",
   "id": "prenom",
   "q": "Prénom",
   "req": true,
   "bc": true
  },
  {
   "type": "1",
   "id": "grade",
   "q": "Grade / Fonction",
   "req": true,
   "bc": true
  },
  {
   "type": "1",
   "id": "etab",
   "q": "Établissement (si GHT / groupement)",
   "short": "Établissement",
   "bc": true,
   "info": "Nécessaire si GHT / groupement."
  },
  {
   "type": "4",
   "id": "tel",
   "q": "Téléphone professionnel",
   "short": "Téléphone",
   "req": true
  },
  {
   "type": "3",
   "id": "email",
   "q": "Email du stagiaire",
   "short": "Email",
   "req": true,
   "bc": true,
   "info": "Merci de l'inscrire très lisiblement : le stagiaire y reçoit son lien personnel et sa convocation."
  },
  {
   "type": "H",
   "q": "À compléter"
  },
  {
   "type": "1",
   "id": "adherent",
   "q": "N° d'adhérent AAMB",
   "short": "N° d'adhérent",
   "info": "Laissez vide si vous n'êtes pas adhérent."
  },
  {
   "type": "7",
   "id": "regime",
   "q": "Régime alimentaire particulier",
   "req": true,
   "short": "Régime",
   "options": [
    {
     "label": "Aucun"
    },
    {
     "label": "Plat végétalien"
    }
   ]
  },
  {
   "type": "7",
   "id": "referentHandicap",
   "q": "Souhaitez-vous être mis(e) en relation avec le référent handicap ?",
   "short": "Référent handicap",
   "info": "Les locaux sont certifiés ERP. En cas de difficulté spécifique liée au handicap, vous serez mis(e) en relation avec un référent afin de trouver des solutions dans la mesure du possible.",
   "options": [
    {
     "label": "Non"
    },
    {
     "label": "Oui"
    }
   ]
  },
  {
   "type": "A",
   "q": "📜 Convention de formation"
  },
  {
   "type": "C",
   "q": "Conditions de la convention de formation professionnelle. Elles s'appliquent à cette inscription : merci de les lire avant de valider (case à cocher à l'étape suivante)."
  },
  {
   "type": "F",
   "q": "**AAMB** - 74 avenue de la Libération, 54750 Trieux, représentée par Frank MISTECKI, son Président.\nN° SIREN 399 653 781 - N° SIRET 399 653 781 00027 - Code APE 911 C - N° d'activité 726 402 303 64, délivré par le Préfet de région Aquitaine.\n\nEn application du livre IX du Code du travail portant organisation de la formation professionnelle continue, dans le cadre de l'éducation permanente et des articles L 950 et suivants de ce livre, la convention est conclue entre l'AAMB d'une part et l'établissement employeur d'autre part."
  },
  {
   "type": "B",
   "q": "Article 1 - La formation"
  },
  {
   "type": "D",
   "q": "Intitulé du stage"
  },
  {
   "type": "F",
   "q": "45èmes Journées Techniques Biomédicales (Toulouse 2027)."
  },
  {
   "type": "D",
   "q": "Objectif"
  },
  {
   "type": "F",
   "q": "Cette formation a pour objectif d'acquérir un perfectionnement ou d'entretenir des connaissances :\n- techniques et/ou physiologiques liées au domaine biomédical ;\n- liées à la sécurité des dispositifs médicaux soumis aux obligations de maintenance et de contrôle qualité définis aux articles L 5212-1 et D665-5-3 du Code de la santé publique ;\n- liées à l'utilisation des dispositifs médicaux."
  },
  {
   "type": "D",
   "q": "Programme"
  },
  {
   "type": "F",
   "q": "Le contenu des formations indiqué dans le pré-programme est de deux types :\n- une formation intégrant le besoin médical et l'aspect physiologique défini par un praticien hospitalier, professeur ou médecin, et la réponse technique appliquée définie par les fabricants de dispositifs médicaux ou leurs formateurs ; le cas échéant, des experts techniques (ingénieurs biomédicaux), administratifs (personnel hospitalier, ARS, ANSM…) ou médicaux du sujet concerné ;\n- des ateliers techniques réalisés par des formateurs techniques donnant lieu, suivant le cas, à l'obtention d'une qualification permettant au technicien d'appréhender le dispositif médical."
  },
  {
   "type": "D",
   "q": "Public"
  },
  {
   "type": "F",
   "q": "Professionnels de la maintenance des équipements médicaux et biomédicaux travaillant dans les établissements de santé ou leurs prestataires.\n\nLes locaux utilisés sont certifiés ERP. En cas de difficulté spécifique liée au handicap qui serait signalée, le stagiaire sera mis en relation avec un référent spécifique afin de trouver des solutions dans la mesure du possible."
  },
  {
   "type": "D",
   "q": "Méthode"
  },
  {
   "type": "F",
   "q": "La formation est assurée en salle de conférence ; les moyens mis en œuvre sont audiovisuels. Des entractes permettent aux stagiaires l'accès aux différents stands des partenaires. L'ensemble du contenu pédagogique des JTB est accessible à tous les stagiaires.\n\nLes ateliers sont réalisés dans une pièce annexe. Le formateur met à disposition des participants les dispositifs médicaux et les équipements de contrôle, de mesure et d'essai (ECME) permettant le bon déroulement de l'atelier."
  },
  {
   "type": "D",
   "q": "Évaluation de la formation"
  },
  {
   "type": "F",
   "q": "Après chaque intervention en salle de conférence ainsi qu'à la suite des ateliers, chaque stagiaire peut flasher le QR code qui lui est présenté, afin d'évaluer la qualité de la présentation et d'améliorer les prestations l'année suivante."
  },
  {
   "type": "D",
   "q": "Durée, lieu, dates, horaires et déroulement"
  },
  {
   "type": "F",
   "q": "Le stage se déroule sur 4 jours, du **mardi 16 au vendredi 19 novembre 2027**, à **l'espace DIAGORA, 150 rue Pierre Gilles de Gennes, 31670 Labège**.\n- Mardi 16 novembre : accueil des stagiaires à partir de 13 h 00, fin de la journée à 17 h 30.\n- Mercredi 17 et jeudi 18 novembre : de 8 h 30 à 17 h 30.\n- Vendredi 19 novembre : de 8 h 30 à 12 h 00, clôture des JTB 2027 et remise des certificats de réalisation.\n\n**Chaque stagiaire ainsi que son service de formation recevront, à la suite de la convention signée des deux parties, une convocation aux Journées Techniques Biomédicales.**"
  },
  {
   "type": "B",
   "q": "Article 2 - Conditions"
  },
  {
   "type": "D",
   "q": "Accueil et couverture des stagiaires"
  },
  {
   "type": "F",
   "q": "Les stagiaires accueillis par l'AAMB se trouvent dans la position de travailleurs en formation. Ils sont couverts par leur organisme employeur contre tous les risques d'accidents du travail proprement dits et d'accidents de trajet au sens de la législation en vigueur.\n\nLa couverture des risques de dommage aux tiers, aux locaux et aux matériels, durant les heures de formation, est incluse dans le prix de la formation."
  },
  {
   "type": "D",
   "q": "Contrôle de la présence et certificat de réalisation"
  },
  {
   "type": "F",
   "q": "Lors de son enregistrement, le stagiaire reçoit le règlement intérieur de la formation auquel il doit se soumettre ; il y est mentionné l'acceptation par le stagiaire d'être pris en photo ou en vidéo. Ces images pourront être diffusées dans la presse locale, la presse professionnelle et sur le site internet de l'AAMB. La présence de chaque stagiaire est vérifiée à l'aide du QR code de son badge à l'accès à la salle de conférence et aux ateliers.\n\nLe certificat de réalisation n'est délivré au stagiaire, par les membres du conseil de formation et de perfectionnement, qu'au moment de son départ, après vérification des listes d'émargement et des évaluations.\n\n**En cas d'absence, de présence irrégulière ou d'évaluation insuffisante, le certificat de réalisation n'est pas délivré et l'employeur est avisé.**"
  },
  {
   "type": "D",
   "q": "Coût des frais de formation"
  },
  {
   "type": "F",
   "q": "En contrepartie de ces actions de formation, l'établissement employeur dont dépendent les stagiaires, ou l'organisme prenant en charge le stagiaire, s'engage à acquitter **les frais de formation, qui s'élèvent à 700 € TTC par stagiaire pour toute inscription complète enregistrée au plus tard le 30 juin 2027**. **Pour toute inscription à compter du 1er juillet 2027, les frais de formation s'élèvent à 800 € TTC.**\n\n**Ces frais comprennent les repas du midi des 17 et 18 novembre 2027 et le repas du soir du 17 novembre 2027 (ainsi que le transport en car le cas échéant). En aucun cas les frais d'hébergement des stagiaires ne sont pris en charge par l'organisation.**"
  },
  {
   "type": "D",
   "q": "Règlement des frais de formation et justificatifs"
  },
  {
   "type": "F",
   "q": "La convention signée entre les parties constitue un justificatif de l'engagement des deux parties. À l'issue de la formation, le trésorier de l'AAMB transmet la facture correspondante ainsi qu'une copie des attestations de présence des stagiaires. Les frais sont à régler dans un délai d'un mois après la formation, à réception de la facture, soit à l'adresse du trésorier indiquée sur la facture et à l'ordre de l'AAMB, soit par virement sur le compte de l'AAMB.\n\n**La facturation est totalement dématérialisée : la facture est soit envoyée à l'adresse email du service de formation, soit déposée sur le portail CHORUS PRO. Dans ce second cas, il est indispensable de communiquer dès l'inscription le n° de commande, le n° SIRET de l'établissement de santé et le n° du service destinataire. À défaut, l'inscription ne sera pas effective et sera conditionnée à l'envoi de ces informations.**\n\nPour un stagiaire d'un établissement privé ou pris en charge par une société, la facture est envoyée à l'adresse email communiquée.\n\nLes frais de transport, d'hébergement et de restauration du soir (hormis le repas du soir du 17 novembre 2027) ne sont pas compris dans le montant de la formation et restent à la charge de l'organisme employeur.\n\nPour les stagiaires étrangers, l'inscription effective et l'envoi des documents de convocation n'ont lieu qu'à réception de l'intégralité des frais d'inscription, au plus tard deux mois avant le début de la formation, soit le **17 septembre 2027** (délai nécessaire à une éventuelle demande de visa)."
  },
  {
   "type": "D",
   "q": "Rétractation et litiges"
  },
  {
   "type": "F",
   "q": "Le stagiaire ou l'organisme payeur peut se rétracter **dans un délai de dix jours** à compter de la date de signature de la convention. En cas de force majeure (ou raison de service), l'organisme payeur peut annuler la formation sous conditions : le motif doit être argumenté, justifié (documents à l'appui) et validé par l'association.\n\nEn cas de litige relatif à la convention, les parties procèdent par accord amiable. **Tout désistement non reconnu comme étant de force majeure moins de 30 jours avant le début de la formation implique le paiement de l'intégralité du montant de la formation.**"
  }
 ]
};

/* ---------------------------------------------------------------------
   Lecture par le site (doGet ?action=config) et par Code.gs
   --------------------------------------------------------------------- */
function cfg_reponseConfig() {
  return ContentService.createTextOutput(cfg_lireConfigurationJSON_()).setMimeType(ContentService.MimeType.JSON);
}

function cfg_lireConfigurationJSON_() {
  var cache = CacheService.getScriptCache();
  var cached = cache.get(CFG_CACHE_KEY);
  if (cached) return cached;
  var cfg;
  try { cfg = cfg_lireConfiguration_(); }
  catch (err) { return JSON.stringify({ error: 'Configuration illisible : ' + err.message }); }
  var json = JSON.stringify(cfg);
  if (json.length < 95000) cache.put(CFG_CACHE_KEY, json, 300); // 5 min ; vidé à chaque modification
  return json;
}

/* Configuration utilisée côté serveur (emails, contrôles) */
function cfg_config_() {
  try { return JSON.parse(cfg_lireConfigurationJSON_()); } catch (e) { return cfg_defautNormalise_(); }
}

function cfg_defautNormalise_() {
  var c = JSON.parse(JSON.stringify(CFG_DEFAUT));
  c.rows.forEach(function (r) { if (r.id) { r.req = !!r.req; r.bc = !!r.bc; r.options = r.options || []; } });
  c.source = 'defaut';
  return c;
}

function cfg_lireConfiguration_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(CFG_SHEET);
  var params = Object.assign({}, CFG_DEFAUT.params);
  var sp = ss.getSheetByName(CFG_PARAMS_SHEET);
  if (sp && sp.getLastRow() > 1) {
    sp.getRange(2, 1, sp.getLastRow() - 1, 3).getValues().forEach(function (p) {
      var key = String(p[2]).trim(); if (!key) return;
      params[key] = typeof p[1] === 'number' ? p[1]
        : (p[1] instanceof Date ? Utilities.formatDate(p[1], Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(p[1]));
    });
  }
  if (!sh || sh.getLastRow() < 2) { var d = cfg_defautNormalise_(); d.params = params; return d; }
  var lastCol = CFG_COL.opt - 1 + CFG_NB_PROPOSITIONS;
  var data = sh.getRange(2, 1, sh.getLastRow() - 1, lastCol).getValues();
  var rows = [], usedIds = {}, newIds = [];
  data.forEach(function (r, i) {
    var q = String(r[CFG_COL.q - 1]).trim();
    var typeLabel = String(r[CFG_COL.type - 1]).trim();
    if (!q && !typeLabel) return;
    var code = typeLabel.split(' - ')[0].trim().toUpperCase();
    var row = { q: q, type: code === 'D' ? 'C' : code };
    if (code === 'D') row.style = 'titre';
    var aide = String(r[CFG_COL.info - 1] || '').trim();
    if (aide) row.info = aide;
    if (/^[1-8]$/.test(code)) {
      var id = String(r[CFG_COL.id - 1]).trim();
      if (!id) { id = cfg_slug_(q); newIds.push({ line: i + 2, id: id }); }
      var base = id, n = 2; while (usedIds[id]) id = base + n++;
      if (id !== base) newIds.push({ line: i + 2, id: id });
      usedIds[id] = true;
      row.id = id;
      row.req = /^oui$/i.test(String(r[CFG_COL.req - 1]).trim());
      var mx = r[CFG_COL.max - 1]; if (mx !== '' && mx !== null) row.max = Math.round(cfg_nombre_(mx));
      row.condId = String(r[CFG_COL.condId - 1] || '').trim();
      row.condVal = String(r[CFG_COL.condVal - 1] || '').trim();
      row.short = String(r[CFG_COL.short - 1] || '').trim();
      row.bc = /^oui$/i.test(String(r[CFG_COL.bc - 1]).trim());
      row.options = [];
      for (var k = 0; k < CFG_NB_PROPOSITIONS; k++) {
        var lab = r[CFG_COL.opt - 1 + k];
        if (lab !== '' && lab !== null) row.options.push({ label: cfg_texteOption_(lab) });
      }
    }
    rows.push(row);
  });
  // Identifiants manquants : écrits une fois dans la feuille pour rester stables
  newIds.forEach(function (x) { sh.getRange(x.line, CFG_COL.id).setValue(x.id); });
  var cfg = { params: params, rows: rows };
  cfg.version = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(cfg))).slice(0, 12);
  return cfg;
}

/* Découpe de la configuration : questions du service de formation,
   fiche de chaque stagiaire (G), questions du stagiaire (H). */
function cfg_parties_(cfg) {
  var etab = [], fiche = [], complement = [], zone = 'etab';
  (cfg.rows || []).forEach(function (r) {
    if (r.type === 'A' || r.type === 'B') { zone = 'etab'; return; }
    if (r.type === 'G') { zone = 'fiche'; return; }
    if (r.type === 'H') { zone = 'complement'; return; }
    if (!r.id) return;
    (zone === 'fiche' ? fiche : zone === 'complement' ? complement : etab).push(r);
  });
  return { etab: etab, fiche: fiche, complement: complement };
}

function cfg_nombre_(v) {
  if (typeof v === 'number') return v;
  var s = String(v === null || v === undefined ? '' : v).replace(/[\s €]/g, '').replace(',', '.');
  var n = parseFloat(s); return isFinite(n) ? n : 0;
}
function cfg_texteOption_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'dd/MM/yyyy');
  return String(v).trim();
}
function cfg_slug_(s) {
  var t = String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, ' ').trim().split(' ').slice(0, 5);
  return t.map(function (w, i) { return i ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase(); }).join('') || 'question';
}

/* ---------------------------------------------------------------------
   Menu dans le Google Sheet
   --------------------------------------------------------------------- */
function cfg_ajouterMenu() {
  SpreadsheetApp.getUi().createMenu('AAMB Stagiaires')
    .addItem('✅ Vérifier la configuration', 'cfg_verifier')
    .addItem('🔄 Publier les modifications maintenant', 'cfg_viderCache')
    .addItem('➕ Ajouter les paramètres manquants', 'cfg_completerParametres')
    .addSeparator()
    .addItem('✅ Valider les stagiaires de l\'inscription sélectionnée', 'stag_validerInscription')
    .addItem('📋 Mettre en forme la feuille Stagiaires (suivi)', 'stag_miseEnForme')
    .addSeparator()
    .addItem('📧 Relancer les stagiaires « En attente »', 'relancerStagiairesEnAttente')
    .addItem("✉️ Tester l'envoi d'email", 'testEnvoiMail')
    .addSeparator()
    .addItem('⚙️ Initialiser la configuration (1re fois uniquement)', 'cfg_initialiser')
    .addItem('📥 Remplacer les questions par la version du site', 'cfg_remplacerQuestions')
    .addItem('🗄️ Archiver les inscriptions (nouvelle édition)', 'cfg_archiverReponses')
    .addToUi();
}

function cfg_viderCache() {
  CacheService.getScriptCache().remove(CFG_CACHE_KEY);
  SpreadsheetApp.getActiveSpreadsheet().toast('Les modifications sont en ligne : les formulaires les afficheront au prochain chargement.', 'AAMB Stagiaires', 5);
}

/* Appelée par onEdit (Code.gs) : toute modification des feuilles
   Configuration / Paramètres est publiée immédiatement. */
function cfg_surModification(e) {
  try {
    var name = e && e.range ? e.range.getSheet().getName() : '';
    if (name === CFG_SHEET || name === CFG_PARAMS_SHEET) CacheService.getScriptCache().remove(CFG_CACHE_KEY);
  } catch (err) { /* ignore */ }
}

function cfg_verifier() {
  var ui = SpreadsheetApp.getUi();
  CacheService.getScriptCache().remove(CFG_CACHE_KEY);
  var cfg; try { cfg = cfg_lireConfiguration_(); } catch (err) { ui.alert('Erreur de lecture : ' + err.message); return; }
  var pb = [], ids = {};
  if (cfg.source === 'defaut') pb.push('La feuille Configuration n\'existe pas encore : utilisez « Initialiser la configuration ». (Le formulaire utilise en attendant les questions d\'origine.)');
  cfg.rows.forEach(function (r) { if (r.id) ids[r.id] = r; });
  if (cfg.rows.length && cfg.rows[0].type !== 'A') pb.push('La première ligne devrait être de type « A - Nouvelle étape (page) ».');
  var nbG = cfg.rows.filter(function (r) { return r.type === 'G'; }).length;
  var nbH = cfg.rows.filter(function (r) { return r.type === 'H'; }).length;
  if (nbG !== 1) pb.push('Il faut exactement UNE ligne « G - Fiche de chaque stagiaire » (trouvé : ' + nbG + ').');
  if (nbH > 1) pb.push('Il faut au plus UNE ligne « H - À compléter par le stagiaire » (trouvé : ' + nbH + ').');
  var parts = cfg_parties_(cfg);
  var idsDe = function (l) { return l.map(function (r) { return r.id; }); };
  CFG_IDS_RESERVES.etablissement.forEach(function (id) { if (idsDe(parts.etab).indexOf(id) < 0) pb.push('Identifiant obligatoire absent des questions du service de formation : ' + id); });
  CFG_IDS_RESERVES.fiche.forEach(function (id) { if (idsDe(parts.fiche).indexOf(id) < 0) pb.push('Identifiant obligatoire absent de la fiche stagiaire (sous la ligne G) : ' + id); });
  cfg.rows.forEach(function (r, i) {
    var where = 'Ligne ' + (i + 2) + ' (« ' + (r.q || '').slice(0, 40) + ' ») : ';
    if (!/^([ABCFGHI]|[1-8])$/.test(r.type)) pb.push(where + 'type de réponse inconnu.');
    if (!r.q && r.type !== 'C') pb.push(where + 'la question est vide.');
    if (/^[678]$/.test(r.type) && (!r.options || !r.options.length)) pb.push(where + 'aucune proposition de réponse (colonnes K et suivantes).');
    if (r.condId && !ids[r.condId]) pb.push(where + 'la condition renvoie à un identifiant inexistant : ' + r.condId);
    if (r.condId && ids[r.condId] && ids[r.condId].options && ids[r.condId].options.length &&
      !ids[r.condId].options.some(function (o) { return o.label.toLowerCase() === String(r.condVal).toLowerCase(); }))
      pb.push(where + 'la réponse attendue « ' + r.condVal + ' » ne fait pas partie des propositions de ' + r.condId + '.');
  });
  ui.alert(pb.length ? 'Points à corriger :\n\n• ' + pb.join('\n• ') : '✅ Configuration correcte. Elle est en ligne.');
}

/* Nouvelle édition : copie « Inscriptions », « Stagiaires » et « Historique » en archive, puis les vide. */
function cfg_archiverReponses() {
  var ui = SpreadsheetApp.getUi();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var rep = ui.alert('Archiver les inscriptions ?', 'Les feuilles « Inscriptions », « Stagiaires » et « Historique » seront copiées en archive puis vidées pour la nouvelle édition. Les liens envoyés aux stagiaires de l\'édition précédente ne fonctionneront plus. Continuer ?', ui.ButtonSet.YES_NO);
  if (rep !== ui.Button.YES) return;
  var stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd-MM-yyyy HH:mm');
  ['Inscriptions', 'Stagiaires', 'Historique'].forEach(function (n) {
    var sh = ss.getSheetByName(n); if (!sh) return;
    sh.copyTo(ss).setName(n + ' archivé ' + stamp);
    if (sh.getLastRow() > 1) sh.deleteRows(2, sh.getLastRow() - 1);
  });
  ui.alert('✅ Inscriptions archivées (« … archivé ' + stamp + ' »). Les feuilles sont prêtes pour la nouvelle édition.');
}

/* ---------------------------------------------------------------------
   Initialisation (une seule fois, depuis le menu)
   --------------------------------------------------------------------- */
function cfg_initialiser() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var ui = null; try { ui = SpreadsheetApp.getUi(); } catch (e) { ui = null; }
  var sh = ss.getSheetByName(CFG_SHEET);
  var remplacerParams = false;
  if (sh && sh.getLastRow() > 1) {
    if (!ui) throw new Error('La feuille Configuration existe déjà.');
    var rep = ui.alert('La feuille « Configuration » contient déjà des questions.',
      'Voulez-vous la REMPLACER par les questions d\'origine du formulaire ? (une copie de l\'actuelle sera conservée)', ui.ButtonSet.YES_NO);
    if (rep !== ui.Button.YES) return;
    var stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd-MM-yyyy HH:mm');
    sh.copyTo(ss).setName(CFG_SHEET + ' (copie ' + stamp + ')');
    var spOld = ss.getSheetByName(CFG_PARAMS_SHEET);
    if (spOld) { spOld.copyTo(ss).setName(CFG_PARAMS_SHEET + ' (copie ' + stamp + ')'); remplacerParams = true; }
    sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).clearDataValidations();
    sh.clear(); sh.clearConditionalFormatRules();
  }
  if (!sh) sh = ss.insertSheet(CFG_SHEET, 0);

  cfg_ecrireQuestions_(sh);
  cfg_creerParametres_(ss, remplacerParams);
  cfg_creerAide_(ss);
  CacheService.getScriptCache().remove(CFG_CACHE_KEY);
  ss.setActiveSheet(sh);
  if (ui) ui.alert('✅ Configuration créée à partir des questions actuelles du formulaire.\n\nToute modification dans les feuilles « Configuration » et « Paramètres » est prise en compte par les formulaires en ligne. La feuille « Aide » explique chaque colonne.');
}

function cfg_ecrireQuestions_(sh) {
  var nbCols = CFG_COL.opt - 1 + CFG_NB_PROPOSITIONS;
  if (sh.getMaxColumns() < nbCols) sh.insertColumnsAfter(sh.getMaxColumns(), nbCols - sh.getMaxColumns());
  var headers = CFG_HEADERS.slice();
  for (var k = 1; k <= CFG_NB_PROPOSITIONS; k++) headers.push('Proposition ' + k);
  sh.getRange(1, 1, 1, nbCols).setValues([headers]);

  var typeLabel = {}; CFG_TYPES.forEach(function (t) { typeLabel[t.split(' - ')[0]] = t; });
  var values = CFG_DEFAUT.rows.map(function (r) {
    var line = new Array(nbCols).fill('');
    var code = r.type === 'C' && r.style === 'titre' ? 'D' : r.type;
    line[CFG_COL.q - 1] = r.q;
    line[CFG_COL.type - 1] = typeLabel[code] || code;
    line[CFG_COL.info - 1] = r.info || '';
    if (r.id) {
      line[CFG_COL.req - 1] = r.req ? 'Oui' : 'Non';
      line[CFG_COL.max - 1] = r.max || '';
      line[CFG_COL.condId - 1] = r.condId || '';
      line[CFG_COL.condVal - 1] = r.condVal || '';
      line[CFG_COL.short - 1] = r.short || '';
      line[CFG_COL.bc - 1] = r.bc ? 'Oui' : 'Non';
      line[CFG_COL.id - 1] = r.id;
      (r.options || []).forEach(function (o, i) { line[CFG_COL.opt - 1 + i] = o.label; });
    }
    return line;
  });
  sh.getRange(2, CFG_COL.opt, 500, nbCols - CFG_COL.opt + 1).setNumberFormat('@');
  sh.getRange(2, 1, values.length, nbCols).setValues(values);
  cfg_miseEnForme_(sh, nbCols);
}

function cfg_miseEnForme_(sh, nbCols) {
  var maxRows = Math.max(sh.getMaxRows(), 200);
  if (sh.getMaxRows() < maxRows) sh.insertRowsAfter(sh.getMaxRows(), maxRows - sh.getMaxRows());
  sh.setFrozenRows(1); sh.setFrozenColumns(2);
  sh.getRange(1, 1, 1, nbCols).setBackground('#0a4c6a').setFontColor('#ffffff').setFontWeight('bold').setWrap(true).setVerticalAlignment('middle');
  sh.getRange(1, CFG_COL.opt, 1, nbCols - CFG_COL.opt + 1).setBackground('#2e5b70');
  sh.getRange(1, CFG_COL.id).setBackground('#7f8c8d');
  sh.setRowHeight(1, 46);
  sh.setColumnWidth(1, 380); sh.setColumnWidth(2, 210); sh.setColumnWidth(3, 90); sh.setColumnWidth(4, 90);
  sh.setColumnWidth(5, 240); sh.setColumnWidth(6, 170); sh.setColumnWidth(7, 110); sh.setColumnWidth(8, 190);
  sh.setColumnWidth(9, 100); sh.setColumnWidth(10, 170);
  for (var k = 0; k < CFG_NB_PROPOSITIONS; k++) sh.setColumnWidth(CFG_COL.opt + k, 170);
  sh.getRange(2, 1, maxRows - 1, nbCols).setVerticalAlignment('middle').setWrap(true);
  sh.getRange(2, CFG_COL.info, maxRows - 1, 1).setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP);
  sh.getRange(2, CFG_COL.max, maxRows - 1, 1).setNumberFormat('0');
  sh.getRange(2, CFG_COL.id, maxRows - 1, 1).setFontColor('#7f8c8d').setFontFamily('Consolas');

  var v = SpreadsheetApp.newDataValidation();
  sh.getRange(2, CFG_COL.type, maxRows - 1, 1).setDataValidation(v.requireValueInList(CFG_TYPES, true).setAllowInvalid(false).build());
  var ouiNon = SpreadsheetApp.newDataValidation().requireValueInList(['Oui', 'Non'], true).build();
  sh.getRange(2, CFG_COL.req, maxRows - 1, 1).setDataValidation(ouiNon);
  sh.getRange(2, CFG_COL.bc, maxRows - 1, 1).setDataValidation(ouiNon);
  sh.getRange(2, CFG_COL.max, maxRows - 1, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireNumberGreaterThanOrEqualTo(0).setAllowInvalid(false).setHelpText('Indiquez un nombre entier').build());
  var idRange = sh.getRange(2, CFG_COL.id, maxRows - 1, 1);
  sh.getRange(2, CFG_COL.condId, maxRows - 1, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInRange(idRange, true).setAllowInvalid(true).build());
  cfg_appliquerCouleurs(sh);

  var notes = {
    1: 'Le texte de la question tel qu\'il s\'affiche. Pour les lignes A, B, C, D, F, G, H : le titre ou le texte.',
    2: 'Choisissez dans la liste. Les questions sous la ligne G sont posées pour chaque stagiaire ; celles sous la ligne H uniquement au stagiaire.',
    4: 'Type 5 seulement : nombre maximum proposé (menu 0, 1, 2…). Vide = saisie libre.',
    6: 'Facultatif. Identifiant de la question qui conditionne l\'affichage (dans la même partie du formulaire).',
    7: 'Réponse qui fait apparaître la question (ex. Oui).',
    8: 'Texte court utilisé dans le récapitulatif, les emails et le bon de commande. Vide = la question complète.',
    9: 'Oui = la réponse figure sur le bon de commande PDF (encadré établissement, ou détail de chaque stagiaire).',
    10: 'Rempli automatiquement. NE PAS MODIFIER : il relie la question à sa colonne dans les feuilles Inscriptions / Stagiaires.'
  };
  Object.keys(notes).forEach(function (c) { sh.getRange(1, +c).setNote(notes[c]); });
  sh.getRange(1, CFG_COL.opt).setNote('Types 6, 7 et 8 : une proposition de réponse par colonne.');
  try { sh.getRange(2, CFG_COL.id, maxRows - 1, 1).protect().setDescription('Identifiants techniques').setWarningOnly(true); } catch (err) { /* ignore */ }
}

function cfg_appliquerCouleurs(sh) {
  sh = sh || SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CFG_SHEET);
  var loc = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetLocale() || 'en';
  var sep = /^(en|ja|zh|ko|he|th|hi|ms|fil)/.test(loc) ? ',' : ';';
  var range = sh.getRange(2, 1, Math.max(sh.getMaxRows() - 1, 1), sh.getMaxColumns());
  var rule = function (formula, bg, fc, bold) {
    var b = SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied(formula.replace(/,/g, sep)).setBackground(bg).setRanges([range]);
    if (fc) b.setFontColor(fc);
    if (bold) b.setBold(true);
    return b.build();
  };
  sh.setConditionalFormatRules([
    rule('=LEFT($B2,2)="A "', '#0a4c6a', '#ffffff', true),
    rule('=LEFT($B2,2)="B "', '#d6e6ee', '#0a4c6a', true),
    rule('=LEFT($B2,2)="G "', '#4a8b38', '#ffffff', true),
    rule('=LEFT($B2,2)="H "', '#7a5b00', '#ffffff', true),
    rule('=OR(LEFT($B2,2)="C ",LEFT($B2,2)="D ",LEFT($B2,2)="F ")', '#fff8e1', '#6d5200', false)
  ]);
}

/* Remplace les questions de la feuille Configuration par celles de
   config-defaut.js (une copie de l'ancienne feuille est conservée) et met à
   jour les paramètres de l'événement (dates, lieu, tarifs, textes). Les
   adresses email de la feuille Paramètres ne sont PAS modifiées. */
var CFG_PARAMS_EVENEMENT = ['titre', 'nomEvenement', 'lieuDates', 'association', 'mentionPreinscription', 'prixAvant', 'prixApres',
  'dateLimite', 'inclus', 'texteConvention', 'detailConvention'];
function cfg_remplacerQuestions() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var ui = null; try { ui = SpreadsheetApp.getUi(); } catch (e) { ui = null; }
  if (ui) {
    var rep = ui.alert('Remplacer les questions ?', 'La feuille « Configuration » sera remplacée par les questions de la version actuelle du site (une copie de l\'actuelle est conservée). Les dates, lieu, tarifs et textes de la feuille Paramètres seront mis à jour ; les adresses email ne changent pas. Continuer ?', ui.ButtonSet.YES_NO);
    if (rep !== ui.Button.YES) return;
  }
  var stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd-MM-yyyy HH:mm');
  var sh = ss.getSheetByName(CFG_SHEET);
  if (sh) {
    sh.copyTo(ss).setName(CFG_SHEET + ' (copie ' + stamp + ')');
    sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).clearDataValidations();
    sh.clear(); sh.clearConditionalFormatRules();
  } else sh = ss.insertSheet(CFG_SHEET, 0);
  cfg_ecrireQuestions_(sh);
  var sp = ss.getSheetByName(CFG_PARAMS_SHEET);
  if (sp) {
    sp.copyTo(ss).setName(CFG_PARAMS_SHEET + ' (copie ' + stamp + ')');
    cfg_completerParametres();
    var n = sp.getLastRow();
    if (n > 1) sp.getRange(2, 1, n - 1, 3).getValues().forEach(function (r, i) {
      var k = String(r[2]).trim();
      if (CFG_PARAMS_EVENEMENT.indexOf(k) >= 0) sp.getRange(i + 2, 2).setNumberFormat('@').setValue(String(CFG_DEFAUT.params[k]));
    });
  } else cfg_creerParametres_(ss, false);
  cfg_creerAide_(ss);
  CacheService.getScriptCache().remove(CFG_CACHE_KEY);
  if (ui) ui.alert('✅ Questions remplacées. Anciennes versions conservées : « ' + CFG_SHEET + ' (copie ' + stamp + ') » et « ' + CFG_PARAMS_SHEET + ' (copie ' + stamp + ') ».');
}

/* Ajoute à la feuille Paramètres les lignes nouvelles, sans toucher aux valeurs existantes */
function cfg_completerParametres() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sp = ss.getSheetByName(CFG_PARAMS_SHEET);
  if (!sp) { cfg_creerParametres_(ss, false); return; }
  var cles = sp.getLastRow() > 1 ? sp.getRange(2, 3, sp.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]).trim(); }) : [];
  var ajout = CFG_PARAMS.filter(function (p) { return cles.indexOf(p[0]) < 0; })
    .map(function (p) { return [p[1], CFG_DEFAUT.params[p[0]] !== undefined ? CFG_DEFAUT.params[p[0]] : '', p[0]]; });
  if (ajout.length) {
    var start = sp.getLastRow() + 1;
    sp.getRange(start, 2, ajout.length, 1).setNumberFormat('@');
    sp.getRange(start, 1, ajout.length, 3).setValues(ajout);
    sp.getRange(start, 3, ajout.length, 1).setFontColor('#7f8c8d').setFontFamily('Consolas');
  }
  CacheService.getScriptCache().remove(CFG_CACHE_KEY);
  try { ss.toast(ajout.length ? ajout.length + ' paramètre(s) ajouté(s).' : 'Aucun paramètre manquant.', 'AAMB Stagiaires', 6); } catch (e) { /* éditeur */ }
}

function cfg_creerParametres_(ss, remplacer) {
  var sp = ss.getSheetByName(CFG_PARAMS_SHEET);
  if (!sp) sp = ss.insertSheet(CFG_PARAMS_SHEET, 1);
  var existants = {};
  if (!remplacer && sp.getLastRow() > 1) sp.getRange(2, 1, sp.getLastRow() - 1, 3).getValues().forEach(function (r) { if (r[2]) existants[r[2]] = r[1]; });
  sp.clear();
  sp.getRange(1, 1, 1, 3).setValues([['Paramètre', 'Valeur', 'Clé (ne pas modifier)']])
    .setBackground('#0a4c6a').setFontColor('#ffffff').setFontWeight('bold');
  var rows = CFG_PARAMS.map(function (p) { return [p[1], existants[p[0]] !== undefined ? existants[p[0]] : CFG_DEFAUT.params[p[0]], p[0]]; });
  sp.getRange(2, 2, rows.length, 1).setNumberFormat('@');
  sp.getRange(2, 1, rows.length, 3).setValues(rows);
  sp.setColumnWidth(1, 420); sp.setColumnWidth(2, 460); sp.setColumnWidth(3, 190);
  sp.getRange(2, 3, rows.length, 1).setFontColor('#7f8c8d').setFontFamily('Consolas');
  sp.getRange(2, 1, rows.length, 2).setWrap(true).setVerticalAlignment('middle');
  sp.setFrozenRows(1);
  var ouiNon = SpreadsheetApp.newDataValidation().requireValueInList(['Oui', 'Non'], true).build();
  rows.forEach(function (r, i) { if (r[2] === 'copieValidationStagiaire') sp.getRange(i + 2, 2).setDataValidation(ouiNon); });
}

function cfg_creerAide_(ss) {
  var sa = ss.getSheetByName(CFG_HELP_SHEET);
  if (!sa) sa = ss.insertSheet(CFG_HELP_SHEET, 2);
  sa.clear();
  var t = [
    ['MODE D\'EMPLOI - Modifier les formulaires sans toucher au code', ''],
    ['', ''],
    ['Principe', 'Chaque ligne de la feuille « Configuration » est un élément du formulaire, dans l\'ordre d\'affichage. Pour déplacer une question : couper la ligne entière et l\'insérer ailleurs. Les modifications sont en ligne immédiatement (au plus tard 5 minutes ; menu AAMB Stagiaires > Publier pour forcer).'],
    ['Les deux formulaires', '1) Le formulaire du SERVICE DE FORMATION : toutes les étapes (lignes A), sauf la partie H.\n2) La page du STAGIAIRE (lien reçu par email) : sa fiche (partie G, pré-remplie et modifiable) puis les questions de la partie H.'],
    ['Après chaque modification', 'Menu AAMB Stagiaires > Vérifier la configuration : signale les oublis (proposition manquante, identifiant obligatoire supprimé…).'],
    ['', ''],
    ['TYPES DE LIGNES', ''],
    ['A - Nouvelle étape (page)', 'Commence une nouvelle page du formulaire du service de formation. Le texte devient le titre de la page et de l\'étape.'],
    ['B - Titre de bloc', 'Commence un encadré dans la page, avec ce titre. Le texte d\'aide s\'affiche dans une bulle « ? ».'],
    ['G - Fiche de chaque stagiaire', 'Les questions qui suivent (jusqu\'à la ligne A, B ou H suivante) sont posées POUR CHAQUE stagiaire, avec le bouton « Ajouter un stagiaire ». Le texte de la ligne G sert de titre (« Stagiaire 1 », « Stagiaire 2 »…). Une seule ligne G.'],
    ['H - À compléter par le stagiaire', 'Les questions qui suivent (jusqu\'à la ligne A ou B suivante) n\'apparaissent PAS dans le formulaire du service : elles sont posées au stagiaire sur sa page personnelle (ex. n° d\'adhérent, régime alimentaire). Le texte de la ligne H sert de titre du bloc.'],
    ['C - Texte d\'information', 'Encadré jaune d\'information (pas de réponse).'],
    ['I - Image', 'Image (ex. le lieu du congrès). Colonne A : nom du fichier déposé sur GitHub, en respectant majuscules et minuscules (ex. Diagora.jpg), ou adresse web complète. Texte d\'aide = légende sous l\'image.'],
    ['D - Sous-titre', 'Petit titre en gras (pas de réponse).'],
    ['F - Paragraphe (texte à lire)', 'Texte simple. Une ligne vide = nouveau paragraphe ; une ligne commençant par « - » = liste à puces ; deux espaces puis « - » = sous-liste ; **texte** = gras.'],
    ['1 - Champ libre', 'Texte court (nom, ville…).'],
    ['2 - Texte long', 'Texte sur plusieurs lignes.'],
    ['3 - Email / 4 - Téléphone', 'Comme un champ libre, avec contrôle du format pour l\'email.'],
    ['5 - Nombre', 'Un nombre. Si « Quantité max » est rempli : menu 0, 1, 2… jusqu\'au maximum.'],
    ['6 - Menu déroulant', 'Liste de choix (une seule réponse). Propositions en colonnes K, L, M…'],
    ['7 - Choix unique (boutons)', 'Comme le menu déroulant, avec des boutons (idéal pour 2 à 5 choix).'],
    ['8 - Cases à cocher', 'Plusieurs réponses possibles.'],
    ['', ''],
    ['COLONNES', ''],
    ['Obligatoire', 'Oui = impossible de valider sans répondre.'],
    ['Visible seulement si…', 'Affiche la question seulement selon une réponse précédente de la même partie. Ex. : « Précisez » visible si regime a pour réponse Autre.'],
    ['Libellé court', 'Texte court utilisé dans le récapitulatif, les emails et le bon de commande.'],
    ['Sur le bon de commande PDF', 'Oui = la réponse figure sur le bon de commande (encadré établissement, ou détail de chaque stagiaire pour la partie G).'],
    ['Identifiant', 'Créé automatiquement pour une nouvelle question. Ne jamais le modifier : il relie la question à sa colonne dans les feuilles « Inscriptions » (service) et « Stagiaires » (fiche + partie H).'],
    ['', ''],
    ['IDENTIFIANTS OBLIGATOIRES', '(utilisés par le programme : ne pas supprimer ces lignes)'],
    ['companyName / billingContactName / billingContactEmail', 'Établissement, nom et email du référent : c\'est à cet email que partent le récapitulatif et le bon de commande.'],
    ['nom / prenom / email (partie G)', 'Nom, prénom et email du stagiaire : c\'est à cet email que partent son lien personnel et sa confirmation.'],
    ['', ''],
    ['FEUILLE PARAMÈTRES', 'Titre, lieu et dates, adresses email de l\'AAMB (contact, copie des inscriptions, retour du bon de commande), tarifs et date limite, mention de pré-inscription et textes du bon de commande. Modifier uniquement la colonne « Valeur ».'],
    ['FEUILLE STAGIAIRES', 'Une ligne par stagiaire. « ID inscription » fait le lien avec la ligne du service de formation dans « Inscriptions ».'],
    ['Suivi', 'Pré-inscrit : posé automatiquement à l\'inscription. Validé : à choisir à réception du bon de commande signé (ou menu AAMB Stagiaires > Valider les stagiaires de l\'inscription sélectionnée). Annulé : posé automatiquement quand le service de formation retire le stagiaire. Chaque changement est daté et noté dans l\'Historique.'],
    ['Infos du stagiaire', 'En attente / Complété : le stagiaire a-t-il complété sa page (n° d\'adhérent, régime…) ?'],
    ['Nouvelle édition', 'Menu AAMB Stagiaires > Archiver les inscriptions : copie « Inscriptions », « Stagiaires » et « Historique » puis les vide.'],
    ['Attention', 'Supprimer une question ne supprime pas sa colonne dans les feuilles de réponses (les anciennes réponses sont conservées). Une nouvelle question crée automatiquement sa colonne au premier envoi.']
  ];
  sa.getRange(1, 1, t.length, 2).setValues(t).setWrap(true).setVerticalAlignment('top');
  sa.setColumnWidth(1, 320); sa.setColumnWidth(2, 720);
  sa.getRange(1, 1).setFontSize(14).setFontWeight('bold').setFontColor('#0a4c6a');
  t.map(function (l, i) { return /^[A-ZÈÉ ]{6,}$/.test(l[0]) ? i + 1 : 0; }).filter(Boolean).forEach(function (r) { sa.getRange(r, 1, 1, 2).setBackground('#0a4c6a').setFontColor('#ffffff').setFontWeight('bold'); });
  sa.getRange(3, 1, t.length - 2, 1).setFontWeight('bold');
}
