/* =====================================================================
   CONFIGURATION PAR DÉFAUT DU FORMULAIRE STAGIAIRES
   ---------------------------------------------------------------------
   Copie de secours. En temps normal, les deux pages (service de
   formation et stagiaire) lisent leurs questions dans le Google Sheet
   (feuilles « Configuration » et « Paramètres »).
   Elle est utilisée :
     - si le Google Sheet ne répond pas ;
     - par le Apps Script, une seule fois, pour remplir les feuilles
       (menu AAMB Stagiaires > Initialiser la configuration).
   Les membres de l'association n'ont PAS besoin de modifier ce fichier.
   ===================================================================== */
window.CONFIG_DEFAUT = {
  version: 'defaut-2027',
  params: {
    titre: 'AAMB - JTB 2027 - Toulouse',
    sousTitre: "Formulaire d'Inscription Stagiaires",
    sousTitreStagiaire: 'Compléter mon inscription',
    nomEvenement: 'AAMB - 45èmes Journées Techniques Biomédicales',
    lieuDates: 'Toulouse (Labège) - Diagora - 17 et 18 novembre 2027',
    association: 'AAMB - Association des Agents de Maintenance Biomédicale',
    emailContact: 'jtb.partenaire@aamb.asso.fr',
    emailCopie: 'jtb.partenaire@aamb.asso.fr',
    copieValidationStagiaire: 'Non',
    adresseRetourConvention: 'jtb.partenaire@aamb.asso.fr',
    mentionPreinscription: "PRÉ-INSCRIPTION : cette inscription n'est pas définitive. Pour la finaliser, merci de retourner ce bon de commande daté, signé et cacheté à {adresse}.",
    texteCachet: "Cachet de l'établissement",
    prixAvant: 700,
    prixApres: 800,
    dateLimite: '2027-07-01',
    inclus: 'Inclut les repas du midi des 17 et 18 novembre et le repas du soir du 17 novembre. Hors hébergement et transport.',
    maxStagiaires: 30,
    texteConvention: "J'accepte les conditions de la convention de formation professionnelle.",
    detailConvention: "Je certifie que les stagiaires seront couverts par notre organisme employeur. J'ai pris connaissance des conditions d'annulation. J'autorise l'AAMB à prendre des photos/vidéos des stagiaires.",
    signataireAAMB: "Pour l'AAMB (Frank MISTECKI, Président)"
  },
  rows: [
    { type: 'A', q: '🏢 Établissement & Facturation' },
    { type: 'C', q: "Information importante : la facturation est dématérialisée. Pour les établissements publics, merci de préparer votre numéro de commande et votre numéro SIRET pour le portail CHORUS PRO." },
    { type: 'B', q: "Informations de l'établissement" },
    { type: '1', id: 'companyName', q: "Nom de l'établissement", req: true, short: 'Établissement', bc: true },
    { type: '1', id: 'billingAddress', q: 'Adresse postale', req: true, short: 'Adresse', bc: true },
    { type: '1', id: 'billingZip', q: 'Code postal', req: true, bc: true },
    { type: '1', id: 'billingCity', q: 'Ville', req: true, bc: true },
    { type: '1', id: 'billingSiret', q: 'N° SIRET', req: true, bc: true },
    { type: '1', id: 'billingOrderNum', q: 'N° de commande (Chorus Pro)', bc: true },
    { type: '1', id: 'billingServiceCode', q: 'Code service', bc: true },
    { type: 'B', q: 'Contact pour la facturation (service de formation)', info: 'Le récapitulatif et la convention de formation seront envoyés à l\'adresse email du référent.' },
    { type: '1', id: 'billingContactName', q: 'Nom du référent', req: true, short: 'Référent', bc: true },
    { type: '3', id: 'billingContactEmail', q: 'Email du référent', req: true, short: 'Email du référent', bc: true },
    { type: '4', id: 'billingContactPhone', q: 'Téléphone', short: 'Téléphone du référent', bc: true },

    { type: 'A', q: '👥 Les Stagiaires' },
    { type: 'C', q: "Chaque stagiaire recevra un email confirmant son inscription par votre service, avec un lien personnel pour vérifier ses coordonnées et compléter lui-même son numéro d'adhérent et son régime alimentaire. Son adresse email est donc indispensable." },
    { type: 'G', q: 'Stagiaire', info: 'Ces champs sont remplis par le service de formation pour chaque stagiaire. Le stagiaire les retrouve pré-remplis sur sa page et peut les corriger.' },
    { type: '1', id: 'nom', q: 'Nom', req: true, bc: true },
    { type: '1', id: 'prenom', q: 'Prénom', req: true, bc: true },
    { type: '1', id: 'grade', q: 'Grade / Fonction', req: true, bc: true },
    { type: '1', id: 'etab', q: 'Établissement (si GHT)', short: 'Établissement', bc: true },
    { type: '4', id: 'tel', q: 'Téléphone', req: true },
    { type: '3', id: 'email', q: 'Email', req: true, bc: true },
    { type: 'H', q: 'À compléter' },
    { type: '1', id: 'adherent', q: "N° d'adhérent AAMB", short: "N° d'adhérent", info: "Laissez vide si vous n'êtes pas adhérent." },
    { type: '7', id: 'regime', q: 'Régime alimentaire', req: true, short: 'Régime', options: [{ label: 'Aucun' }, { label: 'Plat végétalien' }] }
  ]
};
