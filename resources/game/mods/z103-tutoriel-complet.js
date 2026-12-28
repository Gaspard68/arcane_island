/* ===== Module 103 : Tutoriel complet (Aide → Tutoriel complet, ou /tutocomplet) — tout le jeu expliqué, chapitre par chapitre ===== */
(() => {
  'use strict';

  const touch = () => typeof IS_TOUCH !== 'undefined' && IS_TOUCH;
  const adm = () => typeof IS_ADMIN !== 'undefined' && IS_ADMIN;
  const ST = {ch: -1}; /* -1 = le sommaire */
  /* où on en est : le dernier chapitre ouvert et les chapitres déjà lus (gardés sur cet appareil, par leur titre) */
  const MEM = 'arcane_tuto_complet';
  const mem = () => { try { const m = JSON.parse(localStorage.getItem(MEM) || '{}'); return {last: m.last || '', read: Array.isArray(m.read) ? m.read : []}; } catch (e) { return {last: '', read: []}; } };
  const remember = t => { try { const m = mem(); m.last = t; if (!m.read.includes(t)) m.read.push(t); localStorage.setItem(MEM, JSON.stringify(m)); } catch (e) { void e; } };

  /* un chapitre : icône, titre, paragraphes, et des boutons pour essayer tout de suite */
  const C = (ico, t, lines, go) => ({ico, t, lines, go: go || []});

  function chapters() {
    const T = touch();
    const list = [
      C('👋', 'Bienvenue sur Arcane Island', [
        'Arcane Island est un jeu d’aventure : tu explores des îles et des mondes, tu combats des monstres avec des épées, des arcs et de la magie, tu apprivoises des montures, tu construis ta maison et tu joues avec tes amis.',
        'Ce tutoriel explique <b>tout le jeu</b>, chapitre par chapitre. Lis-les dans l’ordre ou choisis directement celui qui t’intéresse dans le sommaire. Le jeu retient le chapitre où tu t’es arrêté : en rouvrant le tutoriel, le bouton « ▶ Reprendre où j’en étais » t’y ramène, et les chapitres déjà lus ont un ✓. Les boutons verts en bas de chaque chapitre ouvrent la fenêtre dont on parle, pour essayer tout de suite.',
        '<b>Compte ou invité ?</b> En invité, tu joues tout de suite. Avec un <b>compte</b> (un pseudo et un mot de passe), ta partie est sauvegardée sur le serveur : tu la retrouves sur n’importe quel ordinateur, tablette ou téléphone, et tu peux jouer en multijoueur. Ajoute ton e-mail dans <b>Compte</b> pour recevoir un code si tu oublies ton mot de passe.',
        'Ta partie se sauvegarde toute seule. Tu n’as jamais besoin d’appuyer sur un bouton pour enregistrer.'
      ], [['Mon compte', '/compte']]),
      C('🕹️', 'Se déplacer et regarder', [
        T ? 'Le <b>joystick</b> en bas à gauche te fait marcher : pose ton pouce dessus et fais-le glisser. Le bouton <b>Saut</b> te fait sauter et grimper sur les rochers.' : '<b>Z Q S D</b>, <b>W A S D</b> ou les <b>flèches</b> pour marcher. La <b>souris</b> sert à viser. <b>Espace</b> (ou Maj) pour sauter et grimper sur les rochers. La <b>molette</b> rapproche ou éloigne la caméra.',
        T ? 'Dans le <b>menu</b>, le bouton de vue change de caméra. Avec la <b>vue libre</b>, glisse le doigt sur l’écran pour tourner la caméra autour de toi, la monter ou la baisser. Il y a aussi la 1re personne (tu vois par les yeux de ton personnage) et la vue du dragon (derrière toi).' : 'Touche <b>V</b> (ou le bouton de vue du menu) pour changer de caméra. Avec la <b>vue tournante</b>, les flèches ← et → tournent la caméra autour de toi. Il y a aussi la 1re personne (tu vois par les yeux de ton personnage) et la vue du dragon (derrière toi).',
        'Dans l’eau, tu nages. Avec certaines montures, tu peux <b>voler</b> (touche F ou bouton Voler).',
        '<b>Voler avec une monture</b> : sur une monture qui vole, touche F (ou le bouton Voler) ouvre la liste des îles où aller. Tape dans la <b>barre de recherche</b> en haut le nom d’une île ou d’un univers pour la trouver tout de suite.',
        'La <b>mini-carte</b> en haut montre où tu es (flèche blanche), les monstres (points rouges), les personnages (points verts), les autres joueurs (points bleus), les portails (carrés violets) et les mini-jeux cachés (étoile dorée). Touche-la pour l’ouvrir en grand : tant que la grande carte est ouverte, les monstres ne peuvent pas te toucher.',
        'Dans une <b>maison</b> (la tienne, celle d’un ami ou d’un habitant), la mini-carte et la grande carte montrent l’<b>intérieur vu du dessus</b> : les pièces, les meubles, les portes et les objets à utiliser (points jaunes).'
      ]),
      C('🗺️', 'La carte, les marques et les repères', [
        T ? 'La <b>mini-carte</b> est le rond en haut à droite. Touche-la pour ouvrir la <b>grande carte</b> : tant qu’elle est ouverte, tu ne bouges pas et les monstres ne peuvent pas te toucher. « Fermer » la referme.' : 'La <b>mini-carte</b> est le rond en haut à droite. Clique dessus pour ouvrir la <b>grande carte</b> : tant qu’elle est ouverte, tu ne bouges pas et les monstres ne peuvent pas te toucher. « Fermer » la referme.',
        '<b>Ce que veut dire chaque marque</b> : la <b>flèche blanche</b>, c’est toi (elle pointe là où tu regardes) · <b>points rouges</b> : monstres (un gros point rouge avec son nom = un boss) · <b>points verts</b> : personnages (PNJ) · <b>points bleus</b> : les autres joueurs (cachés dans l’arène) · <b>carrés violets</b> : portails, avec le nom du monde où ils mènent.',
        'Sur la grande carte, en plus : <b>rectangles orange</b> = maisons · <b>formes grises</b> = bâtiments et constructions · <b>petits points vert foncé</b> = arbres (bois) · <b>petits points gris</b> = rochers (pierre) · <b>losanges de couleur</b> = filons de minerai (de la couleur du minerai).',
        '<b>Marques spéciales</b> : <b>étoile jaune</b> qui clignote = mini-jeu caché (elle devient verte quand tu l’as fait) · <b>cercle rouge en pointillés</b> = tornade (zone dangereuse) · <b>🔭</b> = point de vue · <b>🌋</b> = volcan sous-marin trouvé · <b>🌀</b> = trou de ver ouvert · <b>📍</b> = tes repères. Le bouton <b>❔ Légende</b> de la grande carte rappelle tout ça.',
        'Sur les îles de monstres, la carte est couverte de <b>brouillard</b> sombre : il part là où tu passes. Monte sur le <b>point de vue 🔭</b> de l’île pour enlever tout le brouillard d’un coup.',
        '<b>Poser un repère (balise) 📍</b> : ouvre la grande carte, écris un nom dans la case « Nom du repère » (ou laisse-la vide), touche <b>📍 Repère</b> puis touche l’endroit de la carte. Le repère apparaît sur la grande carte et sur la mini-carte, avec son nom. Pour l’<b>enlever</b>, touche encore 📍 Repère puis touche le repère. 20 repères au plus par île ; ils sont gardés avec ta partie.',
        '<b>En mer</b>, la grande carte devient la <b>carte de la Grande Mer</b> : vue de loin, elle ne montre que quelques noms. Zoome, ou passe la souris sur une île, pour lire les autres. La loupe 🔍 de la mini-carte marche aussi en mer : de loin, normale ou tout près. Tout est dans le chapitre « Ton bateau et la Grande Mer ».'
      ]),
      C('🎮', 'Jouer à la manette', [
        'Sur <b>ordinateur</b>, tu peux jouer avec une manette <b>Xbox</b>, <b>PlayStation</b> ou une autre manette compatible.',
        '<b>Pour la brancher</b> : relie-la à l’ordinateur avec son câble USB, ou connecte-la en Bluetooth dans les réglages de l’ordinateur (Windows : Paramètres → Bluetooth et appareils → Ajouter un appareil ; sur la manette, maintiens le bouton d’appairage jusqu’à ce que la lumière clignote).',
        'Ouvre ensuite le jeu et <b>appuie sur n’importe quel bouton</b> de la manette : le navigateur ne la montre au jeu qu’après un premier appui. Un message « 🎮 Manette branchée » apparaît alors. Le clavier et la souris marchent toujours en même temps.',
        '<b>Les boutons</b> : joystick gauche = se déplacer · <b>joystick droit = regarder à gauche, à droite, en haut et en bas</b> (en vue du dessus, il passe tout seul en vue de dos) · A / Croix = sauter · X / Carré ou RT / R2 = attaquer (maintenu : en boucle) · B / Rond = roulade · Y / Triangle = parler, interagir (s’asseoir, dormir, coffre de ta maison), câlin pour apprivoiser · LB / L1 = boire une potion · RB / R1 = attaque spéciale · LT / L2 = parade · Select / Share = monter ou descendre de ta monture · Start / Options = menu des commandes · clic du joystick gauche = voler · clic du joystick droit = auto-clic (VIP) · croix ↑ = changer de vue · croix ↓ = roue des emotes · croix ← → = arme précédente ou suivante · bouton central = clavier à l’écran · pavé tactile (PlayStation) = sac.',
        '<b>Choisir tes boutons</b> : tape /manette. Pour chaque action (sauter, attaquer, potion, sac, carte, tchat…), touche « Changer » puis appuie sur le bouton de la manette que tu veux. Comme pour les touches du PC, un bouton ne fait qu’une action : s’il servait déjà, il est retiré de l’ancienne. « Remettre comme au début » remet tout. Les actions qui passent par une touche suivent aussi tes touches choisies dans /touches.',
        '<b>Écrire à la manette</b> : le <b>bouton central</b> ouvre un clavier à l’écran, pour le tchat ou pour la case de la fenêtre ouverte. Croix ou joystick gauche = changer de touche · A / Croix = écrire · Y / Triangle = Entrée · X / Carré = effacer · B / Rond = fermer · LT / L2 = majuscules · RT / R2 = accents et signes · LB / RB = bouger le curseur. Si l’ordinateur garde le bouton central pour lui (menu Xbox ou Steam), mets « Clavier à l’écran » sur un autre bouton dans /manette.',
        '<b>Où écrire à la manette</b> : dans une fenêtre, choisis une case avec la croix et appuie sur A / Croix, le clavier s’ouvre dedans. Une case de nombre montre seulement des chiffres. L’écran de connexion marche aussi : écris ton pseudo, Y / Triangle passe au mot de passe, et encore Y / Triangle pour jouer.',
        '<b>Et le sac ?</b> Le bouton central ouvrait le sac avant : il ouvre maintenant le clavier. Sur une manette PlayStation, le sac est sur le pavé tactile. Sur Xbox, tape /manette et choisis un bouton pour « Sac ». Si tu avais déjà mis une autre action sur le bouton central, elle y reste : choisis un bouton pour « Clavier à l’écran ».',
        '<b>Dans les fenêtres</b> : le <b>joystick gauche</b> (ou le droit) fait défiler la fenêtre · la <b>croix</b> passe d’un bouton à l’autre (il est entouré en jaune) · A / Croix appuie dessus · LB / RB montent ou descendent d’une page · B / Rond ou Start ferment la fenêtre.',
        '<b>🎮 Les mini-jeux</b> : ils se jouent tous à la manette. Joystick gauche : un pointeur jaune à l’écran. A : toucher ; garde A appuyé pour glisser (billard, golf, tir à l’arc, dessin, tangram). Croix : aller d’un bouton à l’autre. LB / RB : le bouton d’avant ou d’après. Joystick droit : faire défiler. X : Espace. Y : Entrée. B ou Start : quitter.',
        '<b>Les jeux aux flèches</b> (serpent, blocs, luge, danse, taquin, rythme, course de scarabées) : la croix ou le joystick font les flèches, A fait Espace. 💣 Champ de mines : A creuse, Y pose un drapeau. 🫧 Billes : croix ← et → pour viser, A pour tirer. 🔭 Télescope : joystick pour chercher, LT / RT pour zoomer, LB / RB pour la netteté, A pour la photo.',
        '<b>Dans les jeux</b> : ♟️ échecs : la croix choisit une case (cadre jaune), A joue, Y ouvre tes parties, Select quitte · 🏰 catapulte : croix pour viser, A ou X pour tirer, B pour la lâcher · 🏎️ karts : joystick gauche pour tourner, A ou X pour lancer ton bonus · 🎨 dessins et mélodie : la croix déplace le carré jaune, A colorie ou pose la note · 🏗️ atelier des parcours : la croix choisit un bouton en haut de l’écran, Y appuie dessus, A saute · réglette : croix ← et →.',
        '<b>En bateau</b> : joystick gauche = naviguer · croix = choisir un bouton en bas de l’écran, puis Y pour appuyer · Y sans rien choisir = parler à quelqu’un tout près · B = oublier le bouton choisi. <b>Sur la carte de la Grande Mer</b> : la croix déplace le carré jaune et montre le nom de l’île, A met le cap dessus, LT / RT dézooment ou zooment. Dans /manette, tu peux aussi mettre sur un bouton : piloter ton bateau, la carte de la Grande Mer, et rendre la barre au bateau.',
        '<b>Réglages</b> (dans /manette) : vitesse du joystick droit, inverser le haut et le bas, et vibrations quand tu prends un coup (oui ou non).',
        '<b>Ça ne marche pas ?</b> Appuie sur un bouton de la manette, vérifie qu’elle est bien allumée et connectée à l’ordinateur, puis recharge la page. Utilise Chrome, Edge ou Firefox à jour. Sur téléphone et tablette, joue plutôt avec l’écran tactile.'
      ], [['Boutons de la manette', '/manette']]),
      C('⌨️', 'Toutes les touches du clavier', [
        '<b>Se déplacer</b> : Z Q S D (ou W A S D, ou les flèches) · <b>Espace</b> ou <b>Maj</b> = sauter (en vol : monter) · <b>Alt</b> = descendre en vol · <b>molette</b> = rapprocher ou éloigner la caméra · <b>V</b> = changer de vue.',
        '<b>Combattre</b> : <b>X</b> ou <b>clic gauche</b> = attaquer · <b>clic droit maintenu</b> = coup chargé · <b>1 à 5</b> = changer d’arme · <b>K</b> = roulade · <b>O</b> = parade · <b>G</b> = attaque spéciale · <b>L</b> = sort combiné · <b>T</b> = transformation · <b>N</b> = auto-clic (VIP) · <b>,</b> (virgule) = bulle de temps.',
        '<b>Soins et montures</b> : <b>H</b> = potion de vie · <b>U</b> = potion de mana · <b>R</b> = monter ou descendre de ta monture · <b>F</b> = voler · <b>E</b> = parler, ouvrir, s’asseoir, dormir, apprivoiser.',
        '<b>Fenêtres</b> : <b>I</b> = sac · <b>J</b> = quêtes · <b>B</b> = écurie · <b>C</b> = commandes · <b>P</b> = multijoueur · <b>0</b> = roue des emotes · <b>Y</b> = mode photo · <b>M</b> = couper le son · <b>Entrée</b> = tchat · <b>/</b> = taper une commande · <b>Échap</b> (ou R) = fermer la fenêtre ou la grande carte.',
        '<b>En mer</b> : <b>8</b> = piloter ton bateau, ou en descendre · <b>9</b> = carte de la Grande Mer · <b>;</b> = rendre la barre au bateau, qui suit le cap tout seul · <b>:</b> = taille de la mini-carte. Sur un clavier français, 8 et 9 marchent sans Maj. Ces touches se changent aussi dans /touches.',
        '<b>Changer tes touches</b> : tape /touches, touche « Changer » à côté d’une action puis appuie sur la nouvelle touche. À la manette, c’est /manette (voir le chapitre « Jouer à la manette »).'
      ], [['Touches au choix', '/touches'], ['Boutons de la manette', '/manette']]),
      C('⚔️', 'Combattre', [
        T ? 'Le bouton <b>Attaque</b> frappe le monstre le plus proche (la visée est automatique).' : '<b>Clic gauche</b> (ou X) pour attaquer vers la souris.',
        T ? 'Touche une arme dans la barre du bas pour la prendre en main.' : 'Les touches <b>1 à 5</b> (ou un clic sur la barre du bas) changent d’arme.',
        '<b>Roulade</b> (touche K ou bouton Roulade) : tu es intouchable pendant un court instant. <b>Parade</b> (touche O ou bouton Parade) : un bouclier qui bloque les coups.',
        '<b>Attaque spéciale</b> (touche G ou bouton Spécial) : celle de ta monture, ou celle de ton arme si elle a une ★. <b>Sort</b> (touche L) : un sort fait de 2 éléments que tu choisis avec /sorts (feu, glace, foudre, vent, terre).',
        'Certains monstres sont des <b>élites</b> (plus forts, avec un pouvoir) ou <b>dorés</b> (très rares, beaucoup de récompenses, ils s’enfuient au bout de 2 minutes). Les <b>boss</b> gardent la fin des mondes.',
        'Avec le <b>VIP</b>, l’<b>auto-clic</b> (touche <b>N</b>, /autoclic ou le bouton ⚡) attaque tout seul pendant 5 minutes en visant le monstre le plus proche, puis se recharge en 30 minutes. Tout est expliqué dans le chapitre « Le VIP ».',
        T ? '<b>Coup chargé</b> : garde le doigt sur le bouton 💥, une barre se remplit, puis lâche : plus tu as attendu (jusqu’à 1 seconde), plus le coup est fort (jusqu’à 2,5 fois).' : '<b>Coup chargé</b> : garde le <b>clic droit</b> appuyé, une barre se remplit, puis lâche : plus tu as attendu (jusqu’à 1 seconde), plus le coup est fort (jusqu’à 2,5 fois).',
        'Les <b>chiffres de dégâts</b> ont une couleur : rouge et gros pour un coup critique, orange pour le feu, bleu pour la glace, jaune pour la foudre, vert pour le poison, violet pour la magie.',
        'Un <b>bouclier</b> (/boucliers) se porte au bras gauche et enlève une partie de chaque coup reçu, de 6 % (bois) à 24 % (dragon). Tu en portes un seul à la fois.',
        'À l’<b>arène PvP</b>, coche « 2 contre 2 » pour un combat à 4 joueurs en 2 équipes. Tu ne peux pas frapper ton équipier, et l’équipe gagnante se partage les mises.',
        'Chaque monstre vaincu te donne de l’expérience, de l’argent et de la force. Il entre aussi dans ton <b>carnet de chasse</b> (/monstres).'
      ], [['Sorts combinés', '/sorts'], ['Carnet des monstres', '/monstres'], ['Boucliers', '/boucliers']]),
      C('❤️', 'Vie, mana et soins', [
        'Tu as une barre de <b>vie</b> et une barre de <b>mana</b> (aussi appelée ki). Les sorts, les transformations et certaines armes utilisent du mana.',
        T ? 'Le bouton <b>Potion</b> boit une potion de soin.' : 'La touche <b>H</b> boit une potion de soin.',
        'Tes potions sont dans /potions. <b>Dormir</b> dans un lit (maisons du village, ou ta maison une fois la porte construite) remet ta vie et ton mana au maximum. Monter de niveau aussi.',
        'Chaque île demande sa <b>tenue</b> (combinaison spatiale dans l’espace, plongée sous l’eau, armure ignifugée dans les volcans…). Sans elle, tu perds de la vie chaque seconde.'
      ], [['Mes potions', '/potions']]),
      C('⭐', 'Niveaux, force et talents', [
        'Bats des monstres pour remplir ta barre d’<b>expérience</b>. À chaque niveau, une animation dorée l’annonce. Il n’y a pas de niveau maximum.',
        'La <b>force</b> augmente tes dégâts. Chaque monstre vaincu donne autant de force que son niveau ; vendre une arme ou une potion en donne aussi.',
        'Dégâts d’un coup = dégâts de l’arme + niveau × 0,1 + force × 0,05.',
        '<b>Talents</b> (/talents) : 1 point par niveau à placer dans Force, Vie, Vitesse, Mana ou Critique. <b>Classe</b> (/classe) : Guerrier (plus de vie), Mage (plus de mana) ou Archer (armes à distance).',
        '<b>Teintures</b> (/teintures, ou le Teinturier de l’Île de départ) : change la couleur de ton arme et de ton armure (rouge, bleu, vert, or, noir, blanc, violet ou arc-en-ciel animé). Les autres joueurs voient aussi tes couleurs.',
        'On peut aussi <b>acheter des niveaux</b> avec de l’argent (onglet Compte ou /acheterniveau).'
      ], [['Talents', '/talents'], ['Classe', '/classe']]),
      C('🗡️', 'Armes, forge et enchantements', [
        'Le <b>Forgeron</b> vend des armes (épées, haches, arcs, bâtons magiques…) et des outils : pioche, hache, pelle, canne à pêche. Chaque univers a sa forge et ses armes.',
        'Une arme monte de niveau quand tu <b>combines</b> plusieurs exemplaires (/combiner). L’arme que tu tiens gagne aussi de l’expérience à chaque monstre vaincu (/armes).',
        'L’<b>Enchanteresse</b> ajoute des enchantements à tes armes. Tu peux aussi sertir des <b>gemmes</b> (/gemmes) : feu, gel, dégâts, argent ou mana.',
        'Range les armes que tu n’utilises pas dans le <b>coffre</b> (sur la Base, puis dans ta maison). Vends celles en trop à la forge (/vendre) : argent, force, bois et pierre.',
        'Certaines armes rares ne se trouvent que dans des <b>trésors cachés</b> (creuse avec une pelle et E), sur les boss ou en récompense de quête.'
      ], [['Mes armes', '/armes'], ['Vendre', '/vendre']]),
      C('👕', 'Tenues, profil et transformations', [
        'La tenue de base est gratuite. Les autres coûtent 250 $ (les personnages spéciaux 1 000 $) : panneau <b>Profil et tenues</b> ou /tenues. Chaque tenue spéciale vient avec son arme.',
        'Clique sur ta photo en haut à gauche (ou /profil) pour choisir ta photo, son cadrage et sa couleur de fond.',
        'Avec la tenue de Goku ou de Vegeta, la touche <b>T</b> (ou le bouton ⚡) te transforme : plus de dégâts et de vitesse, mais ça consomme du mana.'
      ], [['Tenues', '/tenues'], ['Profil', '/profil']]),
      C('🐴', 'Montures', [
        '<b>Tous les monstres s’apprivoisent</b>, même les boss : approche-toi, appuie sur <b>E</b> (ou Action) et ne bouge plus pendant 1,6 seconde. Il faut d’abord avoir vaincu ce monstre une fois (sinon un cadenas 🔒 s’affiche).',
        'Ton <b>écurie</b> (touche B ou /ecurie) range tes montures, avec leur <b>niveau</b> sous leur nom (elles montent de niveau quand tu les montes, /montures). La touche <b>R</b> (ou bouton Monture) te fait monter ou descendre. Chaque monture a son attaque spéciale (G) ; certaines volent (F).',
        'Dans l’écurie, tu peux aussi relâcher une monture, l’envoyer au <b>Sanctuaire</b>, l’envoyer en <b>expédition</b> (elle rapporte des objets même quand tu ne joues pas), en faire un <b>compagnon</b>, ou faire un <b>élevage</b> de 2 montures pour créer une nouvelle espèce.',
        '<b>Utiliser l’écurie</b> : touche une monture pour la choisir. Elle s’affiche tout en haut (« Monture choisie »), avec son niveau, son pouvoir et les boutons Monter, Relâcher, Vendre… <b>Pour la changer de place</b>, appuie dessus et fais-la glisser (à la souris ou au doigt) jusqu’à la case que tu veux, puis lâche-la : sur une case vide, elle y va ; sur une case déjà prise, les deux montures échangent leur place. Si tu glisses près du haut ou du bas de la fenêtre, les boîtes défilent toutes seules.',
        '<b>Ranger et retrouver</b> : en haut de l’écurie, « Trier et chercher » range toutes tes montures (par niveau, par nom, par monde ou les dorées d’abord) et la barre de recherche fait ressortir celles qui correspondent. Donne un <b>surnom</b> à la monture choisie : il s’affiche à côté de son nom et au-dessus d’elle quand tu la montes. L’<b>Album des espèces</b> (/albummontures) montre toutes les espèces trouvées et celles qui te manquent.',
        '<b>Montures qui nagent 🌊</b> : les montures de la mer (poissons, raies, méduses, pieuvres et celles des Abysses) restent à la surface et vont beaucoup plus vite dans l’eau profonde.',
        '<b>De vraies photos</b> : l’écurie, les compagnons, l’élevage et le carnet montrent la vraie photo de chaque monstre, avec ses couleurs (dorée, nocturne, ombre ou choisies en élevage).',
        '<b>Élevage</b> (/elevage) : touche « Parent 1 » sur une monture et « Parent 2 » sur une autre. Une photo de chaque bébé possible s’affiche : la forme du parent 1 avec les couleurs du parent 2, l’inverse, ou tout comme l’un des deux parents. Touche celui que tu veux. Dans « 🖌️ Encore plus de choix », choisis aussi toi-même la <b>couleur du corps</b> et la <b>couleur des détails</b> (35 couleurs, ↺ = comme l’espèce) et la <b>taille</b> (de ×0,60 à ×1,50) : la photo du bébé change en direct. Dans « 🎨 Couleur de chaque partie du corps », touche une partie (elle est en rose sur sa petite photo : tête, yeux, dents, cornes, pattes, queue…) puis sa couleur. Pour un bébé en <b>forme de dragon</b> (dragon, hydre, wyverne, gargouille, Dragon Ancien…), « 🐉 Corps du bébé dragon » permet de choisir les <b>ailes</b> et les <b>cornes</b> (aucune, petites, normales, grandes), et <b>1, 2 ou 3 têtes</b> si un des parents est une <b>hydre</b>. Dans « ⚡ Pouvoirs du bébé » (bébé 🧬 d’une nouvelle espèce), choisis son <b>attaque spéciale</b> (celle d’un parent ou aucune), s’il <b>vole</b> ou non, sa <b>vitesse</b> (celle d’un parent ou la plus rapide +0,1) et ses <b>bonus</b> (d’un parent, des deux ou aucun). Touche ensuite « Lancer l’élevage » (5 000 $). 30 minutes plus tard, touche « Récupérer le bébé ». Le bébé garde son <b>arbre de famille</b> (parents et grands-parents), et il a 1 chance sur 100 d’être un <b>bébé arc-en-ciel 🌈</b> qui change de couleur tout le temps. Un bébé aux couleurs choisies a 🎨 devant son nom : tout le monde le voit comme ça, et il le garde si tu le vends, l’échanges ou le donnes.',
        'Sur une grande monture, un autre joueur peut <b>monter derrière toi</b> : il clique sur « Monter » près de toi, puis tu tapes /monte.'
      ], [['Écurie', '/ecurie'], ['Expéditions', '/expeditions'], ['Élevage', '/elevage']]),
      C('🐾', 'Compagnons', [
        'Les <b>œufs</b> se trouvent dans les coffres au trésor, sur les monstres dorés et dans les récompenses des défis. Un œuf éclot en marchant.',
        'Jusqu’à <b>3 compagnons</b> te suivent (bouton « L’emmener »), attaquent les monstres près de toi et te font gagner plus d’argent. Ils montent de niveau quand vous battez des monstres ensemble : au niveau 25, ils évoluent.',
        'Ils apprennent une <b>capacité tous les 10 niveaux</b> : niveau 10 ❤️ soin, niveau 20 🧪 potions trouvées, niveau 30 ❄️ Gel (immobilise un monstre), niveau 40 🛡️ Bouclier (moins de dégâts reçus), niveau 50 🔥 Rage (une énorme attaque).',
        'Ton compagnon peut aussi affronter celui d’un dresseur au tour par tour (/combatcompagnon).',
        'Les compagnons qui ne te suivent pas se promènent dans <b>ta maison</b>. Approche-toi et « 🐾 Caresser » : +20 XP de compagnon, une fois par jour pour chacun.'
      ], [['Compagnons', '/compagnons']]),
      C('🗺️', 'Îles, mondes et voyages', [
        'Tu commences sur l’<b>Île de départ</b>, sans danger, avec les grandes attractions (musée, donjon, banque, statues des légendes…). Juste à côté, <b>Havrebrume</b> a la druidesse, le forgeron, l’enchanteresse, l’écurie, les portails et le port.',
        'Les <b>portails</b> de chaque île principale mènent à ses mondes, remplis de monstres. Plus un monde est loin, plus il est dur : certains demandent un niveau minimum.',
        'Les <b>portails spéciaux</b> (Donjon des Ombres, miroir magique, vieux portail, labyrinthe, grottes…) et les <b>personnages spéciaux</b> (Maître des jeux, banquier, teinturier, primes, montgolfière, Rok le Chasseur…) sont tous sur l’<b>Île de départ</b>. Chaque île principale garde son forgeron, son enchanteur, ses quêtes, son écurie, son capitaine, son postier et sa pierre de téléportation.',
        'Au <b>port</b>, le capitaine t’emmène en <b>bateau</b> vers les autres îles (univers sous l’eau, dans les nuages, dans l’espace…). Bouton « Passer » ou Échap pour sauter le voyage.',
        'Les <b>pierres de téléportation</b> bleues t’emmènent tout de suite dans un monde déjà visité (/teleport). /mondes donne la liste de tous les lieux.',
        'L’île <b>Base</b> est ton chez-toi : ta maison, une forêt, une mine et le coffre d’armes.',
        'Sur les îles de monstres, la <b>carte</b> (et la mini-carte) est couverte de <b>brouillard</b> : il part quand tu t’approches. Chaque île a un <b>point de vue 🔭</b> : regarde l’île depuis là-haut et tout le brouillard part (plus de l’expérience la première fois).',
        'Sur la grande carte, touche <b>📍 Repère</b> (tu peux lui donner un nom), puis touche la carte pour poser un repère. Touche un repère en mode 📍 pour l’enlever. 20 repères par île.',
        T ? 'Près d’un arbre, touche le bouton d’action « 🌳 Grimper à l’arbre » pour monter tout en haut. Pour descendre, « Descendre de l’arbre » ou marche dans le vide.' : 'Près d’un arbre, appuie sur <b>E</b> (« 🌳 Grimper à l’arbre ») pour monter tout en haut. Pour descendre, appuie encore sur E ou marche dans le vide.',
        'De temps en temps, un <b>trou de ver 🌀</b> s’ouvre près de toi pendant 3 minutes : entre dedans et il t’emmène sur une île au hasard (parmi celles de ton niveau).',
        'Dans la mer, plonge loin de la plage : chaque île a un <b>volcan sous-marin 🌋</b> (marqué sur la carte une fois trouvé). Autour, des <b>poissons de lave</b> (poisson épique) : approche-toi et attrape-les.'
      ], [['Bateau', '/bateau'], ['Téléportation', '/teleport'], ['Liste des mondes', '/mondes']]),
      C('📜', 'Quêtes et objectifs', [
        'La <b>Druidesse</b> donne des quêtes spéciales. Tes quêtes en cours sont dans le panneau Quêtes (touche J). Tu peux en épingler une à l’écran avec /epingle.',
        'Les <b>défis du jour</b> (/defis) : 3 défis qui changent à minuit. Réussis-en un chaque jour : le 7e jour, un grand coffre.',
        'Le <b>tableau des primes</b> (/primes) : 3 monstres recherchés chaque jour.',
        'Les <b>succès</b> (/succes) récompensent tes exploits en bronze, argent et or, avec des titres et des cadres de profil.',
        'La <b>quête du jour</b> (/quetedujour) est faite rien que pour toi : pour ton niveau, et pour ce que tu fais le plus (combattre, pêcher ou miner). Elle change à minuit et rapporte de l’argent et de l’expérience.',
        'Les <b>habitants se souviennent de toi</b> : ils t’appellent par ton pseudo et comptent tes visites (un cœur toutes les 3 visites, un cadeau à la 10e). Tes amis habitants : /habitants.'
      ], [['Défis du jour', '/defis'], ['Primes', '/primes'], ['Succès', '/succes'], ['Quête du jour', '/quetedujour'], ['Habitants', '/habitants']]),
      C('⛏️', 'Récolter et métiers', [
        'Frappe les <b>arbres</b> avec une hache pour le bois, les <b>rochers</b> avec une pioche pour la pierre, et les <b>filons</b> de minerai pour les minerais (plus un minerai est rare, plus il faut de coups). Tout repousse.',
        '<b>Pêche</b> : prends une canne à pêche, vise l’eau et attaque. Quand ça mord, appuie quand le trait est dans la zone verte. Ta collection : /poissons.',
        '<b>Potager</b> (/jardin) : plante des graines, elles poussent même quand tu ne joues pas. <b>Alchimie</b> (/alchimie) : mélange 3 ingrédients pour des potions spéciales.',
        'Il y a aussi des métiers comme mineur, couture, poterie, menuiserie, boulangerie… : tu les trouves tous dans la fenêtre <b>Activités</b>.',
        'Le <b>livre de recettes</b> (/cuisine) mélange poissons et récoltes pour des plats à bonus de 10 à 15 minutes : vie qui remonte, vitesse, expérience, dégâts, protection, argent.',
      ], [['Poissons', '/poissons'], ['Potager', '/jardin'], ['Alchimie', '/alchimie'], ['Recettes', '/cuisine']]),
      C('🏠', 'Ta maison', [
        'Sur l’île Base, le <b>chantier</b> (/maison) construit ta maison en 8 étapes avec du bois, de la pierre, des minerais et de l’argent.',
        'Les 8 étapes : fondations, murs, toit, porte, cheminée, étage, balcon, jardin. Le chantier montre ce qu’il faut pour la suivante.',
        '<b>Pourquoi construire ?</b> Chaque étape donne un <b>bonus pour toujours</b>, partout dans le jeu : fondations et murs <b>+5 % de vie max</b> chacun · toit et porte <b>+10 % de mana max</b> chacun · cheminée <b>+10 % d’expérience</b> · étage <b>+10 % d’argent</b> · balcon <b>+5 % de vitesse</b> · jardin <b>+10 % d’expérience et d’argent</b>. Le cadre « Bonus de ta maison » du chantier montre ceux que tu as déjà.',
        'Une fois la porte construite, entre : 5 <b>grandes pièces</b> (salon, cuisine, chambre, salle de bain, atelier), avec de la place pour tous tes meubles. Les portes sur les côtés mènent d’une pièce à l’autre. Le chevalet « Décorer » change les couleurs et les meubles.',
        '<b>Te reposer chez toi</b> : dans ta maison (pas chez un ami), ta vie et ton mana remontent vite tout seuls, encore plus vite si tu as construit la cheminée.',
        '<b>Visiter la maison d’un ami</b> : tu vois sa maison comme elle est vraiment (ses meubles à leur place, ceux de la menuiserie, ses poteries, ses tableaux, ses trophées, ses figurines, ses peluches, son sapin, ses photos et ses animaux). Tu ne peux rien y changer. Le panneau « 🏆 Concours » est dans la pièce, pour voter pour sa maison.',
        T ? 'Dans ta maison : ton lit pour dormir, les chaises et le canapé pour t’asseoir, ton coffre d’armes et le chaudron d’alchimie. Approche-toi et touche le bouton <b>Action</b>. Tes amis peuvent venir la visiter.' : 'Dans ta maison : ton lit pour dormir, les chaises et le canapé pour t’asseoir, ton coffre d’armes et le chaudron d’alchimie. Approche-toi et appuie sur <b>E</b> (Y / Triangle à la manette). Tes amis peuvent venir la visiter.',
        T ? 'L’<b>atelier de peinture</b> (/peinture) : choisis une couleur et touche ou glisse sur les cases pour peindre un tableau de 16 × 16. Choisis ensuite la pièce de ta maison où l’accrocher : il prend une place libre sur un mur, jamais devant un meuble. 6 tableaux au plus, chacun dans sa pièce.' : 'L’<b>atelier de peinture</b> (/peinture) : choisis une couleur et clique ou glisse sur les cases pour peindre un tableau de 16 × 16. Choisis ensuite la pièce de ta maison où l’accrocher : il prend une place libre sur un mur, jamais devant un meuble. 6 tableaux au plus, chacun dans sa pièce.'
      ], [['Ma maison', '/maison'], ['Peinture', '/peinture']]),
      C('💰', 'Argent et commerce', [
        'Tu gagnes de l’argent en battant des monstres, en vendant tes objets (/vendre), avec les primes, les défis, les mini-jeux et les trésors.',
        'La <b>banque</b> (/banque) garde ton argent et rapporte 1 % par jour.',
        'Sur l’<b>Île du Commerce</b> : installe-toi à un stand pour vendre à tout le monde, ou à une table pour échanger avec un joueur.',
        'Tes <b>montures</b> et tes <b>compagnons</b> peuvent aussi être vendus (stand, enchères), échangés, donnés par courrier ou misés à l’arène : ils gardent leur <b>niveau</b> (un compagnon niveau 43 arrive niveau 43), et dorés ou nocturnes restent pareils. La selle et l’armure d’une monture restent chez toi.',
        'L’<b>hôtel des ventes</b> (/encheres) vend aux enchères. Le <b>courrier</b> (/courrier ou le bouton 📬 Courrier du menu) envoie une lettre, de l’argent ou des objets à un joueur, même s’il n’est pas connecté. L’onglet <b>📤 Envoyés</b> (/envoyes) montre tes lettres envoyées et leur état : pas encore lue, lue, cadeau récupéré ou jetée.',
        'Au marché, le <b>prix moyen</b> de chaque objet (à l’unité, sur les 30 derniers jours) s’affiche quand tu choisis quoi vendre, et sous la liste des objets à acheter.',
        '<b>Prêts</b> (/prets, ou « 🤝 Demander un prêt » dans ta liste d’amis) : demande de l’argent à un joueur. S’il accepte, c’est <b>lui qui choisit la date limite</b> (le jour et l’heure) pour le rendre, entre 1 heure et 60 jours, et l’argent arrive tout seul sur ton compte. Après cette date, <b>0,5 % de la somme prêtée</b> est pris chaque jour sur ton compte et donné au prêteur, jusqu’à ce que tu aies tout rendu.'
      ], [['Banque', '/banque'], ['Enchères', '/encheres'], ['Courrier', '/courrier'], ['Envoyés', '/envoyes'], ['Prêts', '/prets']]),
      C('👥', 'Multijoueur et amis', [
        'Avec un compte, le bouton <b>Multijoueur</b> (touche P) te met dans une <b>session</b> (25 joueurs maximum). Partage son code pour inviter tes amis, ou rejoins une autre session avec un code.',
        T ? 'Le bouton <b>/</b> ouvre le chat pour parler aux autres.' : 'La touche <b>Entrée</b> ouvre le chat pour parler aux autres.',
        'Tout le monde voit le même monde et la même météo, mais <b>chacun a ses propres monstres</b> : personne ne te vole tes combats.',
        'Ajoute des <b>amis</b> avec leur pseudo, crée ou rejoins une <b>guilde</b> (/guilde), lance un <b>duel</b> amical (/duel Pseudo) ou combats sur l’île Arène.',
        'La <b>roue des emotes</b> (touche 0 ou bouton 😀) : saluer, danser, applaudir, s’asseoir… Les autres joueurs les voient.',
        '<b>Voir ta session en direct</b> (/direct, ou le bouton « En direct » du Multijoueur) : une carte où les autres joueurs de ta session bougent en temps réel, monde par monde, avec ce que fait chacun, sa vie et sa distance.',
        'Tes derniers <b>combats d’arène</b> (gagnés, perdus, contre qui et ce qui était en jeu) : /historiquearene.',
        '<b>Messages rapides</b> : en bas de la roue 😀, 8 messages (« Viens ici ! », « Merci ! »…). Un toucher et il s’affiche dans une bulle au-dessus de toi et dans le tchat. Change-les avec /messagesrapides.',
        '<b>Ton statut</b> (/statut) : 🟢 en ligne, 🟠 occupé ou ⛔ ne pas déranger. Les autres le voient à côté de ton pseudo et dans leur liste d’amis. En « ne pas déranger », les invitations n’affichent plus de message.',
        '<b>Coffre partagé</b> : dans ta liste d’amis, « 📦 Coffre partagé » ouvre un coffre à vous deux. Ce que l’un y met, l’autre peut le prendre.',
        '<b>🔔 Notifications</b> (Menu → 🔔 Notifications, ou /notifs) : tout ce que tu as reçu dans le jeu ces dernières 24 heures (demandes d’amis, invitations, courrier, annonces du jeu et des admins, prêts, duels, guilde, messages des admins…). En haut, « À traiter maintenant » : accepte ou refuse une demande d’ami, réponds à une demande de prêt. Les autres ont un bouton « Ouvrir » qui mène à la page où tu les récupères (le cadeau du jour ouvre le calendrier, un œuf ouvre les compagnons…) ; une fois ouverte, le bouton disparaît. La liste est gardée avec ta partie : tu la retrouves sur tous tes appareils. Un point rouge sur ☰ Menu et un nombre sur le bouton montrent qu’il y a du nouveau. <b>Chercher</b> : écris un mot dans la barre de recherche (un pseudo, « prêt », « village »…), la liste se filtre pendant que tu écris. <b>Trier</b> : plus récentes, plus anciennes, nouvelles d’abord ou par sorte. À la manette, l’action « Notifications » ouvre la liste (à choisir dans /manette).',
        '<b>Signaler un joueur</b> aux admins (insultes, triche, arnaque…) : /signaler Pseudo, ou le bouton 🚩 dans la liste des joueurs du Multijoueur.'
      ], [['Guilde', '/guilde'], ['Emotes', '/emotes'], ['Mes combats d’arène', '/historiquearene'], ['En direct', '/direct'], ['Statut', '/statut'], ['Messages rapides', '/messagesrapides']]),
      C('🏘️', 'Les villages entre amis', [
        'Un <b>village</b>, c’est ta <b>Base partagée</b> avec tes amis : 50 habitants au plus. Il faut un compte en ligne. Ouvre-le avec <b>Multijoueur → 🏘️ Village</b>, /village, ou Menu → Activités → 🏘️ Village entre amis. Sans village, ce bouton montre la liste des villages.',
        '<b>Fonder un village</b> : donne-lui un nom et clique sur « Fonder le village ». Tu en es le chef 👑. <b>Inviter</b> : onglet 👥 Habitants, clique sur le pseudo d’un de tes amis. Il reçoit une notification et choisit « Rejoindre » ou « Refuser ».',
        '<b>Demander à rejoindre</b> : dans la liste des villages (/villages), clique sur « 🙋 Demander à rejoindre ». Le chef et ses adjoints reçoivent une notification et voient ta demande en haut de /village : ils cliquent sur « Accepter » ou « Refuser ».',
        '<b>La Base du village</b> : quand tu es dans un village, ta Base devient celle de tous les habitants. L’île <b>grandit</b> à chaque nouvel habitant : un village d’1 habitant a la taille d’une Base, et un village de 50 habitants est une fois et demie plus large. Les 6 premières maisons sont à côté de celles des PNJ. Les suivantes font le tour de l’île, côte à côte, porte tournée vers le centre (un 2e cercle s’ajoute après 24 maisons). La grotte, la forge et le portail sont partagés. Les trois quarts des PNJ de la Base gardent leur maison (23 sur 30, dont le forgeron, l’enchanteresse, la druidesse, le tailleur et le palefrenier), et des villageois se promènent sur les sentiers et dans l’herbe : approche-toi et appuie sur E pour leur parler.',
        '<b>Choisir l’emplacement de ta maison</b> : dans /village, « 🏠 Ta maison », choisis un terrain libre (son numéro et sa direction : nord, est… ; quand tout est pris, les 2 places suivantes sont proposées), ou va sur un terrain libre de l’île et appuie sur E. Le chef déplace sa maison tout de suite. Pour les autres habitants, le chef reçoit la demande et l’accepte ou la refuse. Tu peux annuler ta demande tant qu’il n’a pas répondu.',
        '<b>Une maison à côté des PNJ</b> : 6 terrains (n° 51 à 56) sont entre les maisons des PNJ, au milieu du village, là où il y avait des maisons de PNJ. Les premiers habitants s’y installent tout seuls. Quand quelqu’un quitte le village, la maison la plus loin prend une place plus près du centre et l’île peut rétrécir. Ces terrains sont marqués « 🏡 PNJ » dans la liste des terrains libres.',
        '<b>Le centre du village</b> : la fontaine au milieu de la place, avec la forge, le drapeau et les <b>2 tables d’échange</b>. Il y a aussi 2 petites places pavées : au nord, derrière la forge, les 3 <b>tableaux des meilleurs habitants</b> (niveau, force, argent) autour du blason, et à l’est, le long du sentier du hameau, le <b>marché</b> de 5 stands en fer à cheval.',
        '<b>Le marché</b> : approche-toi d’un stand libre et appuie sur E. Coche jusqu’à 6 objets, choisis la quantité et le prix à l’unité, puis « Ouvrir mon stand ». Le marchand PNJ les vend même quand tu n’es pas là, jusqu’à ce que tout soit vendu ou que tu reprennes tes objets. Un stand par habitant. Récupère l’argent de tes ventes dans /village. Au marché, 2 marchands PNJ vendent aussi leurs marchandises : Rosalie (potions) et Gustave (bois, pierre, fer, cristal).',
        '<b>La session du village</b> : en multijoueur, dès que tu arrives au village (Base, grotte, maisons), tu rejoins automatiquement la session du village (jusqu’à 50 joueurs) et tu retrouves les habitants présents. En repartant, tu retrouves automatiquement la session où tu étais avant. Dans Multijoueur, elle s’affiche avec ses 50 places, et on ne peut pas y entrer avec son code : seulement en allant sur l’île du village.',
        '<b>Les PNJ du village se promènent</b> sur les sentiers et dans l’herbe (comme Bertille la bûcheronne). Tous les joueurs présents sur l’île voient les mêmes PNJ au même endroit, avec les mêmes déplacements. Quand ils font une pause près de toi, ils se tournent vers toi ; appuie sur E pour leur parler. Le forgeron, l’enchanteresse, la druidesse et le palefrenier restent devant leur maison, et le Gardien du Sanctuaire à côté de son portail.',
        '<b>Invité par un habitant</b> : si un habitant t’invite chez lui (Multijoueur), tu arrives sur l’île de son village (si tu as une autorisation), pas sur une Base ordinaire.',
        '<b>Chef et adjoints</b> : le chef nomme des adjoints (onglet 👥 Habitants). Le chef et les adjoints invitent, acceptent les demandes, renvoient un habitant et autorisent des visiteurs. Si le chef part, son adjoint (ou le plus ancien habitant) devient chef.',
        '<b>Les visiteurs</b> : un joueur qui n’habite pas le village a besoin d’une autorisation pour aller sur l’île : pour une visite (24 heures) ou permanente. Le chef ou un adjoint écrit son pseudo dans l’onglet 👥 Habitants. Le visiteur voit alors le village dans /village → « Villages où tu peux aller ». Il peut entrer dans les maisons, acheter au marché et écrire dans le <b>livre d’or</b> du port.',
        '<b>Coffre commun</b> (onglet 🏦 Coffre) : tout le monde dépose de l’argent ou des objets, le chef et les adjoints retirent. <b>Niveau du village</b> : les monstres battus et les ventes des habitants le font monter, et chaque niveau donne +1 % d’argent et d’expérience à tous. <b>Défi de la semaine</b> : battez ensemble assez de monstres, puis chacun récupère sa récompense.',
        '<b>Tchat du village</b> (onglet 💬 Tchat) : seuls les habitants le lisent, même loin du village, avec une notification. <b>Blason</b> : le chef choisit un symbole et une couleur. Il flotte sur la place des tableaux, derrière la forge, et s’affiche à côté du pseudo des habitants.',
        '<b>Événements spéciaux</b> : à certaines heures, pendant 15 minutes : pluie d’étoiles (marche dessus pour les ramasser), chasse au trésor (5 coffres cachés) ou fête (+50 % d’argent et d’expérience au village). Le prochain est annoncé dans /village.',
        '<b>Le tableau des notes</b>, au port : donne de 1 à 5 étoiles à la maison de chaque autre habitant (onglet ⭐ Notes). Tu ne peux pas noter ta propre maison. Pour visiter une maison, appuie sur E devant sa porte ; en sortant, tu reviens devant cette maison.',
        '<b>Quitter le village</b> : dans /village, « 🚪 Quitter le village », à tout moment. Ton stand ferme et tes objets te reviennent. Ta Base redevient la tienne seule. À la manette, l’action « Village entre amis » ouvre la fenêtre (à choisir dans /manette).',
      ], [['Mon village', '/village'], ['Les villages', '/villages']]),
      C('🌦️', 'Temps, météo et événements', [
        'Une journée du jeu dure 2 heures réelles (1 heure du jeu = 5 minutes) : le jour puis la nuit étoilée. Les saisons changent aussi.',
        'La <b>météo</b> (pluie, neige, orage…) est la même pour tous les joueurs.',
        'Toutes les 2 heures (0 h, 2 h, 4 h…), un <b>boss géant</b> attaque les îles principales pendant 10 minutes : tape /boss pour savoir quand il revient.',
        'D’autres événements arrivent tout seuls : invasions, monstres dorés, pluie de météorites, fêtes (Halloween, Noël…), tournois.',
        '<b>Fête des îles</b> : chaque île principale a sa fête une fois par an, toujours le même jour (heure de Paris). Ce jour-là, sur elle et sur toutes les îles de son univers : <b>+50 % d’expérience et d’argent</b>, et des guirlandes. /fetedesiles montre la fête du jour et les 6 prochaines, avec leur date.',
        '<b>Carnaval</b> : la semaine qui finit le jour de Mardi gras (vraies dates). Les monstres portent des chapeaux et des masques, des confettis tombent, et les monstres donnent <b>25 % d’argent en plus</b>.',
        '<b>Nouvel An</b> : le 31 décembre à partir de 23 h (heure de Paris), un compte à rebours s’affiche en haut. À minuit : un <b>feu d’artifice</b> autour de toi pendant 15 minutes et un cadeau (autant de $ que la nouvelle année).',
        '<b>Pluie d’étoiles filantes</b> : parfois la nuit, des étoiles traversent le ciel et quelques-unes tombent près de toi. Va dessus et appuie sur le bouton d’action pour <b>faire un vœu</b> : argent, expérience, potions, vitesse ou argent doublé pendant 3 minutes. Elles disparaissent après 1 min 30.'
        ,'<b>Événements des admins</b> (/evenements) : les admins préparent des événements (expérience ou argent × 2, plus de monstres dorés, étoiles filantes, feu d’artifice, cadeau). Un message s’affiche quand ils commencent, et certains reviennent chaque semaine à la même heure.',
        '<b>Événements sur une île</b> : un événement peut envahir une île de monstres, y faire apparaître un <b>boss géant</b> ou y mettre plus de monstres dorés. Va sur cette île : un bandeau en haut montre le temps qui reste. Le boss géant vaincu donne 10 000 $ et 3 potions (une fois par événement).'
      ], [['Boss géant', '/boss'], ['Météo', '/meteo'], ['Fête des îles', '/fetedesiles'], ['Événements', '/evenements']]),
      C('🎮', 'Mini-jeux et défis', [
        'Des <b>mini-jeux cachés</b> sont dans les mondes (une étoile dorée sur la mini-carte). Le Grimoire du Néant récompense ceux qui les réussissent tous.',
        'La <b>tour des épreuves</b> (/tour), le <b>donjon des Ombres</b> (/donjon), le <b>donjon infini</b> (/infini), le labyrinthe et le temple du jour, les courses de montures (/course)…',
        'La fenêtre <b>Activités</b> (/activites) montre toutes les activités du jeu, chacune avec son explication et un bouton pour l’ouvrir.'
      ], [['Activités', '/activites'], ['Tour', '/tour'], ['Donjon', '/donjon']]),
      C('📋', 'À quoi sert chaque fenêtre du menu', [
        'Le bouton <b>☰ Menu</b> (en haut à droite) ouvre toutes les fenêtres du jeu. Un <b>point rouge</b> dessus veut dire qu’une notification est arrivée.',
        '<b>Sac (I)</b> : tes armes, objets, minerais, potions et ressources ; équipe une arme, mange, vends ou trie. · <b>Quêtes (J)</b> : tes quêtes en cours et leur récompense. · <b>Écurie (B)</b> : tes montures, rangées en boîtes : choisis celle à monter, renomme, relâche, élevage, expéditions. · <b>Compagnons</b> : les animaux qui te suivent et t’aident à combattre.',
        '<b>Toutes les activités</b> : la liste de tout ce qu’on peut faire dans le jeu, avec un bouton pour chaque activité. · <b>Défis du jour</b> : 3 petits défis qui changent chaque jour, avec une récompense. · <b>Poissons</b> : ton carnet de pêche (les poissons attrapés et ceux qui manquent).',
        '<b>Multijoueur (P)</b> : les joueurs connectés, tes amis et les demandes d’amis, les invitations, rejoindre une session, l’arène et les échanges. · <b>📬 Courrier</b> : écrire une lettre à un joueur, lire tes lettres et récupérer les objets envoyés. · <b>🔔 Notifications</b> : tout ce que tu as reçu ces dernières 24 heures, avec un bouton pour répondre. · <b>💬 Tchat</b> : afficher ou cacher la zone des messages.',
        '<b>Compte</b> : pseudo, mot de passe, e-mail, langue, graphismes, taille et place des boutons, mode une main, daltonien, notifications du téléphone. · <b>Vue (V)</b> : changer de caméra (de haut, libre ou tournante, 1re personne, dragon). · <b>Son</b> : musique et bruitages. · <b>Commandes (C)</b> : toutes les commandes à taper dans le tchat. · <b>Aide</b> : toutes les explications, avec une recherche, et ce tutoriel. · <b>Quitter</b> : enregistrer et revenir à l’écran de connexion.',
        'Les fenêtres des activités s’ouvrent aussi avec leur commande (par exemple /prets ou /elevage) : les derniers chapitres de ce tutoriel les donnent toutes, rangées par sorte, avec à quoi elles servent et comment faire.'
      ], [['Activités', '/activites'], ['Commandes', '/commandes'], ['Aide', '/aide']]),
      C('⚙️', 'Réglages', [
        'Dans <b>Compte</b> : la langue (français ou anglais), changer de pseudo ou de mot de passe, ajouter ton e-mail.',
        '<b>Graphismes</b> (/graphismes, ou dans Compte) : <b>Normaux</b>, le plus fluide, parfait sur téléphone ; <b>Élevés</b>, avec les lumières qui brillent, l’eau qui reflète le ciel, l’écume sur la plage et la nuit ; <b>Ultra</b>, avec en plus les ombres douces, les rayons du soleil et les lampes qui éclairent la nuit. Tu peux enlever chaque effet. Si le jeu rame, garde le <b>réglage automatique</b> : en quelques secondes, il enlève des effets, et il s’en souvient pour la prochaine fois. À la manette, choisis l’action « Graphismes » dans /manette. À 2 joueurs, chaque moitié de l’écran a son propre réglage.',
        'Le <b>son</b> (/son) règle les volumes ; la touche M coupe le son.',
        'Pendant un <b>combat de boss</b>, une musique à part se lance : chaque boss a la sienne, et elle s’emballe quand il est presque battu. Les <b>bruits de pas</b> changent selon le sol (herbe, sable de la plage, bois des pontons et des maisons, pierre, neige), et sur une monture on entend ses sabots.',
        'Aussi : interface sombre (/sombre), taille du texte (/texte), mode gaucher sur mobile (/gaucher), vibrations (/vibrations).',
        '<b>Écran et boutons</b> (dans Compte) : la <b>taille des boutons</b> (de 70 à 150 %), l’<b>écran calme</b> (/calme : cache les quêtes, les messages et l’heure, et range les boutons dans ☰ Menu), l’<b>écran simple</b> (/simple : comme l’écran calme, mais il enlève aussi le tchat, les bulles au-dessus des joueurs, la roue des emotes et les boutons Sac et Quêtes à côté du menu ; ta fiche ne montre plus que les nombres : niveau, vie, mana, expérience, argent et force ; et les annonces qui s’affichent toutes seules, comme « l’invasion commence dans 5 minutes », n’apparaissent plus : tu les retrouves dans 🔔 Notifications. Une action de la manette l’allume ou l’éteint. Les petites étiquettes comme « Faible gravité » se rangent sous le bouton de l’auto-clic, et sur téléphone les annonces s’affichent en haut de l’écran) et l’<b>économie de batterie</b> (/batterie : 30 images par seconde, image moins fine, pas d’ombres). Quand la batterie passe sous 20 %, le jeu te le propose.',
        'Le <b>mode daltonien</b> (Compte) change maintenant <b>toutes les couleurs de l’écran</b>. Choisis Deutéranopie, Protanopie, Tritanopie ou Achromatopsie (noir et blanc bien contrasté), puis règle la <b>force</b> avec la barre.',
        'Le <b>Sac</b> se trie au choix (en haut du Sac ou dans Compte) : aucun tri, par type, par prix, par nom ou par dégâts.',
        'Pendant les voyages et les changements d’île, une <b>astuce</b> s’affiche en bas de l’écran. /astuce en montre une quand tu veux.',
        '<b>Place des boutons</b> (Compte → 📐 Place des boutons, ou /placeboutons) : une fenêtre d’essai s’ouvre. Fais glisser chaque bouton (attaque, saut, joystick, carte, menu…) où tu veux. Tout ce qui peut s’afficher se déplace aussi : l’auto-clic, l’heure, le tchat, les annonces, les étiquettes comme « Faible gravité », la boussole, les compteurs des événements… Ce qui n’est pas à l’écran en ce moment apparaît en bleu : place-le d’avance. Touche <b>Fermer</b> : le jeu demande si tu veux <b>enregistrer</b> ou non. <b>↺ Affichage de base</b> remet les boutons de cet écran à leur place, <b>↺ Tout (tous les écrans)</b> remet aussi ceux du téléphone couché, de la tablette et de l’ordinateur. Un bouton ne peut pas en cacher un autre (ni le Menu) : si tu le lâches dessus, il se met juste à côté. Sur ordinateur, rien ne touche le bord de l’écran, et le menu garde sa hauteur quand les quêtes se replient. Sans ouvrir la fenêtre d’essai : Compte → <b>↺ Remettre les boutons à leur place</b> (ou /boutonsbase). Les places sont gardées sur ton compte : sur un autre téléphone ou une tablette, tu les retrouves, adaptées à la taille de l’écran (verticale et horizontale sont réglées à part, l’ordinateur aussi).',
        '<b>Mode une main</b> (Compte, ou /unemain droite, /unemain gauche, /unemain non) : sur téléphone et tablette, le joystick va en bas du côté choisi et tous les boutons juste au-dessus, pour jouer avec un seul pouce. Main gauche ou main droite ; il remplace le mode gaucher.',
        '<b>Notifications sur le téléphone</b> (Compte → 🔔 Notifications → Activer, ou /notifications) : les messages des admins arrivent comme ceux des autres applis, même jeu fermé et écran verrouillé. Toucher la notification ouvre le jeu. Sur iPhone et iPad, ajoute d’abord le jeu à l’écran d’accueil.',
        '<b>Le jeu comme une appli</b> (/appli ou Compte → 📲 Écran d’accueil) : ajoute Arcane Island sur l’écran d’accueil. Il s’ouvre en plein écran avec sa propre icône. Sans réseau, un écran d’attente montre des images de ta dernière partie et le jeu se lance tout seul quand la connexion revient (ou joue en invité sans connexion).',
        'Tu peux jouer à la <b>manette</b> (Xbox, PlayStation) sur ordinateur : comment la brancher et à quoi sert chaque bouton, tout est dans le chapitre « Jouer à la manette » (et /manette).',
        'Toutes tes <b>statistiques</b> (temps de jeu, monstres, boss, argent gagné, distance…) : /stats.',
        'Le numéro de version et l’historique des nouveautés : /version.'
      ], [['Compte', '/compte'], ['Son', '/son'], ['Manette', '/manette'], ['Statistiques', '/stats'], ['Version', '/version']]),
      C('❤️', 'Jouer longtemps, et à deux', [
        '<b>🎯 Le prochain objectif</b> : la carte en haut du menu montre ce qu’il y a de plus proche à finir (une quête, un succès, le palier du passe de saison ou ton prochain niveau), avec une barre. Touche-la pour ouvrir ce qu’il faut. Quand tu arrives à 80 % de quelque chose, un message « 🔥 Presque fini ! » te le dit. Tu peux cacher la carte dans /objectifs.',
        '<b>🎁 Coffres de session</b> : un coffre toutes les 15 minutes de jeu (il faut jouer, pas seulement laisser le jeu ouvert), jusqu’à 6 par jour. Ils sont de plus en plus beaux : argent, XP et potions, un œuf au 4e et au 5e, un œuf doré au 6e. Touche « 🎁 Ouvrir » sur la carte, tape /coffre, ou utilise l’action de la manette. Tout repart à zéro chaque jour.',
        '<b>✨ Moments surprise</b> : toutes les 15 minutes de jeu dehors, quelque chose de rare apparaît près de toi pendant 3 minutes : un coffre doré à ouvrir (E), un monstre brillant à battre (gros butin) ou un marchand ambulant qui vend un œuf doré, un œuf et des potions.',
        '<b>👥 Jouer avec des amis</b> : +5 % d’XP et d’argent quand un ami est près de toi, +10 % avec 3 amis ou plus.',
        '<b>🔥 Série de jours</b> (/serie) : chaque jour où tu joues, ta flamme grandit et te rapporte de l’argent. Aux paliers (3, 7, 14, 30, 60 et 100 jours), un gros cadeau : argent, potions et un œuf. Si tu rates un jour, un <b>bouclier</b> protège ta série tout seul (2 par mois).',
        '<b>⚔️ Traînées des armes</b> : tes armes qui grandissent (/armes) laissent une traînée lumineuse de la couleur de leur étape (verte, bleue, violette, puis dorée). On peut l’enlever dans /bossdusoir.',
        '<b>🐾 Amitié des compagnons</b> (/tours) : ton compagnon gagne de l’amitié quand vous jouez ensemble. À 20, il sait s’asseoir (/compagnonassis) ; à 40, danser (/compagnondanse) ; à 60, il te rapporte des cadeaux ; à 80, il fête ton retour ; à 100, c’est ton meilleur ami (+5 % d’XP).',
        '<b>🏁 Rivaux</b> (/rivaux) : le jeu te prévient quand un ami te dépasse en niveau, en force ou en série de jours. Lance-lui un <b>défi d’une semaine</b> : celui qui gagne le plus d’ici lundi remporte un prix.',
        '<b>👑 Rendez-vous du soir</b> : tous les soirs entre 19 h et 20 h (heure de ton appareil), un boss du soir apparaît près de toi dans un monde avec des monstres. Gros butin et œuf doré, une fois par jour.',
        '<b>📖 Le mystère de l’île</b> (/mystere) : une histoire en chapitres, un nouveau chaque semaine. Bats des monstres, trouve l’indice qui brille dans un monde, puis rapporte-le à la pierre du mystère sur l’Île de départ.',
        '<b>💰 JACKPOT</b> : très rarement, à la pêche, à la mine ou en battant un monstre, un gros lot (beaucoup d’argent, 10 potions, un œuf doré), annoncé aux joueurs du même monde.',
        '<b>👋 Fin de session et retour</b> : quand tu quittes, le résumé de ta partie montre aussi ce qui t’attend (coffres à gagner, objectifs presque finis, fin du passe de saison). Quand tu reviens après plus de 3 heures, une fenêtre « Bon retour ! » te montre tout ce qui t’attend.',
        '<b>🎮 Jouer à deux sur un seul écran</b> (menu → 🎮 2 joueurs, ou /deuxjoueurs → « Ouvrir l’écran partagé ») : l’écran se coupe en deux (côte à côte, ou l’un au-dessus de l’autre sur un écran en hauteur). Chaque joueur a sa moitié, avec sa caméra, sa fiche, son menu et ses fenêtres. L’affichage est rangé comme sur un téléphone : en haut, seulement ☰ Menu et Sac.',
        '<b>Un compte par joueur</b> : la moitié du joueur 2 garde ses données à part. Il peut s’y connecter avec son propre compte, ou jouer en invité, sans toucher au compte du joueur 1. Le bouton « 🤝 Rejoindre l’autre joueur » vous met dans la même session en ligne : vous vous voyez et jouez dans le même monde.',
        '<b>Les commandes</b> : deux manettes, une par joueur. Une seule manette : elle va au joueur 2, et le joueur 1 joue au clavier (ZQSD ou WASD) et à la souris. Les deux au clavier : le joueur 1 joue avec ZQSD (ou WASD), le joueur 2 avec les flèches et la souris (↑ vers la souris, ↓ à l’opposé, ← et → pour tourner autour), Ctrl droite (ou 0 du pavé numérique) pour attaquer, Maj droite (ou 1) pour sauter, Page↓ (ou 2) pour changer d’arme, Page↑ (ou 3) pour une potion. Vous choisissez qui prend les flèches et la souris (« Flèches et souris : Joueur 1 / Joueur 2 » dans la fenêtre 🎮 2 joueurs) : l’autre prend ZQSD. Il n’y a qu’une souris : elle joue dans la moitié où elle se trouve. Si le joueur 1 prend une manette, le joueur 2 a le clavier et la souris en entier.',
        'Un petit repère <b>J1</b> / <b>J2</b> en bas à droite de chaque moitié ouvre la fenêtre du jeu à deux ; « ⏹️ Quitter l’écran partagé » revient à l’écran normal. La « Place des boutons » de l’écran partagé est à part : celle du plein écran ne change pas. Sur un téléphone, l’écran est trop petit : l’écran partagé est fait pour un ordinateur, une télé ou une tablette.',
        '<b>Les nouveaux jeux à deux</b> : échecs, bataille navale, chifoumi, karts, dessins, château, taverne, football et jeux de plein air marchent aussi dans chaque moitié, au clavier, à la souris ou à la manette. Aux échecs, sans souris : les flèches déplacent le cadre jaune et Entrée joue la case.',
        'Tout ça marche aussi avec l’<b>écran simple</b> (Compte → Écran et boutons, ou /simple), qui enlève les annonces automatiques et les boutons inutiles.'
      ], [['Objectifs', '/objectifs'], ['Série de jours', '/serie'], ['Mystère', '/mystere'], ['Rivaux', '/rivaux'], ['2 joueurs', '/deuxjoueurs']]),
      C('🧭', 'Plus facile et plus pratique', [ /* 2.263 : les améliorations de la liste 5 */
        '<b>🔎 Chercher</b> (Ctrl+K ou /chercher) : tape un mot pour trouver une fenêtre, une activité ou une commande, et épingle-la en favori. Dans le tchat, les commandes se complètent avec Tab et les fautes de frappe sont corrigées.',
        '<b>📒 Mon suivi</b> (/monsuivi) : tes quêtes, tes défis du jour et tes primes au même endroit, ce qui est presque fini en haut. <b>🧭 Je suis perdu</b> (/perdu) te ramène à l’Île de départ et te dit quoi faire ensuite.',
        '<b>🎒 Le Sac</b> : cherche une arme par son nom, filtre-les (près, loin, magie), et regarde les ▲ ▼ qui comparent chaque arme avec celle que tu tiens. Sur la grande carte, les ⭐ montrent les monstres de tes quêtes.',
        '<b>🎯 Viser</b> (touche Tab, ou le bouton 🎯 sur téléphone) : un anneau rouge entoure le monstre choisi et toutes tes attaques partent vers lui. Les boss, mini-boss et monstres d’élite ont leur barre de vie en haut de l’écran.',
        '<b>📱 Téléphone</b> : le joystick suit ton pouce sans jamais passer sur les boutons (/joystick), la taille des boutons se choisit en un clic, et l’économie de batterie s’allume toute seule quand la batterie est faible.',
        '<b>👓 Lire et entendre</b> (Compte) : contraste fort (/contraste), sous-titres des sons (/soustitres) et taille du texte jusqu’à « Énorme » (/texte).',
        '<b>📶 Jouer à plusieurs</b> : le point à gauche de l’heure montre ta connexion (vert, orange, rouge). Dans la liste des joueurs, « ⋯ » ouvre toutes les actions. Un signalement joint les derniers messages du joueur (/messignalements pour voir ce qu’ils deviennent).',
        '<b>📸 Mon album</b> (/monalbum) : le jeu photographie tout seul tes grands moments. <b>⏱️ Course du jour</b> (/coursedujour) : le plus de monstres de ton niveau en 3 minutes, avec un classement de tous les joueurs.'
      ], [['Chercher', '/chercher'], ['Mon suivi', '/monsuivi'], ['Je suis perdu', '/perdu'], ['Course du jour', '/coursedujour'], ['Mon album', '/monalbum']]),
      C('🛠️', 'Encore plus pratique', [ /* liste 6 */
        '<b>⚙️ Réglages sur le compte</b> (/reglagescompte) : tes touches, la manette, la taille du texte, le son et la langue te suivent sur tous tes appareils. Le <b>◀ Retour</b> en haut d’une fenêtre ramène à la précédente, et sur ordinateur une bulle montre la touche de chaque bouton.',
        '<b>🔒 Armes protégées</b> : un cadenas empêche de vendre une arme par erreur, et une arme rare (de quête, forgée, enchantée ou de niveau 50 et plus) demande un deuxième clic avant d’être vendue.',
        '<b>🏆 Après un boss</b> : un résumé montre la durée, les dégâts et ton meilleur coup, comparés à ta dernière victoire (/resumeboss). Tes soins s’affichent en vert et ta mana en bleu.',
        '<b>🗺️ Le monde</b> : dans le bateau, chaque île a une couleur de danger (vert, orange, rouge). Touche l’heure pour la météo des 5 prochains jours. Un « ! » doré montre les personnages qui ont quelque chose pour toi, et /adebloquer ce que ton prochain niveau ouvre.',
        '<b>📒 Carnet d’argent</b> (/carnetargent) : ce que tu as gagné et dépensé ces 7 derniers jours. <b>📊 Comparer mes montures</b> (/comparermontures) : vitesse, vol, nage et pouvoirs dans un tableau.',
        '<b>📱 Téléphone et tablette</b> : glisse une fenêtre vers le bas pour la fermer. Tenu debout, l’écran se range tout seul. Le <b>🧃 rappel de pause</b> (coupé de base) se règle dans Compte.',
        '<b>🤝 Jouer ensemble</b> : 📍 marque un endroit pour ton groupe (/repere), la vie de tes coéquipiers s’affiche pendant les combats, @Pseudo dans le tchat prévient un joueur, les invitations ont Accepter / Refuser, et /bloques liste les joueurs bloqués.',
        '<b>☁️ Sauvegarde</b> : le petit nuage à gauche de l’heure montre si ta partie est bien enregistrée (✓ vert). Si le jeu rame sur un vieil ordinateur, choisis les graphismes <b>Bas</b> (/graphismes bas).'
      ], [['Réglages sur le compte', '/reglagescompte'], ['Météo', '/previsions'], ['Carnet d’argent', '/carnetargent'], ['Marquer un endroit', '/repere'], ['Joueurs bloqués', '/bloques']]),
      C('🎉', 'Nouveaux jeux et nouvelles aventures', [ /* liste 9 */
        '<b>❓ Le « ? »</b> en haut de chaque fenêtre l’explique en trois phrases, et le bouton à toucher en premier clignote. Tu ne sais pas quoi faire ? <b>/envie</b> te propose une activité selon ton humeur.',
        '<b>⚔️ Combats</b> : reste 6 secondes près d’un ami à terre pour le relever. Garde Tab (ou ton doigt sur la barre d’armes) pour ouvrir la roue des armes. Entraîne-toi contre un boss sans rien perdre (/repetition), joue une carte défi (/defiboss), choisis ton rôle dans le groupe (/role) ou fais combattre ton monstre (/duelmonstres).',
        '<b>🕹️ Jeux</b> : les bornes d’arcade (/arcade), les mots mêlés du jour (/motscaches), le champ de mines des gobelins (/mines), le baby-foot (/babyfoot), la pétanque (/petanque), la course de relais (/relais) et le manoir à plusieurs (/escape).',
        '<b>🗺️ Aventures</b> : le jet-ski (/jetski), les grandes fouilles (/fouilles), la banquise qui dérive (/banquise) et les souterrains du village (/souterrains).',
        '<b>🐑 Animaux</b> : coiffe tes moutons (/moutons), regarde tes montures jouer ensemble (/pre) et choisis leur cri (/cri).',
        '<b>🏡 Maison et métiers</b> : le taxi des îles (/taxi), ta roulotte à crêpes (/roulotte), le souffleur de verre (/verre), les vitraux (/vitraux), le jardin zen (/jardinzen) et la maquette de ta maison (/maquette).',
        '<b>🎁 Entre amis</b> : l’orchestre (/orchestre), la pyramide de joueurs (/pyramide), le cadeau à plusieurs (/cagnotte), la carte au trésor pour un ami (/tresorami) et les photos décorées (/decorphoto).',
        '<b>💻 Ton compte</b> : ouvre-le sur un ordinateur avec ton téléphone, sans mot de passe (/ordinateur), et garde une copie de ta partie (/copiepartie). Un compte supprimé attend 7 jours : tu peux encore changer d’avis en te reconnectant.'
      ], [['Selon ton envie', '/envie'], ['Bornes d’arcade', '/arcade'], ['Les souterrains', '/souterrains'], ['Carte au trésor', '/tresorami'], ['Copie de ma partie', '/copiepartie']]),
      C('🎄', 'Fêtes, souvenirs et cadeaux', [
        '<b>Calendrier de l’Avent</b> (/avent) : en décembre, une porte par jour avec un cadeau, et la grande surprise le 24. Une porte ratée peut encore s’ouvrir jusqu’au 31 décembre.',
        '<b>Poisson d’avril</b> (/poisson) : le 1er avril, les monstres marchent à l’envers et tu colles des poissons dans le dos des autres. <b>14 juillet</b> (/14juillet) : bal et lampions sur l’Île de départ, et feu d’artifice à 22 h.',
        '<b>Code cadeau</b> (/code) : un admin t’a donné un code ? Tape-le pour recevoir ton cadeau, une seule fois et avant sa date limite (il faut un compte en ligne).',
        '<b>Capsule temporelle</b> (/capsule) : enterre un message et un objet, puis reviens au même endroit dans 1, 3 ou 6 mois pour les retrouver, avec un cadeau en plus. Tu peux en avoir 3 à la fois.',
        '<b>Graver son arme</b> (/graver) : un petit mot de 24 lettres que les autres lisent sur ta carte de visite. <b>Langue des anciens</b> (/anciens) : une grande pierre gravée sur chaque île principale t’apprend une lettre par jour ; quand tu connais toutes les lettres d’un message, tu le lis et tu gagnes une récompense.'
      ], [['Avent', '/avent'], ['Code cadeau', '/code'], ['Capsule', '/capsule'], ['Anciens', '/anciens']]),
      C('🎨', 'Dessiner, composer et créer', [
        '<b>Mon drapeau</b> (/drapeau) : choisis une couleur, puis touche les carrés. Ton drapeau flotte sur ton bateau et devant ta maison.',
        '<b>Mur de graffitis</b> (/graffitis) : un petit carré par joueur et par mois sur le grand mur de l’Île de départ. Le 1er du mois, il est effacé et la photo reste en souvenir.',
        '<b>Ma mélodie</b> (/melodie) : pose des notes, écoute, et fais-en la sonnerie de ta maison. <b>Cartes postales</b> (/cartepostale) : prends une photo du jeu, écris un mot au dos et envoie-la à un ami.',
        '<b>Parcours des joueurs</b> (/parcours) : pose des plateformes, des pics, des ressorts et une arrivée. Quand tu as réussi ton parcours toi-même, tu peux le publier ; les autres y jouent et lui donnent des étoiles.',
        '<b>Quêtes des joueurs</b> (/quetesjoueurs) : choisis le personnage, son texte, le but et la récompense, que tu paies d’avance. Un admin la valide avant que les autres la voient. Si elle est refusée ou effacée, l’argent qui reste t’est rendu.'
      ], [['Drapeau', '/drapeau'], ['Graffitis', '/graffitis'], ['Mélodie', '/melodie'], ['Parcours', '/parcours'], ['Quêtes des joueurs', '/quetesjoueurs']]),
      C('🛹', 'Planeur, skate, traîneau et karts', [
        '<b>Planeur</b> (/planeur) : saute (d’une colline, c’est mieux), puis appuie encore sur Saut en l’air pour l’ouvrir. Les colonnes d’air chaud 🌀 te font remonter. Appuie encore sur Saut pour le refermer.',
        '<b>Skateboard</b> (/skate) : en l’air, appuie sur Saut pour faire des figures notées. Sur les îles de glace, c’est une planche des neiges. Retape /skate pour descendre.',
        '<b>Traîneau</b> (/traineau) : attache 2 à 4 de tes montures. Plus elles sont fortes et rapides, plus il va vite.',
        '<b>Louer une monture</b> (/louermonture) : prête une monture pendant 1 heure contre de l’argent, ou loue celle d’un autre. Elle revient toute seule et ne peut jamais être perdue.',
        '<b>Course de karts</b> (/karts) : trois tours de circuit. Roule sur les cubes jaunes pour gagner un bonus (bulle, tache d’huile ou turbo), puis clique ou touche le bouton pour le lancer.'
      ], [['Planeur', '/planeur'], ['Traîneau', '/traineau'], ['Louer', '/louermonture'], ['Karts', '/karts']]),
      C('🥋', 'Nouveaux combats', [
        '<b>Attaque du château</b> (/chateau) : va à une catapulte, vise le mur (le cercle rouge montre où tombe le rocher) et tire. Quand un mur est cassé, bats les gardes et leur chef, puis prends le drapeau avant la fin du temps.',
        '<b>Jouer un monstre</b> (/jouermonstre) : deviens pendant 5 minutes un monstre que tu as battu 50 fois, avec ses vraies attaques.',
        '<b>Mercenaire</b> (/mercenaire) : engage un guerrier, un archer ou un soigneur qui se bat avec toi pendant 1 heure. <b>Défi à mains nues</b> (/mainsnues) : sans arme ni monture, gagne tes ceintures, de la blanche à la noire.',
        '<b>L’épée qui parle</b> (/armequiparle) : très rare, elle tombe surtout sur les boss. Elle commente tes combats, te conseille, et boude si tu bats 100 monstres sans elle.',
        '<b>Revoir mon combat</b> (/revoir) : les 20 dernières secondes de tes 3 dernières victoires contre un boss, au ralenti et sous tous les angles.'
      ], [['Château', '/chateau'], ['Jouer un monstre', '/jouermonstre'], ['Mercenaire', '/mercenaire'], ['Mains nues', '/mainsnues'], ['Revoir', '/revoir']]),
      C('♟️', 'Échecs, bataille navale et jeux de groupe', [
        '<b>Échecs</b> (/echecs) : les pièces sont des monstres qui se battent (slime = pion, golem = tour, pégase = cavalier, spectre = fou, harpie = dame, pharaon = roi). Touche ta pièce, puis une case verte ou rouge.',
        '<b>Bataille navale</b> (/bataillenavale) : cache tes 5 bateaux, puis tirez chacun votre tour. <b>Chifoumi</b> (/chifoumi) : pierre, feuille, ciseaux, le premier à 2 points gagne.',
        'Ces trois jeux se jouent contre le jeu, ou contre un ami avec un compte : la partie l’attend, même si vous n’êtes pas connectés en même temps. Aux échecs contre un ami, le serveur vérifie chaque coup et annonce lui-même le mat ou l’égalité.',
        '<b>Tir à la corde</b> et <b>Qui est l’imposteur ?</b> (/jeux) : à plusieurs, dans la même session. À la corde, appuie sur « Tire ! » quand le cercle devient vert.'
      ], [['Échecs', '/echecs'], ['Bataille navale', '/bataillenavale'], ['Chifoumi', '/chifoumi'], ['Jeux de groupe', '/jeux']]),
      C('🍻', 'La taverne et les jeux de plein air', [
        '<b>La taverne du Dragon qui ronfle</b> (/taverne) : une porte sur l’Île de départ. À l’intérieur : fléchettes, flipper du dragon, bras de fer et dessine et devine.',
        '<b>Fléchettes</b> (/flechettes) : pars de 301 points et arrive pile à zéro. <b>Flipper</b> (/flipper) : trois billes, allume les lettres D-R-A-G-O-N. <b>Bras de fer</b> (/brasdefer) : appuie quand le repère est dans le vert. <b>Dessine et devine</b> (/dessine) : un joueur dessine, les autres écrivent la réponse.',
        '<b>Football</b> (/foot) : deux équipes, un ballon géant, à pied ou sur ta monture. Attaque tout près du ballon pour un grand tir ; des robots complètent les équipes.',
        '<b>Course en sac</b> (/sac), <b>lancer de slime</b> (/lancer), <b>descente en bouée</b> (/bouee) et <b>parcours du ninja</b> (/ninja, un nouveau chaque lundi) : seul ou à plusieurs, avec un classement.',
        '<b>Montagnes russes</b> (/montagnesrusses) : construis ton circuit morceau par morceau, puis monte dedans.',
        'Pour jouer à plusieurs, allez dans le même jeu : quand un joueur lance la partie, tous ceux qui sont là partent en même temps.'
      ], [['Taverne', '/taverne'], ['Football', '/foot']]),
      C('🚀', 'La Lune, les gobelins et les lieux secrets', [
        '<b>Le Double</b> (/double) : sur son île de niveau 200, il copie ton arme et tes habits. Il a tes attaques et 30 à lui, et change trois fois de forme.',
        '<b>La Lune</b> (/lune) : monte dans la fusée et saute très haut. <b>Le livre magique</b> (/livremagique) : tu entres dans une histoire et tu choisis la suite.',
        '<b>La banque des gobelins</b> (/braquage) : coupe les trois alarmes, ouvre le coffre et ressors sans te faire voir. À plusieurs, partagez-vous les alarmes.',
        '<b>La ville dans les arbres</b> (/cimes) et <b>l’Île-Tortue</b> (/tortue), qui change de mer chaque jour. <b>Le marché de minuit</b> (/minuit) : ouvert de 23 h à 1 h, à l’heure de Paris.',
        'Fais aussi attention à <b>l’ombre qui te suit</b> (/ombre) et à la <b>tornade</b> (/tornade) : on peut la chevaucher !',
        '<b>Potions de taille</b> (/tailles) : très rares. Minuscule, tu entres chez les souris ; géant, tu passes la rivière. Il y a un coffre par semaine dans chaque endroit.'
      ], [['Le Double', '/double'], ['Lune', '/lune'], ['Banque', '/braquage'], ['Tailles', '/tailles']]),
      C('🎪', 'Entre amis et au village', [
        '<b>Le maire</b> (/mairie) : chaque mois, les habitants du village votent. Le maire est l’adjoint du chef : il choisit la couleur du drapeau et lance les fêtes. Le chef reste le chef.',
        '<b>La colocation</b> (/coloc) : une maison pour toi et tes amis, bien plus grande à l’intérieur. Un salon commun, et une chambre pour chacun.',
        '<b>Bracelets d’amitié</b> (/bracelets) : tu choisis la moitié des fils, ton ami l’autre moitié. <b>Échange de corps</b> (/echange) : prends l’apparence d’un ami pendant un moment.',
        '<b>Soirée pyjama</b> (/pyjama) : raconte une histoire autour du feu. <b>Photo de classe</b> (/photodeclasse) : une grande photo de tous les joueurs, chaque mois.',
        '<b>Cadeau surprise</b> (/cadeausurprise) : choisis le papier et le ruban. Celui qui le reçoit le secoue, devine, puis l’ouvre.',
        '<b>Boules à neige</b> (/bouleaneige), <b>cerf-volant</b> (/cerfvolant) et <b>cirque</b> (/cirque) : le grand spectacle, avec ta monture, c’est le dimanche.'
      ], [['Mairie', '/mairie'], ['Colocation', '/coloc'], ['Bracelets', '/bracelets'], ['Cirque', '/cirque']]),
      C('🐣', 'Bébé, photos, combat et sacs prêts', [
        '<b>Un bébé à élever</b> (/bebe) : choisis l’animal que tu veux. Nourris-le, couche-le et joue avec lui. Après 12 soins, il devient une monture : dorée si tu t’es occupé de tout, énorme, nocturne ou colorée selon tes soins.',
        '<b>Le compagnon photographe</b> (/photosdujour) : ton compagnon te prend en photo en cachette et te montre ses photos à partir de 19 h.',
        '<b>Attaque à deux</b> (/combatplus) : frappe le même monstre au même moment qu’un ami. <b>Bouclier miroir</b> : fais la parade (touche O) quand une boule de magie violette arrive, elle repart sur le monstre.',
        '<b>Armure vivante</b> (/combatplus) : elle apprend l’attaque que tu reçois le plus et t’en protège, jusqu’à −30 %.',
        '<b>Voix rigolote</b> (/voix) : pendant 2 minutes, tu parles en pirate, en robot ou en chat dans le tchat.',
        '<b>Le calendrier des fêtes</b> (/agenda) : tout le mois, avec les événements des admins en rose. Active un rappel pour ne rien rater.',
        '<b>Sacs prêts</b> (/sacs) : garde jusqu’à 6 équipements complets et change en un clic. À la manette, choisis un bouton pour « Prendre le sac prêt suivant » dans /manette.'
      ], [['Bébé', '/bebe'], ['Combat plus', '/combatplus'], ['Calendrier', '/agenda'], ['Sacs prêts', '/sacs']]),
      C('🎲', 'Jeux de groupe et école de magie', [
        '<b>Chaises musicales</b> (/chaises), <b>ballon prisonnier</b> (/prisonnier), <b>hockey sur glace</b> (/hockey) et <b>jeu de l’oie géant</b> (/oie) : joue avec tes amis, des robots complètent les équipes.',
        '<b>Le bingo du dimanche</b> (/bingo) : le ticket coûte 10 $, et chaque joueur qui participe ajoute 9 $ à la récompense.',
        '<b>Ricochets</b> (/ricochets), <b>dominos en cascade</b> (/dominos), <b>saut à ski</b> (/ski) et <b>dés de la taverne</b> (/des) : des jeux tranquilles, seul ou contre un ami.',
        '<b>L’école de magie</b> (/ecole) : apprends six sorts en traçant des runes et en préparant des potions, puis passe l’examen pour gagner la robe de sorcier. Tes sorts sont dans /magie.',
        '<b>L’île sans couleurs</b> (/gris) : retrouve sept couleurs pour la repeindre. <b>La chambre du géant</b> (/chambregeant) : grimpe sur le lit sans réveiller le chat.',
        '<b>Les rêves</b> (/reves) : dors dans ton lit, chez toi ou en colocation, et tu te réveilles dans un rêve.'
      ], [['Chaises', '/chaises'], ['Bingo', '/bingo'], ['École', '/ecole'], ['Rêves', '/reves']]),
      C('📻', 'Ligue, animaux et vie du village', [
        '<b>La ligue des duels</b> (/ligue) : six rangs, du bronze à la légende, et une cape pour chacun. Une nouvelle saison commence chaque mois.',
        '<b>Venger un joueur</b> (/venger) : le monstre qui l’a battu devient plus fort et garde une prime. Tu peux venger tes amis, les habitants de ton village et ta guilde.',
        '<b>L’hôtel des montures</b> (/hotel) : tes montures y gagnent de l’expérience toutes seules. <b>La volière</b> (/voliere) : remplis la mangeoire et découvre 16 oiseaux. <b>L’hôpital des animaux</b> (/hopital) : trouve la maladie dans le livre, puis soigne.',
        '<b>La radio</b> (/radio) : dédicace une musique à un ami. <b>La gazette</b> (/gazette) : les nouvelles du village, chaque dimanche.',
        '<b>Les épreuves des villages</b> (/epreuves) : une fois par mois, pendant 5 jours à partir du mercredi. Le village gagnant reçoit une statue dorée.',
        '<b>Le grand dîner</b> (/diner) : cuisinez des plats différents pour un bonus plus long. <b>Le majordome</b> (/majordome) : il coûte 100 $, une seule fois, et s’occupe de ta maison.'
      ], [['Ligue', '/ligue'], ['Hôtel', '/hotel'], ['Radio', '/radio'], ['Dîner', '/diner']]),
      C('💡', 'Tes idées, tes boutons et les îles des admins', [
        '<b>La boîte à idées</b> (/idees) : propose une idée pour le jeu et vote pour celles des autres. Les admins voient les plus aimées.',
        '<b>Les îles des admins</b> (/iles) : des îles fabriquées par les admins, avec leurs monstres, leurs coffres et leurs portails.',
        '<b>Tes boutons</b> (/boutons) : sur ordinateur, les boutons sont rangés dans quelques menus. Choisis ceux que tu veux garder toujours visibles.'
      ], [['Idées', '/idees'], ['Îles', '/iles'], ['Mes boutons', '/boutons']]),
      C('⛵', 'Ton bateau et la Grande Mer', [
        'Toutes les îles sont dans une seule mer, à leur vraie place. <b>Prends la barre</b> au bout du ponton, avec /monbateau, ou avec le bouton vert <b>« ⛵ Piloter »</b> en haut de la fenêtre du bateau. Pour accoster, touche le rivage d’une île : il n’y a pas de chargement.',
        'Navigue avec le joystick, les flèches ou ZQSD. Avec le <b>vent dans le dos</b>, tu vas plus vite. En bas de l’écran : la vue vers le large 🌅, la pêche 🎣, la carte 🗺️, le cap 🧭 et 🚪 pour descendre.',
        '<b>La carte de la Grande Mer</b> (/cartemer) : cherche une île ou touche-la, et ton bateau y va <b>tout seul</b> en contournant les autres. Bouge pour reprendre la barre, touche 🧭 (ou /suivrecap) pour la rendre au bateau. Zoome, ou passe la souris sur une île, pour lire tous les noms.',
        '<b>Tu n’as qu’un bateau</b> : quand tu navigues, celui du ponton disparaît. Accoste près du ponton et il reprend sa place au quai. Accoste sur une plage et il t’attend là où tu l’as laissé.',
        '<b>👻 Le bateau fantôme</b> sort certaines nuits. La carte le montre avec son chemin en pointillés verts. Il a <b>10 trajets</b> (les Pirates, le Feu, les Fées, le Dragon…) : il en finit un, va au départ du suivant et recommence. Reste près de lui pendant 40 secondes pour gagner son trésor, une fois par nuit.',
        'Au large, tu peux aussi pêcher des <b>poissons rares</b>, découvrir 9 <b>îlots</b> (ton /carnetbord garde leur photo), monter sur le bateau d’un ami, ou plonger avec ton sous-marin (/sousmarin). Première fois ? /premiervoyage t’apprend tout en deux minutes.'
      ], [['Piloter', '/monbateau'], ['Carte de la mer', '/cartemer'], ['Premier voyage', '/premiervoyage'], ['Carnet de bord', '/carnetbord']]),
      C('📍', 'Trouver, acheter et se faciliter la vie', [
        '<b>Où trouver ça ?</b> (/outrouver) : cherche un minerai, un poisson, un monstre ou une arme. « Me guider » te montre le portail ou le bateau à prendre, puis l’endroit. Sur la grande carte, écris « forge » ou « banquier » pour y aller.',
        '<b>La mini-carte</b> (/minicarte) a trois tailles : touche la loupe, ou tourne la molette dessus.',
        '<b>Les messages</b> qui finissent par « › » se touchent : ils ouvrent la bonne fenêtre.',
        '<b>Potion toute seule</b> (/potionauto) : ton personnage en boit une quand sa vie passe sous 20 %. C’est éteint au départ, et ça ne marche pas dans l’Arène. Quand tu tombes, une fenêtre te dit qui t’a battu et comment faire mieux (/defaite).',
        '<b>Au marché</b>, cherche un objet, trie par prix et cache ce que tu ne peux pas acheter. <b>Alertes</b> (/alertesmarche) : choisis un objet et ton prix, tu es prévenu dès qu’il est en vente. <b>Mes échanges</b> (/echanges) : ce que tu as donné et reçu, avec qui et quand.',
        '<b>À la forge</b>, le bouton vert « Acheter les … qui manquent » prend d’un coup les armes qu’il te faut et les combine pour toi. Le <b>sac</b> a trois onglets : armes, armures et objets.',
        '<b>Mes appareils</b> (/appareils) : vois où ton compte est ouvert et déconnecte un appareil perdu ou prêté. Un nouveau mot de passe fait au moins 6 caractères.'
      ], [['Où trouver ça', '/outrouver'], ['Potion toute seule', '/potionauto'], ['Alertes', '/alertesmarche'], ['Mes échanges', '/echanges'], ['Mes appareils', '/appareils']]),
      C('⭐', 'Le VIP', [
        `Le <b>VIP</b> s’achète <b>une seule fois</b> : ${fmt(VIP_PRICE)} $. Tape /vip (ou le bouton « Acheter le VIP » dans le panneau Commandes). Ensuite, /vip l’active ou le désactive gratuitement, autant que tu veux.`,
        'Quand le VIP est activé : <b>expérience × 2</b> (monstres, boss, mini-boss), une <b>aura dorée</b> autour de toi et « VIP » à côté de ton niveau.',
        `<b>Toutes les boîtes de l’écurie</b> sont ouvertes (${BOX_VIP} boîtes de plus pour tes montures), le <b>Sanctuaire des montures</b> est gratuit et illimité, et tu peux faire <b>3 élevages</b> en même temps (au lieu d’1).`,
        '<b>Auto-clic</b> (touche <b>N</b>, /autoclic ou le bouton ⚡) : pendant <b>5 minutes</b>, ton personnage attaque tout seul et se tourne vers le monstre le plus proche (en arène : l’adversaire le plus proche). Le bouton ⚡ se vide pendant l’auto-clic et se remplit pendant la recharge. Ensuite, il faut attendre <b>30 minutes</b> (heure réelle, même si tu ne joues pas) pour le relancer. Retape /autoclic pour l’arrêter plus tôt. Les admins qui ont le VIP l’utilisent à volonté (sans limite de temps ni recharge). Dans les arènes PvP, c’est 1 minute, une seule fois par combat (les admins VIP gardent l’auto-clic à volonté) ; en sortant de l’arène, l’auto-clic de 5 minutes est prêt tout de suite.',
        'Si tu désactives le VIP, tu gardes tout : tes montures des boîtes VIP restent gardées, et tu les retrouves en le réactivant.'
      ], [['VIP', '/vip'], ['Auto-clic', '/autoclic']]),
      C('⌨️', 'Commandes et recherche', [
        'Le panneau <b>Commandes</b> (touche C) lance toutes les commandes d’un clic, avec une recherche.',
        'Dans le chat, une commande commence par <b>/</b>. /aide donne la liste de toutes les commandes.',
        '<b>/cherche</b> suivi d’un mot trouve une activité, une arme, un monstre, une monture ou une île. Dans l’Aide, la barre de recherche trouve l’explication que tu veux.',
        'Tu peux revoir le petit tutoriel du début avec /tuto, et ce tutoriel complet avec /tutocomplet.'
      ], [['Commandes', '/commandes'], ['Recherche', '/cherche']])
    ];
    if (adm()) list.push(C('🛡️', 'Commandes admins', [
      '<b>Le tableau de bord</b> (/admin) : tous tes boutons d’admin sur une seule page. En haut, cherche un bouton par son nom ; tes préférés (★) sont juste en dessous, et les autres sont rangés dans des tiroirs. Tu y trouves les bonus, les annonces, le mode maintenance, le quiz en direct, le boss joué par un admin, la chasse au trésor, le tirage au sort, le compte à rebours, les décors, et les personnages et monstres à qui tu choisis jusqu’à 6 fonctions.',
      '<b>Créer un univers de zéro</b> : dans le tableau de bord, la boîte « Créer de zéro » a un bouton pour chaque chose : un univers, une île, une arme, un monstre, un personnage ou un minerai. Commence par l’univers, puis crée ce qu’il contient. « La remplir » pose tout sur une île d’un seul coup, et « Sa place » choisit où elle est dans la Grande Mer. Tout reste <b>secret</b> jusqu’à ce que tu touches « Montrer tout l’univers à tous » : les joueurs y vont alors avec /univers. L’île principale a une vraie place avec ses marchands et un portail vers chaque monde, et chaque monde a un portail au centre pour rentrer. Pressé ? « Un univers complet d’un coup » fait tout à ta place. « 🪐 Copier un univers du jeu » (ou <b>/copierunivers</b>) refait le même univers que celui du jeu, avec ses monstres et ses animaux, et tu changes ce que tu veux ensuite. Pour les armes et les monstres, tu peux choisir un vrai modèle 3D du jeu ; un monstre créé peut aussi devenir ta monture ou ton compagnon.',
      'Ce chapitre n’est visible que par les admins. Les commandes de test (donner des objets, faire apparaître des monstres…) demandent d’abord <b>/activate</b> ; /desactivate les coupe.',
      'Dans les commandes, <b>Pseudo</b> veut dire le pseudo du joueur visé, collé après le _. Par exemple, pour Bob : <b>/tp_Bob</b>, <b>/ban_Bob 2h triche</b>, <b>/argent_Bob 5000</b>.',
      '/tp_Pseudo : se téléporter sur le joueur · /user_Pseudo : infos du compte · /kick_Pseudo : le déconnecter · /ban_Pseudo durée : le bannir (30s, 30m, 2h, 3j, 2sem, 1mois ou def) · /unban_Pseudo : le débannir · /admin_Pseudo : le nommer admin · /argent_Pseudo montant · /force_Pseudo montant.',
      'Pour te donner la quantité que tu veux de tout ce qui se compte : <b>/karma +58</b> (ajoute), <b>/karma -58</b> (enlève) ou <b>/karma =58</b> (met exactement). Ça marche aussi avec /argent, /force, /niveau, /banque, /potions, les minerais (/fer +100), le bois… <b>/quantites</b> montre tout ce qui peut changer, avec des boutons.',
        '<b>Un personnage sur l’eau</b> : avec /spawn ou /creerpnj, un personnage que tu fais apparaître dans la mer arrive debout dans sa <b>barque</b>. Depuis ton bateau, elle arrive devant toi et tu lui parles sans descendre. Avec « Suivre le joueur », il te suit en ramant. /despawn ou « Enlever » retire aussi la barque. Les monstres n’ont pas de barque.',
        '<b>Le Grimoire du Néant</b> (/grimoire) : son coup envoie la même onde que le Disque, en 10 fois plus grand. Elle part tout autour de toi, jusqu’à 50 m, et bat tous les monstres touchés en un seul coup. Les filons et les joueurs en duel ne sont touchés que jusqu’à 5 m. <b>/bateaufantome</b> fait sortir le bateau fantôme tout de suite, pendant 5 minutes.',
      '/comptes ouvre le tableau de tous les comptes. Chaque joueur n’a que deux boutons : <b>Bannir</b> et <b>Infos</b>. « Infos » ouvre sa fiche (en ligne ou non, rôle, dates, niveau, argent et compte en banque, force, montures et compagnons avec leur nom et leur niveau, armes, objets, tenues, touches du jeu, et toutes les données de sa partie) et, en dessous, toutes les commandes utilisables sur lui : donner, retirer, se téléporter, rejoindre sa session, regarder, changer son pseudo, lui envoyer une notification, classements, kick, bannir, nommer admin, réinitialiser, supprimer…',
      '<b>Annonce à tous les joueurs</b> : /annoncejeu Ton message (de la part du jeu) ou /annonceadmins Ton message (de la part des admins). Le message s’affiche en grand sur l’écran de tout le monde. /annoncetous ouvre une fenêtre pour choisir. /annoncestop l’arrête.',
      '<b>Changer le pseudo d’un joueur</b> : dans sa fiche Infos, « ✏️ Changer son pseudo » (sans son mot de passe). S’il joue, son jeu se recharge avec le nouveau pseudo. S’il essaie de se connecter avec l’ancien pseudo et le bon mot de passe, le jeu lui affiche « Nom d’utilisateur modifié, ton nouveau pseudo est : … ». Seul un roi peut changer le pseudo d’un autre admin.',
      '<b>Notification personnalisée</b> : dans la fiche Infos d’un joueur, choisis un emoji, une couleur, un titre et ton message, puis « Envoyer la notification ». Elle s’ouvre en grand dans son jeu et arrive aussi sur son téléphone (même jeu fermé, écran verrouillé) s’il a activé les notifications.',
      '<b>/admin</b> ouvre le tableau de bord : une recherche, tes boutons préférés, ce qu’il y a à traiter, les joueurs connectés et toutes les commandes ci-dessous.',
      ...(window.AX ? AX.list.map(x => `<b>${x.title}</b> (${x.cmd}) : ${x.desc}`) : []),
      '<b>Journal des actions admin</b> (/journaladmin, rois seulement) : tout ce que les admins ont fait sur les comptes, avec qui, quoi et quand.',
      'L’onglet <b>📊 Stats</b> du tableau des comptes (ou /statsjoueurs) montre les joueurs connectés en ce moment, le record de joueurs connectés en même temps (du jour et de tous les temps), les nouveaux comptes et les joueurs actifs.',
      '<b>Droits d’un joueur</b> : dans sa fiche Infos (tableau des comptes), « Ce qu’il a le droit de faire » autorise ou interdit, pour lui seul, de vendre, d’acheter, de donner, de miser en combat, d’échanger et d’écrire dans le tchat. Le bouton « 🎒 Objets » permet aussi de choisir quels objets il ne peut pas vendre, acheter, donner, miser ou échanger (un objet précis ou tout un type, avec une recherche).',
      '<b>Message à la prochaine connexion</b> : dans la fiche Infos d’un joueur, écris un message et touche « Envoyer ». La prochaine fois qu’il essaie de se connecter (ou rouvre le jeu), la connexion est bloquée une seule fois et ton message s’affiche, comme pour un joueur banni. Ensuite, il se connecte normalement. Tu peux changer ou annuler le message tant qu’il ne l’a pas vu.',
      '<b>Mots interdits</b> (/motsinterdits, rois seulement) : écris un mot ou une phrase et choisis la durée du ban, celle que tu veux (10 secondes, 30 secondes, 5 mois, 2 ans… ou définitif). Si un joueur l’écrit dans le tchat ou dans une lettre du courrier, son message ne s’affiche pas (la lettre n’est pas envoyée) et il est banni. Tu peux aussi autoriser un mot pour un moment, changer sa durée ou l’enlever.',
      '<b>Signalements</b> (/signalements) : les joueurs signalés, par qui et pourquoi. « Voir sa fiche » ouvre sa fiche Infos, « Traité » le range. Au lancement du jeu, un message te dit combien il y en a à traiter.',
      '<b>Geler un joueur</b> (fiche Infos → 🧊 Geler sur place) : il ne peut plus bouger ni changer d’île. Choisis une durée toute prête (10 s, 1 min, 10 min, 1 h, 1 j, 1 sem, 1 mois) ou écris la tienne (en secondes, minutes, heures, jours, semaines ou mois). Il voit un compte à rebours et la raison. « Dégeler » le libère tout de suite.',
      '<b>Avertissements officiels</b> (fiche Infos → ⚠️) : écris la raison puis « Donner le 1er avertissement ». Un grand message s’affiche sur son écran (« 1er avertissement officiel », puis 2e, 3e…) avec la raison. La fiche montre tous ses avertissements et s’il les a lus.',
      '<b>Notes des admins</b> (fiche Infos → 📝) : des notes sur ce joueur, vues seulement par les admins. Chacun peut effacer les siennes ; un roi peut toutes les effacer.',
      '<b>Ses messages</b> (fiche Infos → 💬) : ce qu’il a écrit dans le tchat (7 derniers jours) et dans le tchat de sa guilde.',
      '<b>Sauvegardes d’avant</b> (rois, fiche Infos → ⏪) : une copie de sa partie est gardée chaque heure (toutes celles des 2 derniers jours, puis une par jour pendant 30 jours). « Voir ses sauvegardes » montre la date, le niveau et l’argent de chacune ; « Remettre » remet sa partie comme elle était (sa partie actuelle est gardée dans la liste, pour pouvoir revenir).',
      '<b>Joueurs suspects</b> (/suspects) : l’argent et les niveaux gagnés par heure ces dernières 24 heures, comparés aux autres joueurs. ⚠️ = 10 fois plus vite que les autres. « Infos » ouvre sa fiche.',
      '<b>Triche possible</b> (/surveiller) : à chaque sauvegarde, le serveur compare avec la précédente. Si l’argent, la force ou le niveau d’un joueur monte trop d’un coup, il arrive tout seul dans cette liste, avec les chiffres. Rien n’est bloqué. Les cadeaux des admins, le courrier, les ventes et les échanges ne comptent pas. « C’est normal » l’enlève de la liste.',
      '<b>Statistiques des objets</b> (/statsobjets) : combien il existe de chaque arme, minerai, ressource, objet, monture et compagnon dans toutes les parties, et tout l’argent du jeu.',
      '<b>Événements programmés</b> (/evenementsprogrammes) : donne un nom et un message, choisis ce qu’il y a dedans (expérience × 2, argent × 2, plus de monstres dorés, pluie d’étoiles filantes, feu d’artifice, un cadeau en $ pour chaque joueur) et la durée. « Une seule fois » : choisis la date et l’heure. « ⭐ Officiel » : il revient chaque semaine, les jours choisis à la même heure (par exemple chaque jeudi à 14 h, heure de Paris). Les joueurs les voient avec /evenements.',
      'Dans un événement programmé, « 🏝️ Sur une île » ajoute une <b>invasion</b> (choisis l’île, le monstre ou « au hasard », et combien en même temps), un <b>boss géant</b> (l’île et le monstre) ou des <b>monstres dorés</b>, sur une île précise ou sur toutes les îles. Le bouton « Apparaître » a aussi « Invasion sur cette île » et « Boss géant sur cette île » pour essayer tout de suite, seulement chez toi (10 minutes).',
      '<b>Raison de la suppression</b> (rois, fiche Infos → 🗑️) : écris-la avant de supprimer un compte. Si le joueur essaie ensuite de se reconnecter, il voit « Compte supprimé » et la raison (sans raison écrite : seulement « Compte supprimé »).',
      'Quand tu <b>observes</b> un joueur, personne ne te voit, même pas les admins : ni sur l’île, ni sur la carte, ni dans la liste des joueurs.'
    ], [['Tableau des comptes', '/comptes'], ['Commandes', '/commandes'], ['Annonce', '/annoncetous'], ['Signalements', '/signalements'], ['Suspects', '/suspects'], ['Objets', '/statsobjets'], ['Événements', '/evenementsprogrammes']]));
    GROUPS.forEach(([g, ico, t]) => { const ch = C(ico, t, null); ch.grp = g; list.push(ch); }); /* 2.227 : un chapitre par sorte d’activité */
    list.push(C('📚', 'Toutes les fiches de l’aide', null));
    return list;
  }

  /* les deux derniers chapitres sont remplis tout seuls : tout ce que les modules ajoutent y apparaît */
  /* 2.226 : chaque activité avec « comment faire » : l'explication détaillée de sa fiche d'aide (celle qui cite sa commande), sinon son résumé. Rangées par sorte. */
  const GROUPS = [['aventure', '🧭', 'Activités : aventure et exploration'], ['combat', '⚔️', 'Activités : combat'], ['collection', '📚', 'Activités : collections'], ['jeux', '🎲', 'Activités : jeux et loisirs'], ['joueurs', '👥', 'Activités : avec les autres joueurs'], ['argent', '💰', 'Activités : argent et métiers'], ['', '✨', 'Activités : autres']];
  function howTo(cmd, cards) {
    const re = new RegExp(cmd.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![a-z0-9_])');
    const hit = cards.find(c => re.test(c.b)) || cards.find(c => re.test(c.t));
    if (hit) return hit.h;
    const line = (TUTO_LINES || []).find(x => re.test(x)); // sinon : le paragraphe du tutoriel qui en parle
    return line || '';
  }
  let TUTO_LINES = [];
  function activities(only) {
    const rows = [], seen = new Set();
    try { TUTO_LINES = chapters().flatMap(c => c.lines || []); } catch (e) { TUTO_LINES = []; }
    try { Object.entries(ACT_INFO).forEach(([cmd, v]) => { seen.add(cmd); rows.push([v[1], v[2], cmd, v[0]]); }); } catch (e) { void e; }
    ACTIVITIES.forEach(([l, c]) => { if (!seen.has(c)) { seen.add(c); rows.push([l, '', c, '']); } });
    const cards = HELP_EXTRA.map(x => { const d = document.createElement('div'); d.innerHTML = x; const b = d.querySelector('b'), sm = d.querySelector('small'); return {b: b ? b.textContent : '', t: d.textContent, h: sm ? sm.innerHTML : ''}; });
    let h = '';
    GROUPS.forEach(([g]) => {
      if (only != null && g !== only) return;
      const R = rows.filter(r => (GROUPS.some(x => x[0] === r[3]) ? r[3] : '') === g);
      if (!R.length) { h += `<small>${__t('Aucune activité de cette sorte pour le moment.')}</small>`; return; }
      h += `<small>${__tt`${R.length} activités. Pour chacune : à quoi elle sert, comment faire, et un bouton pour l’ouvrir.`}</small>`;
      h += R.map(([nm, d, cmd]) => {
        const how = howTo(cmd, cards);
        return `<div class="item" style="gap:4px"><b>${esc(nm)}</b>${d ? `<small>${esc(d)}</small>` : ''}${how && how !== esc(d) ? `<small style="background:#f7f4ff;border-radius:8px;padding:4px 6px"><b>${__t('Comment faire :')}</b> ${how}</small>` : ''}<div class="row" style="justify-content:space-between;align-items:center;gap:6px"><code style="font-size:11px;opacity:.7">${esc(cmd)}</code><button class="btn alt" style="padding:3px 10px;font-size:12px" data-act="cmd" data-cmd="${esc(cmd)}">${__t('Ouvrir')}</button></div></div>`;
      }).join('');
    });
    return h;
  }
  const helpCards = () => `<small>Toutes les explications détaillées de l’aide.</small>` + HELP_EXTRA.join('');

  function sommaire(list) {
    const m = mem(), li = list.findIndex(c => c.t === m.last), nRead = list.filter(c => m.read.includes(c.t)).length;
    let h = `<div class="item" style="background:#efeaff;border-width:3px"><b style="font-size:18px">🎓 Le tutoriel complet</b><small>Tout le jeu expliqué en ${list.length} chapitres. Touche un chapitre pour le lire.${nRead ? ` Tu en as déjà lu <b>${nRead}</b> (✓).` : ''}</small></div>`;
    if (li >= 0) h += `<button class="btn green" data-act="b103_go" data-id="${li}" style="font-size:16px">▶ Reprendre où j’en étais : chapitre ${li + 1}, ${esc(list[li].t)}</button>`;
    h += '<div class="bgrid">' + list.map((ch, i) => `<button class="btn alt" data-act="b103_go" data-id="${i}" style="text-align:left;font-size:15px">${m.read.includes(ch.t) ? '✓ ' : ''}${ch.ico} ${i + 1}. ${esc(ch.t)}</button>`).join('') + '</div>';
    return h + `<button class="btn ${li >= 0 ? 'alt' : 'green'}" data-act="b103_go" data-id="0" style="align-self:flex-start">Commencer au chapitre 1 ▶</button>`;
  }
  function chapter(list, i) {
    const ch = list[i], n = list.length;
    remember(ch.t);
    let h = `<div class="item" style="flex-direction:row;align-items:center;gap:12px;background:#f7f4ff;border-width:3px"><div style="font-size:40px;line-height:1">${ch.ico}</div><div style="display:flex;flex-direction:column"><small>${__t('Chapitre')} ${i + 1} / ${n}</small><b style="font-size:20px">${esc(ch.t)}</b></div></div>`;
    if (ch.lines) h += ch.lines.map(x => `<div class="item"><small style="font-size:15px;line-height:1.5">${x}</small></div>`).join('');
    else h += i === n - 1 ? helpCards() : activities(ch.grp);
    if (ch.go.length) h += `<div class="row" style="gap:6px;flex-wrap:wrap"><small style="align-self:center">${__t('Essayer :')}</small>${ch.go.map(([l, c]) => `<button class="btn green" data-act="cmd" data-cmd="${esc(c)}">${esc(l)}</button>`).join('')}</div>`;
    h += `<div class="row" style="gap:8px;justify-content:space-between;flex-wrap:wrap;margin-top:6px"><button class="btn alt" data-act="b103_go" data-id="${i - 1}" ${i === 0 ? 'disabled' : ''}>◀ Précédent</button><button class="btn alt" data-act="b103_go" data-id="-1">📖 Sommaire</button>${i < n - 1 ? `<button class="btn green" data-act="b103_go" data-id="${i + 1}">Suivant ▶</button>` : '<button class="btn green" data-act="b103_go" data-id="-1">✓ Terminé</button>'}</div>`;
    return h;
  }

  PANELS.b103 = {
    title: () => '🎓 Tutoriel complet',
    html: () => { const list = chapters(); if (ST.ch >= list.length) ST.ch = -1; return ST.ch < 0 ? sommaire(list) : chapter(list, ST.ch); }
  };
  ACTS.b103_go = b => { ST.ch = Math.max(-1, parseInt(b.dataset.id, 10) || 0); renderPanel(); const pb = document.getElementById('panelBody'); if (pb) pb.scrollTop = 0; };
  function open(arg) { const n = parseInt(arg, 10); ST.ch = n > 0 ? n - 1 : -1; openPanel('b103'); }

  CMDS['/tutocomplet'] = rest => open(rest);
  CMDS['/manuel'] = CMDS['/tutocomplet'];

  HELP_EXTRA.push('<div class="item"><b>🎓 Tutoriel complet (/tutocomplet)</b><small>Tout le jeu expliqué chapitre par chapitre : se déplacer, jouer à la manette, combattre, vie et mana, niveaux et talents, armes, tenues, montures, compagnons, îles et voyages, quêtes, métiers, maison, argent, multijoueur, météo et événements, mini-jeux, réglages, le VIP, commandes, puis la liste de toutes les activités et de toutes les fiches de l’aide. Ouvre-le en haut de l’Aide, ou tape /tutocomplet (ou /tutocomplet 5 pour aller au chapitre 5).</small></div>');
  AIDE_EXTRA.push('🎓 Tutoriel complet (/tutocomplet, ou /manuel) : tout le jeu expliqué chapitre par chapitre');
  ACTIVITIES.push(['🎓 Tutoriel complet', '/tutocomplet']);
  ACT_INFO['/tutocomplet'] = ['aventure', '🎓 Tutoriel complet', 'Tout le jeu expliqué, chapitre par chapitre, avec des boutons pour essayer chaque chose tout de suite. Aussi en haut de l’Aide.'];
  CMD_EXTRA.push(['Tutoriel complet : tout le jeu expliqué', '/tutocomplet', false]);
})();
