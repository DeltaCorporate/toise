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

```bash
cp .env.example .env.production   # renseigner APP_URL et NUXT_SESSION_PASSWORD
pnpm build
node --env-file=.env.production .output/server/index.mjs
```

Lancer la commande depuis la racine du projet (les migrations sont lues dans `server/db/migrations`,
ou dans `MIGRATIONS_PATH`). Servir en HTTPS : c'est requis pour l'installation de la PWA et pour les
cookies de session. Sauvegarder le carnet revient à copier `data/toise.db`.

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

## Journal du quotidien

L'onglet Quotidien sert aux premiers mois : tétées (sein, durée), biberons (quantité, lait infantile ou
maternel tiré), couches (urines, selles, aspect), sommeil (début, réveil, période en cours) et pleurs
(durée), avec les totaux du jour, l'heure de la dernière prise et la tendance sur 7 jours. Une nuit à
cheval sur deux jours est répartie entre les deux. Le mode d'alimentation (allaitement, biberon ou mixte) se règle sur la fiche
de l'enfant. Côté code : `shared/daily.ts` et `server/actions/daily.ts`.

## Parcours de santé et d'éveil

L'onglet Parcours propose, pour chaque enfant, les étapes recommandées en France de la naissance à 18 ans :
les 20 examens obligatoires, le calendrier vaccinal, les dépistages, le suivi dentaire, les repères
d'éveil et les conseils de prévention. Chaque étape a un état calculé selon l'âge (à faire, à rattraper,
fait, à venir) et cite sa source. Cocher une étape avec une date crée aussi l'entrée dans le carnet.

Le référentiel est du code, pas des données en base : `shared/pathway-data/` (un fichier par volet),
avec la logique d'état dans `shared/pathway.ts`. Il est daté (`PATHWAY_VERSION`) et doit être relu à
chaque nouveau calendrier vaccinal ou changement réglementaire. Les clés d'étapes sont stables : ne pas
les renommer, les coches des familles y sont rattachées.

Ce parcours est une aide à l'organisation. Il ne remplace pas l'avis du médecin qui suit l'enfant.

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

## Design

Voir [DESIGN.md](DESIGN.md).

## Licence

Toise est un logiciel libre, distribué sous licence [GNU Affero General Public License v3.0](LICENSE)
(AGPL-3.0). Vous pouvez l'utiliser, le modifier et le redistribuer. Si vous l'hébergez pour d'autres
personnes dans une version modifiée, vous devez leur donner accès au code source de cette version.

Ce logiciel est fourni sans garantie. Il ne constitue pas un dispositif médical et ne remplace pas l'avis
d'un professionnel de santé.
