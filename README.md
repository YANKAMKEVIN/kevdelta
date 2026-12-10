# Kevdelta — les écluses de Verlune

Tower defense **original**, pensé pour le téléphone et le doigt.

Verlune est une cité de canaux bâtie sur un delta. Chaque nuit, la **Vase** (des créatures de limon, de mousse et de roseaux aux yeux chartreuse) remonte les canaux vers le Grand Bassin. Odile, la maîtresse des écluses, vous confie les quais.

**Jouer :** https://yankamkevin.github.io/kevdelta/

## La mécanique signature : aiguiller la Vase

Les Vasards nageurs prennent **toujours le chemin ouvert le plus court**. Chaque écluse a deux vannes liées (même roue dentée colorée) : en toucher une ouvre l'une et ferme l'autre. On fait donc faire le grand tour à la Vase sous ses tours, on répartit les groupes entre deux zones de tir, on change de route au bon moment.

- Les **canaux étroits** (berges de roseaux) sont interdits aux grands Vasards. S'ils n'ont plus de route assez large, ils **enfoncent la vanne fermée**, qui reste grippée quelques secondes.
- L'**Anguille-scie** grippe les écluses qu'elle frôle : il faut aiguiller avant son passage.
- Les **Libellombres** volent tout droit vers le bassin, au-dessus des écluses.

## Contenu

| | |
|---|---|
| Tours (3 niveaux chacune) | Harponnière (tir rapide, touche les volants), Roue à aubes (ralentit et use tous les nageurs proches), Chaudière à vapeur (obus en cloche, éclaboussure, perce l'armure), Héron d'airain (longue portée, ×2,5 contre les volants), Pêcheuse (filets qui immobilisent, prime d'or par prise) |
| Vasards | Têtard de vase, Grenouillard, Carapace-pavé, Libellombre, Anguille-scie, Mère-bulle (libère 3 têtards), Nénuphar-ombre (soigne), Léviathan de vase (boss) |
| Campagne | 9 niveaux sur 3 quartiers (Faubourgs à l'aube, Grand Canal au crépuscule, Docks en pleine nuit d'orage), 3 étoiles par niveau, briefing d'Odile, épilogue |
| Rejouabilité | Marée haute (difficile, couronne et perles bonus), La Grande Crue (mode infini avec record), Atelier : 6 améliorations permanentes payées en perles |
| Accueil | Un seul gros bouton sous le pouce : « Niveau N » (le prochain niveau à gagner), « Reprendre » s'il y a une partie en cours, « La Grande Crue » une fois la campagne finie. Carte, Atelier, Bestiaire et Options sont en commandes discrètes, tout en bas. |
| Premier niveau | C'est le tutoriel : un toucher depuis l'accueil, puis une main fantôme désigne le quai (éclairé, le reste assombri), la tour, et « encore » pour bâtir. Elle disparaît au premier geste et ne revient jamais (drapeau `guided` de la sauvegarde). |
| Commandes | Toucher un quai : construire (premier appui = aperçu de portée, second = construction). Toucher une tour : améliorer, changer la cible (premier, plus fort, plus proche), vendre. Toucher une roue dentée : aiguiller l'écluse. Lâcher des eaux : une vague qui blesse et ralentit tous les nageurs. Appeler la vague en avance rapporte de l'or. Vitesse ×1, ×2, ×3. |

## Appli Android

L'APK se télécharge depuis le téléphone : <https://github.com/yankamkevin/kevdelta/releases/latest/download/kevdelta.apk> (l'ouvrir, puis autoriser l'installation).

- Plein écran, écran toujours allumé, icône et écran de démarrage tirés du jeu lui-même (la Vase qui remonte le canal devant une écluse).
- Bouton retour :
  - il referme d'abord la fenêtre du dessus (briefing, options ; sur la pause, la partie reprend) ;
  - sur le bilan de fin de niveau, il ramène à la carte ;
  - en partie, il referme le tiroir des tours, puis met en pause (jamais de sortie en pleine vague) ;
  - la carte, l'atelier, le bestiaire et l'épilogue ramènent au titre ;
  - au titre, il quitte l'appli.
- Quand l'appli passe derrière, la partie se met en pause, le son se coupe et la partie est sauvegardée.
- Tout est embarqué : l'appli marche hors ligne.

La CI (`.github/workflows/android.yml`) construit l'APK, le fait jouer au doigt sur un émulateur Android (`tests/e2e/android.mjs` : tour bâtie sur un quai, écluse aiguillée, vague, bouton retour, arrière-plan, paysage) puis le publie dans les Releases à chaque fusion. Signature : secrets `ANDROID_KEYSTORE_BASE64` et `ANDROID_KEYSTORE_PASSWORD`, créés par `bash mobile/creer-cle.sh`.

## Qualité

| Commande | Rôle |
|---|---|
| `npm run typecheck` | TypeScript strict (`strict`, `noUncheckedIndexedAccess`), aucun `any` |
| `npm run lint` | ESLint, fichiers limités à 450 lignes (pas de fichier-dieu) |
| `npm test` | Vitest : 165 tests dont **la campagne entière gagnée par le bot**, toutes les combinaisons d'écluses de chaque carte vérifiées, déterminisme et reprise de partie, sauvegarde (corruption, copie de secours, migrations v1 → v2 → v3), guide du premier geste, mots de fin de partie, palette (contrastes et simulation de daltonisme) |
| `npm run e2e` | Playwright sur un Pixel 7 émulé : parcours au doigt (construire, aiguiller, pause, reprise après rechargement, victoire), menus, sauvegarde corrompue, mode paysage, **la campagne complète jusqu'à l'épilogue à travers les vrais écrans**, et la **grille** (`tests/e2e/grille.spec.ts`, voir plus bas) |
| `npm run verify` | Tout sauf l'e2e |

La CI GitHub Actions bloque sur le typage, le lint, les tests, le build et les tests de bout en bout. Chaque push sur `main` republie le jeu sur GitHub Pages.

## Grille « top 10 mobile »

Le jeu est tenu à une grille de qualité tirée des jeux mobiles les plus téléchargés. `tests/e2e/grille.spec.ts` la mesure à chaque passage de la CI, sur un téléphone debout :

| Point | Ce qui est vérifié |
|---|---|
| Accueil | un seul bouton plein, au moins 240 × 52 px, centré entre 72 et 79 % de la hauteur |
| Avant de jouer | un toucher entre l'accueil et le premier niveau (2 au plus), premier geste en moins de 10 s |
| Premier geste | main fantôme visible, qui ne prend aucun toucher (on touche à travers), cible éclairée et reste assombri, puis main disparue pour de bon, même après rechargement |
| Cibles | toute commande fait au moins 44 × 44 px sur tous les écrans ; les cases du plateau font 44 px sur un écran de 412 px de large |
| Textes | contraste d'au moins 4,5:1 sur tous les écrans, alpha et opacité composés, pire arrêt des dégradés |
| Victoire | titre tiré d'une liste de 8, phrase qui nomme la performance, éléments en file toutes les 300 ms (délai nul en mouvement réduit), prochaine récompense en dernier, boutons disponibles tout de suite |
| Échec | court, dit à quelle vague et pourquoi, donne un conseil, se relance en un toucher |

Les couleurs sont vérifiées par `tests/unit/palette.test.ts` : les couleurs des écluses gardent un écart ΔE d'au moins 10 en protanopie, deutéranopie et tritanopie, et aucune information ne tient à la couleur seule (signe gravé au moyeu de chaque roue dentée : rond, carré, triangle, croix ; étoiles creuses ou pleines ; coche sur le choix actif ; prix barré quand l'or manque).

Sur une machine où le port 4317 est pris : `KEVDELTA_PORT=<port> npm run e2e`.

## Le canal qui répond (v1.3)

Chaque coup se sent, comme dans les meilleurs tower defense mobiles :

- **Tressaillement** : un Vasard touché s'écrase et s'illumine de blanc pendant 0,14 s.
- **Pièces qui volent** : un Vasard abattu lâche 1 à 6 pièces (10 pour un boss) qui jaillissent puis filent en arc, avec une traînée dorée, jusqu'au compteur d'or. Le compteur ne compte l'or qu'à leur arrivée, puis rebondit et brille. L'or disponible pour bâtir, lui, est crédité tout de suite.
- **Séries** : 3, 5, 8 et 12 Vasards abattus en moins de 1,4 s sont salués (« Triplé ! », « Carnage ! », « Razzia ! », « Grand nettoyage ! »).
- **Textes et bannière** : les gains rebondissent à l'apparition, et la bannière de vague entre avec un rebond sur un bandeau sombre lisible.
- **Vibrations** (réglage « Vibrations ») : boss abattu, série, début de vague et fuite, chacun avec son motif.

Les calculs sont des fonctions pures dans `src/render/juice.ts` (tests : `tests/unit/juice.test.ts`). Le test de bout en bout `tests/e2e/juice.spec.ts` vérifie en temps réel que les coups et les pièces arrivent, et que le compteur finit par afficher l'or exact de la partie.

## La ville autour de la carte (v1.5)

Sur un écran plus large ou plus haut que le plateau, la carte ne flotte plus dans un grand vide bleu nuit : Verlune continue tout autour. Le canal de la source descend du haut de l'écran, celui du Grand Bassin file vers le bas, des canaux de quartier longent la carte sur les écrans larges, et les quais, toits, arbres ou entrepôts du quartier se prolongent, puis s'effacent dans une pénombre en fondu continu pour que le plateau reste la seule zone de jeu. Plan pur dans `src/render/surround.ts`, testé dans `tests/unit/surround.test.ts`.

## Les coups qui portent (v1.6)

Chaque tour laisse sa propre marque d'impact, dessinée à l'encre comme le reste du plan, au lieu de quatre points identiques :
- Harponnière : étoile d'or à quatre branches qui claque et tourne ;
- Héron : éclat bleu à huit branches et étincelles qui filent ;
- Filet : maille de corde qui s'ouvre et retombe sur la cible ;
- Chaudière : couronne de vapeur qui gonfle jusqu'au rayon d'éclaboussure ;
- Roue à aubes : deux vagues d'écume qui s'éloignent.

Les marques durent de 0,26 à 0,65 s, et 90 au plus restent à l'écran à la fois (perf mobile).

![Avant / après : les coups qui portent](docs/captures/impacts-avant-apres.webp)

Code : `src/render/impacts.ts`. Tests : `tests/unit/impacts.test.ts`, et `tests/e2e/juice.spec.ts`, qui vérifie en jeu réel que la Harponnière laisse sa marque.

## Architecture

```
src/
  core/      types, grille et champs de distance (Dijkstra) avec écluses, RNG déterministe
  data/      données pures : cartes ASCII, niveaux et composition des vagues, tours, Vasards, quartiers
  sim/       simulation déterministe à pas fixe sans DOM : état 100 % JSON, commandes du joueur, événements
  bot/       joueur automatique qui n'utilise que les commandes du joueur
  meta/      étoiles, perles, améliorations de l'atelier, action principale de l'accueil (home), mots de fin de partie (praise)
  save/      sauvegarde versionnée : enveloppe {game, version, savedAt, sum, data}, FNV-1a, migration, assainissement, copie de secours
  render/    Canvas 2D : décor pré-rendu, eau animée, écluses, sprites de tours et de Vasards, particules en réserve, ambiance par quartier
  audio/     sons et musique générative en WebAudio (aucun fichier audio)
  ui/        écrans et HUD en DOM, main fantôme (coach)
  game/      session de jeu : boucle, entrées tactiles, liaison simulation ↔ rendu ↔ interface ; guide du premier geste (module pur)
  platform/  stockage (repli mémoire), crochet de test
```

- **Perf mobile** : décor et sprites pré-rendus par taille d'écran, particules sans allocation, résolution plafonnée, qualité automatique qui allège le rendu si le téléphone peine, pause et sauvegarde quand l'onglet passe en arrière-plan.
- **Sauvegarde** : la progression est écrite à chaque événement important, la partie en cours à chaque vague et quand on quitte ; une sauvegarde illisible est rejetée et la copie de secours prend le relais.

## Direction artistique

Cité de canaux Art nouveau : pierre crème, toits de terre cuite, coupoles de cuivre vert-de-gris, laiton et chêne pour les écluses, eau sarcelle, lanternes ambrées. La Vase est d'encre et de mousse, avec des yeux chartreuse. L'interface est un plan d'ingénieur des écluses : tirage cyanotype, traits blancs cotés, plaques de vanne en cuivre dont on tourne le volant (« Ouvrir les vannes »), titres au pochoir en Big Shoulders Stencil, texte en Figtree (polices embarquées, licence OFL dans `src/ui/fonts/`). Tout le décor, les tours et les Vasards sont dessinés par le code ; la bible de style des illustrations peintes est dans `tools/art/prompts/`.

## Développement

```bash
npm install
npm run dev
```
