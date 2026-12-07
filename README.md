# Toise

Le carnet de santé des enfants, de la naissance à l'âge adulte : croissance, vaccins, consultations,
maladies, allergies, traitements et étapes du développement.

Toise est une PWA Nuxt monolithique avec une base SQLite. Chaque action de l'application est aussi
disponible comme outil [MCP](https://modelcontextprotocol.io), pour qu'un assistant IA puisse lire et
tenir le carnet.

## Démarrer

```bash
pnpm install
pnpm dev
```

L'application écoute sur http://localhost:3210. Au premier lancement, elle propose de créer le compte
administrateur. La base est créée dans `data/toise.db` et les migrations s'appliquent au démarrage.

## Production

Deux variables sont à renseigner (voir `.env.example`) : `NUXT_APP_SECRET`, un secret d'au moins 32
caractères sans lequel le serveur refuse de démarrer, et `APP_URL`, l'adresse publique en HTTPS.

Avec Docker (image publiée à chaque version sur le GitHub Container Registry) :

```bash
cp .env.example .env   # renseigner NUXT_APP_SECRET et APP_URL
mkdir -p data && sudo chown 1000:1000 data   # le conteneur tourne avec l'utilisateur 1000
docker compose up -d
```

Sans Docker, depuis la racine du projet :

```bash
pnpm build
node --env-file=.env .output/server/index.mjs
```

Dans les deux cas, placer un proxy HTTPS (Caddy, Traefik, Nginx) devant le port 3000 : le HTTPS est requis
pour les cookies de session, l'installation de la PWA, les notifications et OAuth. `GET /api/health`
sert de sonde.

Tout le carnet tient dans un fichier SQLite (`data/toise.db`, ou le volume `/data` du conteneur) et dans
le dossier `attachments` placé à côté, qui contient les documents joints (ordonnances, comptes rendus).
Les deux sont à sauvegarder ensemble. **Leur
sauvegarde est de la responsabilité de la personne qui héberge l'instance.**

Accès perdu : démarrer une fois avec `TOISE_RESET_PASSWORD="email:nouveau-mot-de-passe"`, puis retirer
la variable.

## Utilisateurs et rôles

| Rôle | Droits |
| --- | --- |
| `admin` | Tout, dont la gestion des utilisateurs et la suppression d'un enfant |
| `member` | Lecture et écriture du carnet |
| `viewer` | Lecture seule |

Il n'y a pas d'inscription libre : un administrateur crée les comptes.

## Architecture : une action, deux portes

Tout ce que fait l'application est déclaré une seule fois dans le registre d'actions
(`server/actions`), avec un schéma Zod et un handler. Ce registre est exposé de deux façons :

- `POST /api/actions/<nom>` pour la web app (cookie de session ou token Bearer) ;
- `POST /mcp` pour les clients MCP (HTTP streamable, token Bearer).

Ajouter une action au registre la rend donc disponible partout. Les rubriques du carnet sont décrites
dans `shared/resources.ts` : cette définition génère les schémas de validation, les outils MCP et les
formulaires.

Pour ajouter une rubrique : une table dans `server/db/schema.ts` (et dans `recordTables`), une entrée
dans `shared/resources.ts`, une couleur dans `app/utils/palette.ts`, puis `pnpm db:generate`.

## Rappels et notifications

Toise rappelle ce qui arrive : une étape du parcours devient à faire, une étape vient de dépasser sa
période mais peut encore être rattrapée, une date de rappel de vaccin saisie dans le carnet approche.
Les rappels sont calculés chaque heure en journée, créés une seule fois par personne, visibles dans
l'application (cloche) et envoyés en notification push aux appareils qui l'ont activé. Chacun règle ses
préférences dans la page Rappels. Les repères d'éveil ne déclenchent jamais de rappel.

Les notifications push utilisent le standard Web Push, sans service tiers à configurer : les clés de
l'instance sont générées au premier usage. Sur iPhone et iPad, l'application doit d'abord être installée
sur l'écran d'accueil. Côté code : `server/utils/notifier.ts`, `public/push/sw.js`.

## Journal du quotidien

L'onglet Quotidien sert aux premiers mois : tétées (sein, durée), biberons (quantité, lait infantile ou
maternel tiré), couches (urines, selles, aspect), sommeil (début, réveil, période en cours) et pleurs
(durée), avec les totaux du jour, l'heure de la dernière prise et la tendance sur 7 jours. Une nuit à
cheval sur deux jours est répartie entre les deux. Le mode d'alimentation (allaitement, biberon ou mixte) se règle sur la fiche
de l'enfant. Côté code : `shared/daily.ts` et `server/actions/daily.ts`.

## Courbes de croissance

Les courbes de poids, de taille, de périmètre crânien et d'IMC affichent les repères de l'Organisation
mondiale de la santé (3e, 15e, 50e, 85e et 97e percentiles) : standards de 2006 de la naissance à 5 ans,
référence de 2007 de 5 à 19 ans. Le poids s'arrête à 10 ans et le périmètre crânien à 5 ans, comme les
tables de l'OMS. L'action `growth_stats` donne le percentile de chaque mesure, pour l'app comme pour un
client MCP.

Ce ne sont **pas** les courbes du carnet de santé français (AFPA, Inserm/CRESS, CompuGroup Medical, 2018),
dont les tables chiffrées ne sont pas publiées en accès libre et qui sont un peu plus hautes. Les données
sont dans `shared/growth-data.ts`, générées à partir des tables de l'OMS, et le calcul dans
`shared/growth.ts`. L'âge corrigé des enfants nés prématurés n'est pas appliqué aux courbes.

## Contacts et documents

Chaque enfant a ses **contacts utiles** (parents, proches à prévenir, médecin traitant, pédiatre, PMI,
dentiste, pharmacie, crèche, école), avec un bouton d'appel sur téléphone.

Les **documents** (ordonnances, comptes rendus, résultats, certificats) se joignent en PDF ou en image,
jusqu'à 10 Mo par fichier. Le type est lu dans le contenu du fichier et non dans son nom, et les fichiers
sont stockés sous des noms aléatoires dans le dossier `attachments` (`ATTACHMENTS_PATH` pour le déplacer).
Ils ne sont servis qu'à un utilisateur connecté. Par MCP, `attachments_create` et `attachments_get`
échangent le contenu en base64.

À la saisie d'un vaccin, une liste de noms est proposée. Un vaccin ou une consultation saisis dans le
carnet cochent l'étape correspondante du parcours, sans double saisie.

## Parcours de santé et d'éveil

L'onglet Parcours propose, pour chaque enfant, les étapes recommandées en France de la naissance à 18 ans :
les 20 examens obligatoires, le calendrier vaccinal, les dépistages, le suivi dentaire, les repères
d'éveil et les conseils de prévention. Chaque étape a un état calculé selon l'âge (à faire, à rattraper,
fait, à venir) et cite sa source. Cocher une étape avec une date crée aussi l'entrée dans le carnet.

Le référentiel est du code, pas des données en base : `shared/pathway-data/` (un fichier par volet),
avec la logique d'état dans `shared/pathway.ts`. Il est daté (`PATHWAY_VERSION`) et doit être relu à
chaque nouveau calendrier vaccinal ou changement réglementaire. Les clés d'étapes sont stables : ne pas
les renommer, les coches des familles y sont rattachées.

Certaines règles dépendent de l'enfant : les obligations vaccinales changent selon l'année de naissance,
et les repères d'éveil suivent l'âge corrigé d'un enfant né prématuré, jusqu'à 2 ans.

Ce parcours est une aide à l'organisation. Il ne remplace pas l'avis du médecin qui suit l'enfant.
[MEDICAL_REVIEW.md](MEDICAL_REVIEW.md) détaille les sources, ce qui a été vérifié et ce qui ne l'a pas été.

## Connecter un client MCP

Deux façons de s'authentifier sur `/mcp` :

- **OAuth** (ChatGPT, Claude et les clients récents) : indiquer seulement l'adresse `https://votre-domaine/mcp`.
  Le client découvre le serveur d'autorisation, s'enregistre, puis renvoie l'utilisateur vers Toise pour se
  connecter et donner son accord. Les applications autorisées se retirent dans Réglages.
- **Token personnel** : pour les clients qui envoient un en-tête fixe.

En production, définir `APP_URL` (adresse publique en HTTPS) : elle figure dans les documents de découverte.

Pour un token personnel, le créer dans Réglages, puis par exemple avec Claude Code :

```bash
claude mcp add --transport http toise https://votre-domaine/mcp --header "Authorization: Bearer VOTRE_TOKEN"
```

L'assistant agit avec les droits de l'utilisateur qui a donné l'accès.

Le serveur d'autorisation (`server/utils/oauth.ts`, `server/routes/oauth/`) suit la spécification
d'autorisation MCP : OAuth 2.1 avec code d'autorisation et PKCE S256 obligatoire, enregistrement dynamique
des clients (RFC 7591), métadonnées de découverte (RFC 8414 et RFC 9728), jetons d'accès d'une heure et
jetons de renouvellement à rotation. Seuls les hachés des jetons sont stockés.

## Tests et intégration continue

```bash
pnpm typecheck    # types de tout le code
pnpm test:unit    # logique partagée et intégrité du référentiel médical
pnpm test:e2e     # construit l'application et teste le vrai serveur sur une base temporaire
pnpm test         # les deux suites
```

Les tests de bout en bout couvrent l'installation initiale, la connexion et sa limitation, les rôles, le
carnet, le parcours, le quotidien, les rappels, le serveur MCP (dont la parité avec l'application web),
OAuth et les en-têtes de sécurité.

Sur GitHub, chaque pull request passe par `ci.yml` : migrations à jour, types, tests, build, et
construction puis démarrage de l'image Docker. Chaque push sur `main` et chaque tag `vX.Y.Z` passe par
`release.yml`, qui rejoue ces vérifications puis publie l'image sur `ghcr.io`.

Le déploiement est manuel : la CI s'arrête à la publication de l'image. Sur le serveur, dans le dossier
du `docker-compose.yml` :

```bash
docker compose pull && docker compose up -d
```

## Sécurité

- Mots de passe hachés, sessions en cookie scellé, aucun jeton stocké en clair.
- Connexion limitée : après plusieurs échecs, le compte et l'adresse sont temporisés.
- En-têtes : interdiction d'affichage dans un cadre, pas de mise en cache des données de santé, HSTS
  derrière HTTPS.
- Les droits sont vérifiés côté serveur pour chaque action, quelle que soit la porte d'entrée.

Pour signaler une faille, écrire en privé aux mainteneurs plutôt que d'ouvrir un ticket public.

## Design

Voir [DESIGN.md](DESIGN.md).

## Licence

Toise est un logiciel libre, distribué sous licence [GNU Affero General Public License v3.0](LICENSE)
(AGPL-3.0). Vous pouvez l'utiliser, le modifier et le redistribuer. Si vous l'hébergez pour d'autres
personnes dans une version modifiée, vous devez leur donner accès au code source de cette version.

Ce logiciel est fourni sans garantie. Il ne constitue pas un dispositif médical et ne remplace pas l'avis
d'un professionnel de santé.
