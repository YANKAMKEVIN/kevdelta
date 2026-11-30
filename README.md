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

## Appli iOS

Le même jeu existe en appli iPhone et iPad (Capacitor), construite et lancée sur un simulateur iPhone à chaque PR (`.github/workflows/ios.yml`, `tests/e2e/ios.mjs`).

- **Usages d'iOS** : plein écran sans barre d'état, indicateur d'accueil discret (un premier glisser du bas ne quitte pas la partie par mégarde), interface hors de l'encoche et de la barre d'accueil (`env(safe-area-inset-*)`), pas de rebond de la page. Le **glisser depuis le bord gauche** fait ce que fait le bouton retour d'Android ; l'appli ne se ferme jamais d'elle-même (règle de l'App Store). En arrière-plan, la partie se met en pause.
- **Icône et démarrage** : `npm run mobile:icones-ios` (même source que l'icône Android).
- **Version** : `npm run mobile:ios` reprend la version de `package.json` (et le numéro de build, comme le versionCode d'Android).

```bash
npm run mobile:ios      # jeu construit -> ios/ (Mac avec Xcode pour la suite)
open ios/App/App.xcodeproj
```

**Ce qu'il reste à faire de ton côté (Kevin)** : sans compte Apple Developer (99 $ par an), l'appli n'est pas signée ; elle tourne sur le simulateur mais ne s'installe ni sur un vrai iPhone, ni sur TestFlight, ni sur l'App Store. Avec le compte, il faudra créer l'identifiant `dev.kevin.kevdelta` dans App Store Connect et ajouter aux secrets du dépôt le certificat de distribution et une clé d'API App Store Connect ; la CI pourra alors publier sur TestFlight.

## Qualité

| Commande | Rôle |
|---|---|
| `npm run typecheck` | TypeScript strict (`strict`, `noUncheckedIndexedAccess`), aucun `any` |
| `npm run lint` | ESLint, fichiers limités à 450 lignes (pas de fichier-dieu) |
| `npm test` | Vitest : 118 tests dont **la campagne entière gagnée par le bot**, toutes les combinaisons d'écluses de chaque carte vérifiées, déterminisme et reprise de partie, sauvegarde (corruption, copie de secours, migration v1 → v2) |
| `npm run e2e` | Playwright sur un Pixel 7 émulé : parcours au doigt (construire, aiguiller, pause, reprise après rechargement, victoire), menus, sauvegarde corrompue, mode paysage, et **la campagne complète jusqu'à l'épilogue à travers les vrais écrans** |
| `npm run verify` | Tout sauf l'e2e |

La CI GitHub Actions bloque sur le typage, le lint, les tests, le build et les tests de bout en bout. Chaque push sur `main` republie le jeu sur GitHub Pages.

## Architecture

```
src/
  core/      types, grille et champs de distance (Dijkstra) avec écluses, RNG déterministe
  data/      données pures : cartes ASCII, niveaux et composition des vagues, tours, Vasards, quartiers
  sim/       simulation déterministe à pas fixe sans DOM : état 100 % JSON, commandes du joueur, événements
  bot/       joueur automatique qui n'utilise que les commandes du joueur
  meta/      étoiles, perles, améliorations de l'atelier
  save/      sauvegarde versionnée : enveloppe {game, version, savedAt, sum, data}, FNV-1a, migration, assainissement, copie de secours
  render/    Canvas 2D : décor pré-rendu, eau animée, écluses, sprites de tours et de Vasards, particules en réserve, ambiance par quartier
  audio/     sons et musique générative en WebAudio (aucun fichier audio)
  ui/        écrans et HUD en DOM
  game/      session de jeu : boucle, entrées tactiles, liaison simulation ↔ rendu ↔ interface
  platform/  stockage (repli mémoire), crochet de test
```

- **Perf mobile** : décor et sprites pré-rendus par taille d'écran, particules sans allocation, résolution plafonnée, qualité automatique qui allège le rendu si le téléphone peine, pause et sauvegarde quand l'onglet passe en arrière-plan.
- **Sauvegarde** : la progression est écrite à chaque événement important, la partie en cours à chaque vague et quand on quitte ; une sauvegarde illisible est rejetée et la copie de secours prend le relais.

## Direction artistique

Cité de canaux Art nouveau : pierre crème, toits de terre cuite, coupoles de cuivre vert-de-gris, laiton et chêne pour les écluses, eau sarcelle, lanternes ambrées. La Vase est d'encre et de mousse, avec des yeux chartreuse. Titres en Marcellus, interface en Figtree (embarquées). Tout le décor, les tours et les Vasards sont dessinés par le code ; la bible de style des illustrations peintes est dans `tools/art/prompts/`.

## Développement

```bash
npm install
npm run dev
```
