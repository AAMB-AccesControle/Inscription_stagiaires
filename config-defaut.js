/* =====================================================================
   CONFIGURATION PAR DÉFAUT DU FORMULAIRE STAGIAIRES
   (d'après le « Dossier stagiaires TOULOUSE 2027 »)
   ---------------------------------------------------------------------
   Copie de secours. En temps normal, les deux pages (service de
   formation et stagiaire) lisent leurs questions dans le Google Sheet
   (feuilles « Configuration » et « Paramètres »).
   Elle est utilisée :
     - si le Google Sheet ne répond pas ;
     - par le Apps Script pour remplir les feuilles (menu AAMB Stagiaires).
   Les membres de l'association n'ont PAS besoin de modifier ce fichier.
   ===================================================================== */
window.CONFIG_DEFAUT = {
  version: 'defaut-toulouse-2027',
  params: {
    titre: 'AAMB - JTB 2027 - Toulouse',
    sousTitre: "Formulaire d'Inscription Stagiaires",
    sousTitreStagiaire: 'Compléter mon inscription',
    nomEvenement: 'AAMB - 45èmes Journées Techniques Biomédicales',
    lieuDates: 'Toulouse (Labège) - Espace DIAGORA - du 16 au 19 novembre 2027',
    adresseLieu: 'Espace DIAGORA - 150 rue Pierre Gilles de Gennes - 31670 Labège',
    imageLieu: 'diagora-web.jpg',
    association: 'AAMB - Association des Agents de Maintenance Biomédicale - N° SIRET 399 653 781 00027 - N° d\'activité 726 402 303 64',
    emailContact: 'jtb.stagiaire@aamb.asso.fr',
    emailCopie: 'jtb.stagiaire@aamb.asso.fr',
    copieValidationStagiaire: 'Non',
    adresseRetourConvention: 'jtb.stagiaire@aamb.asso.fr',
    mentionPreinscription: "PRÉ-INSCRIPTION : cette inscription n'est pas définitive. Pour la finaliser, merci de retourner ce bon de commande daté, signé et cacheté à {adresse}. Chaque stagiaire et son service de formation recevront ensuite une convocation.",
    texteCachet: "Cachet de l'établissement",
    prixAvant: 700,
    prixApres: 800,
    dateLimite: '2027-07-01',
    inclus: 'Les frais comprennent les repas du midi des 17 et 18 novembre 2027 et le repas du soir du 17 novembre 2027 (ainsi que le transport en car le cas échéant). Hébergement, transport et autres repas du soir à la charge de l\'employeur.',
    maxStagiaires: 30,
    texteConvention: "J'ai pris connaissance de la convention de formation professionnelle (articles 1 et 2) et j'en accepte les conditions.",
    detailConvention: "Je certifie que les stagiaires seront couverts par leur organisme employeur contre les risques d'accident du travail et de trajet. J'ai pris connaissance des conditions de règlement, de rétractation et de désistement.",
    signataireAAMB: "Pour l'AAMB (Frank MISTECKI, Président)"
  },
  rows: [
    /* ---------------- Page 1 : présentation ---------------- */
    { type: 'A', q: '📋 Présentation' },
    { type: 'F', q: "**45èmes Journées Techniques Biomédicales - Toulouse (Labège), du mardi 16 au vendredi 19 novembre 2027.**\n\nCe formulaire permet au service de formation d'inscrire un ou plusieurs stagiaires. Il remplace la fiche d'inscription papier et la convention de formation professionnelle.\n\n- **Date limite d'inscription : 30 octobre 2027.**\n- Frais de formation par stagiaire :\n  - **700 € TTC** pour toute inscription complète enregistrée au plus tard le **30 juin 2027** ;\n  - **800 € TTC** à compter du **1er juillet 2027**.\n- Les frais comprennent les repas du midi des 17 et 18 novembre et le repas du soir du 17 novembre (ainsi que le transport en car le cas échéant). L'hébergement n'est en aucun cas pris en charge.\n\nÀ la validation, vous recevez par email le récapitulatif et le **bon de commande** à retourner daté, signé et cacheté : c'est lui qui rend l'inscription définitive. Chaque stagiaire reçoit un email pour vérifier ses coordonnées et compléter son numéro d'adhérent et son régime alimentaire." },
    { type: 'B', q: 'Contacts' },
    { type: 'D', q: "Gestion du dossier d'inscription" },
    { type: 'F', q: "**jtb.stagiaire@aamb.asso.fr**\n- Mathieu GALAN - Centre Hospitalier de Rodez - Tél. 06 88 84 75 97\n- Emmanuel LAPORTE - Centre Hospitalier de Bagnols-sur-Cèze - Tél. 06 07 50 48 03\n- Référent handicap : sedric.blin@aamb.asso.fr" },
    { type: 'D', q: 'Organisation du congrès et des interventions' },
    { type: 'F', q: "**aamb.toulouse@gmail.com**\n- Alain VALADE - CH de Villefranche-de-Rouergue - alain.valade@aamb.asso.fr - Tél. 05 65 65 30 67 / 06 83 33 27 82\n- Aliénor PIRAT - CHU de Toulouse - pirat.a@chu-toulouse.fr - Tél. 05 61 77 22 75 / 06 15 12 46 36\n- Sandrine AUDINOS LOUBIERES - CHU de Toulouse - audinos.loubieres@chu-toulouse.fr - Tél. 05 61 77 91 67 / 06 77 93 64 02\n- Sylvie AUDINOS - CHU de Toulouse - audinos.sylvie@gmail.com - Tél. 06 74 38 45 44" },
    { type: 'D', q: 'Renseignement financier, règlement et facturation' },
    { type: 'F', q: "Christian BENDELE - Trésorier AAMB - 211 rue d'Altorf, 67120 Dachstein\n- christian.bendele@aamb.asso.fr / cbendele.aamb@aliceadsl.fr - Tél. 06 08 96 42 81" },

    /* ---------------- Page 2 : établissement ---------------- */
    { type: 'A', q: '🏢 Établissement & Facturation' },
    { type: 'C', q: "Depuis 2020, la facturation est totalement dématérialisée : la facture est soit déposée sur le portail CHORUS PRO, soit envoyée à l'adresse email du service de formation." },
    { type: 'B', q: "Établissement employeur" },
    { type: '1', id: 'companyName', q: "Nom de l'établissement", req: true, short: 'Établissement', bc: true },
    { type: '1', id: 'billingAddress', q: 'Adresse postale', req: true, short: 'Adresse', bc: true },
    { type: '1', id: 'billingZip', q: 'Code postal', req: true, bc: true },
    { type: '1', id: 'billingCity', q: 'Ville', req: true, bc: true },
    { type: '1', id: 'billingSiret', q: 'N° SIRET', req: true, bc: true, info: "N° SIRET de l'établissement de santé (14 chiffres)." },
    { type: 'B', q: 'Facturation', info: "Établissement public : la facture est déposée sur CHORUS PRO. Il est indispensable de communiquer dès l'inscription le n° de commande, le n° SIRET et le code du service destinataire ; à défaut, l'inscription ne sera pas effective.\n\nÉtablissement privé ou prise en charge par une société : la facture est envoyée à l'adresse email du responsable." },
    { type: '7', id: 'billingType', q: 'Mode de facturation', req: true, short: 'Facturation', bc: true, options: [{ label: 'CHORUS PRO (établissement public)' }, { label: 'Facture par email (établissement privé / société)' }] },
    { type: '1', id: 'billingOrderNum', q: 'N° de commande', req: true, bc: true, condId: 'billingType', condVal: 'CHORUS PRO (établissement public)' },
    { type: '1', id: 'billingServiceCode', q: 'Code du service destinataire', short: 'Code service', req: true, bc: true, condId: 'billingType', condVal: 'CHORUS PRO (établissement public)' },
    { type: '7', id: 'priseEnCharge', q: 'Prise en charge de la formation', short: 'Prise en charge', bc: true, options: [{ label: 'ANFH' }, { label: 'Ordre de mission' }, { label: 'Autre' }] },
    { type: '1', id: 'priseEnChargeRef', q: 'Référence de la prise en charge', short: 'Réf. prise en charge', bc: true, info: "N° de dossier ANFH, n° d'ordre de mission ou précision." },
    { type: 'B', q: 'Responsable (service de formation)', info: "Le récapitulatif et le bon de commande sont envoyés à cet email : merci de l'inscrire très lisiblement. Le responsable signe le bon de commande." },
    { type: '1', id: 'billingContactName', q: 'Nom et prénom du responsable', req: true, short: 'Responsable', bc: true },
    { type: '1', id: 'billingContactQualite', q: 'Qualité / fonction', req: true, short: 'Qualité', bc: true },
    { type: '3', id: 'billingContactEmail', q: 'Email', req: true, short: 'Email du responsable', bc: true },
    { type: '4', id: 'billingContactPhone', q: 'Téléphone', req: true, short: 'Téléphone du responsable', bc: true },

    /* ---------------- Page 3 : stagiaires ---------------- */
    { type: 'A', q: '👥 Les Stagiaires' },
    { type: 'C', q: "Chaque stagiaire recevra un email confirmant son inscription par votre service, avec un lien personnel pour vérifier ses coordonnées et compléter lui-même son numéro d'adhérent et son régime alimentaire. Son adresse email est donc indispensable." },
    { type: 'G', q: 'Stagiaire', info: 'Ces champs sont remplis par le service de formation pour chaque stagiaire. Le stagiaire les retrouve pré-remplis sur sa page et peut les corriger.' },
    { type: '1', id: 'nom', q: 'Nom', req: true, bc: true },
    { type: '1', id: 'prenom', q: 'Prénom', req: true, bc: true },
    { type: '1', id: 'grade', q: 'Grade / Fonction', req: true, bc: true },
    { type: '1', id: 'etab', q: 'Établissement (si GHT / groupement)', short: 'Établissement', bc: true, info: 'Nécessaire si GHT / groupement.' },
    { type: '4', id: 'tel', q: 'Téléphone professionnel', short: 'Téléphone', req: true },
    { type: '3', id: 'email', q: 'Email du stagiaire', short: 'Email', req: true, bc: true, info: 'Merci de l\'inscrire très lisiblement : le stagiaire y reçoit son lien personnel et sa convocation.' },
    { type: 'H', q: 'À compléter' },
    { type: '1', id: 'adherent', q: "N° d'adhérent AAMB", short: "N° d'adhérent", info: "Laissez vide si vous n'êtes pas adhérent." },
    { type: '7', id: 'regime', q: 'Régime alimentaire particulier', req: true, short: 'Régime', options: [{ label: 'Aucun' }, { label: 'Plat végétalien' }] },
    { type: '7', id: 'referentHandicap', q: 'Souhaitez-vous être mis(e) en relation avec le référent handicap ?', short: 'Référent handicap', info: 'Les locaux sont certifiés ERP. En cas de difficulté spécifique liée au handicap, vous serez mis(e) en relation avec un référent afin de trouver des solutions dans la mesure du possible.', options: [{ label: 'Non' }, { label: 'Oui' }] },

    /* ---------------- Page 4 : convention ---------------- */
    { type: 'A', q: '📜 Convention de formation' },
    { type: 'C', q: "Conditions de la convention de formation professionnelle. Elles s'appliquent à cette inscription : merci de les lire avant de valider (case à cocher à l'étape suivante)." },
    { type: 'F', q: "**AAMB** - 74 avenue de la Libération, 54750 Trieux, représentée par Frank MISTECKI, son Président.\nN° SIREN 399 653 781 - N° SIRET 399 653 781 00027 - Code APE 911 C - N° d'activité 726 402 303 64, délivré par le Préfet de région Aquitaine.\n\nEn application du livre IX du Code du travail portant organisation de la formation professionnelle continue, dans le cadre de l'éducation permanente et des articles L 950 et suivants de ce livre, la convention est conclue entre l'AAMB d'une part et l'établissement employeur d'autre part." },
    { type: 'B', q: 'Article 1 - La formation' },
    { type: 'D', q: 'Intitulé du stage' },
    { type: 'F', q: '45èmes Journées Techniques Biomédicales (Toulouse 2027).' },
    { type: 'D', q: 'Objectif' },
    { type: 'F', q: "Cette formation a pour objectif d'acquérir un perfectionnement ou d'entretenir des connaissances :\n- techniques et/ou physiologiques liées au domaine biomédical ;\n- liées à la sécurité des dispositifs médicaux soumis aux obligations de maintenance et de contrôle qualité définis aux articles L 5212-1 et D665-5-3 du Code de la santé publique ;\n- liées à l'utilisation des dispositifs médicaux." },
    { type: 'D', q: 'Programme' },
    { type: 'F', q: "Le contenu des formations indiqué dans le pré-programme est de deux types :\n- une formation intégrant le besoin médical et l'aspect physiologique défini par un praticien hospitalier, professeur ou médecin, et la réponse technique appliquée définie par les fabricants de dispositifs médicaux ou leurs formateurs ; le cas échéant, des experts techniques (ingénieurs biomédicaux), administratifs (personnel hospitalier, ARS, ANSM…) ou médicaux du sujet concerné ;\n- des ateliers techniques réalisés par des formateurs techniques donnant lieu, suivant le cas, à l'obtention d'une qualification permettant au technicien d'appréhender le dispositif médical." },
    { type: 'D', q: 'Public' },
    { type: 'F', q: "Professionnels de la maintenance des équipements médicaux et biomédicaux travaillant dans les établissements de santé ou leurs prestataires.\n\nLes locaux utilisés sont certifiés ERP. En cas de difficulté spécifique liée au handicap qui serait signalée, le stagiaire sera mis en relation avec un référent spécifique afin de trouver des solutions dans la mesure du possible." },
    { type: 'D', q: 'Méthode' },
    { type: 'F', q: "La formation est assurée en salle de conférence ; les moyens mis en œuvre sont audiovisuels. Des entractes permettent aux stagiaires l'accès aux différents stands des partenaires. L'ensemble du contenu pédagogique des JTB est accessible à tous les stagiaires.\n\nLes ateliers sont réalisés dans une pièce annexe. Le formateur met à disposition des participants les dispositifs médicaux et les équipements de contrôle, de mesure et d'essai (ECME) permettant le bon déroulement de l'atelier." },
    { type: 'D', q: 'Évaluation de la formation' },
    { type: 'F', q: "Après chaque intervention en salle de conférence ainsi qu'à la suite des ateliers, chaque stagiaire peut flasher le QR code qui lui est présenté, afin d'évaluer la qualité de la présentation et d'améliorer les prestations l'année suivante." },
    { type: 'D', q: 'Durée, lieu, dates, horaires et déroulement' },
    { type: 'F', q: "Le stage se déroule sur 4 jours, du **mardi 16 au vendredi 19 novembre 2027**, à **l'espace DIAGORA, 150 rue Pierre Gilles de Gennes, 31670 Labège**.\n- Mardi 16 novembre : accueil des stagiaires à partir de 13 h 00, fin de la journée à 17 h 30.\n- Mercredi 17 et jeudi 18 novembre : de 8 h 30 à 17 h 30.\n- Vendredi 19 novembre : de 8 h 30 à 12 h 00, clôture des JTB 2027 et remise des certificats de réalisation.\n\n**Chaque stagiaire ainsi que son service de formation recevront, à la suite de la convention signée des deux parties, une convocation aux Journées Techniques Biomédicales.**" },
    { type: 'B', q: 'Article 2 - Conditions' },
    { type: 'D', q: 'Accueil et couverture des stagiaires' },
    { type: 'F', q: "Les stagiaires accueillis par l'AAMB se trouvent dans la position de travailleurs en formation. Ils sont couverts par leur organisme employeur contre tous les risques d'accidents du travail proprement dits et d'accidents de trajet au sens de la législation en vigueur.\n\nLa couverture des risques de dommage aux tiers, aux locaux et aux matériels, durant les heures de formation, est incluse dans le prix de la formation." },
    { type: 'D', q: 'Contrôle de la présence et certificat de réalisation' },
    { type: 'F', q: "Lors de son enregistrement, le stagiaire reçoit le règlement intérieur de la formation auquel il doit se soumettre ; il y est mentionné l'acceptation par le stagiaire d'être pris en photo ou en vidéo. Ces images pourront être diffusées dans la presse locale, la presse professionnelle et sur le site internet de l'AAMB. La présence de chaque stagiaire est vérifiée à l'aide du QR code de son badge à l'accès à la salle de conférence et aux ateliers.\n\nLe certificat de réalisation n'est délivré au stagiaire, par les membres du conseil de formation et de perfectionnement, qu'au moment de son départ, après vérification des listes d'émargement et des évaluations.\n\n**En cas d'absence, de présence irrégulière ou d'évaluation insuffisante, le certificat de réalisation n'est pas délivré et l'employeur est avisé.**" },
    { type: 'D', q: 'Coût des frais de formation' },
    { type: 'F', q: "En contrepartie de ces actions de formation, l'établissement employeur dont dépendent les stagiaires, ou l'organisme prenant en charge le stagiaire, s'engage à acquitter **les frais de formation, qui s'élèvent à 700 € TTC par stagiaire pour toute inscription complète enregistrée au plus tard le 30 juin 2027**. **Pour toute inscription à compter du 1er juillet 2027, les frais de formation s'élèvent à 800 € TTC.**\n\n**Ces frais comprennent les repas du midi des 17 et 18 novembre 2027 et le repas du soir du 17 novembre 2027 (ainsi que le transport en car le cas échéant). En aucun cas les frais d'hébergement des stagiaires ne sont pris en charge par l'organisation.**" },
    { type: 'D', q: 'Règlement des frais de formation et justificatifs' },
    { type: 'F', q: "La convention signée entre les parties constitue un justificatif de l'engagement des deux parties. À l'issue de la formation, le trésorier de l'AAMB transmet la facture correspondante ainsi qu'une copie des attestations de présence des stagiaires. Les frais sont à régler dans un délai d'un mois après la formation, à réception de la facture, soit à l'adresse du trésorier indiquée sur la facture et à l'ordre de l'AAMB, soit par virement sur le compte de l'AAMB.\n\n**La facturation est totalement dématérialisée : la facture est soit envoyée à l'adresse email du service de formation, soit déposée sur le portail CHORUS PRO. Dans ce second cas, il est indispensable de communiquer dès l'inscription le n° de commande, le n° SIRET de l'établissement de santé et le n° du service destinataire. À défaut, l'inscription ne sera pas effective et sera conditionnée à l'envoi de ces informations.**\n\nPour un stagiaire d'un établissement privé ou pris en charge par une société, la facture est envoyée à l'adresse email communiquée.\n\nLes frais de transport, d'hébergement et de restauration du soir (hormis le repas du soir du 17 novembre 2027) ne sont pas compris dans le montant de la formation et restent à la charge de l'organisme employeur.\n\nPour les stagiaires étrangers, l'inscription effective et l'envoi des documents de convocation n'ont lieu qu'à réception de l'intégralité des frais d'inscription, au plus tard deux mois avant le début de la formation, soit le **17 septembre 2027** (délai nécessaire à une éventuelle demande de visa)." },
    { type: 'D', q: 'Rétractation et litiges' },
    { type: 'F', q: "Le stagiaire ou l'organisme payeur peut se rétracter **dans un délai de dix jours** à compter de la date de signature de la convention. En cas de force majeure (ou raison de service), l'organisme payeur peut annuler la formation sous conditions : le motif doit être argumenté, justifié (documents à l'appui) et validé par l'association.\n\nEn cas de litige relatif à la convention, les parties procèdent par accord amiable. **Tout désistement non reconnu comme étant de force majeure moins de 30 jours avant le début de la formation implique le paiement de l'intégralité du montant de la formation.**" }
  ]
};
