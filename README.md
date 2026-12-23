<p align="center"><img src="docs/images/banniere.webp" alt="SafeTrip : le mouvement reste libre, la sécurité reste présente. À droite, le suivi en direct sur le téléphone de la voyageuse et sur celui de sa mère." width="100%"></p>

**SafeTrip** est une application mobile de sécurité personnelle pour les trajets de tous les jours, à pied, à vélo ou en voiture. On choisit une destination et les proches qui ont le droit de suivre le trajet. Si quelque chose sort de l'ordinaire, l'application pose une question avant d'alerter. À l'arrivée, le partage s'arrête.

<p align="center"><b><a href="https://github.com/DhiaaELH/SafeTrip/releases/latest/download/SafeTrip.apk">Télécharger l'APK</a></b> &nbsp;ou&nbsp; <b><a href="#essayer-lapplication">ouvrir dans Expo Go</a></b></p>

<p align="center">
  <a href="#essayer-lapplication">Essayer</a> &nbsp;·&nbsp;
  <a href="#fonctionnalités">Fonctionnalités</a> &nbsp;·&nbsp;
  <a href="#architecture">Architecture</a> &nbsp;·&nbsp;
  <a href="#installer-et-lancer-le-frontend">Frontend</a> &nbsp;·&nbsp;
  <a href="#installer-et-lancer-le-backend">Backend</a> &nbsp;·&nbsp;
  <a href="#tests">Tests</a> &nbsp;·&nbsp;
  <a href="#sécurité">Sécurité</a>
</p>

## Une alerte, vue des deux côtés

Amira s'écarte de son itinéraire. Son téléphone lui demande si elle est en sécurité. Sans réponse au bout de 60 secondes, le serveur prévient Sana, sa mère, avec la dernière position.

<p align="center"><img src="docs/images/alerte.gif" alt="Animation : à gauche le téléphone d'Amira, à droite celui de Sana. Amira quitte l'itinéraire, le compte à rebours s'écoule, puis l'alerte arrive chez Sana." width="100%"></p>

<p align="center"><sub>Vrais écrans de l'application, deux comptes reliés au même serveur. Trajet et compte à rebours accélérés.</sub></p>

## Essayer l'application

Le serveur est déjà en ligne : il suffit d'ouvrir l'application, d'une façon ou de l'autre.

<p align="center"><img src="docs/images/essayer.webp" alt="Deux QR codes : à gauche pour télécharger l'APK, à droite pour ouvrir l'application dans Expo Go." width="100%"></p>

| | Installer l'APK | Ouvrir dans Expo Go |
|---|---|---|
| **1** | [Téléchargez `SafeTrip.apk`](https://github.com/DhiaaELH/SafeTrip/releases/latest/download/SafeTrip.apk), ou scannez le premier QR code | Installez [Expo Go](https://play.google.com/store/apps/details?id=host.exp.exponent) |
| **2** | Ouvrez le fichier et autorisez l'installation | Touchez *Scan QR code*, puis scannez le second QR code |

Les deux peuvent rester ensemble sur le même téléphone. Toutes les versions sont dans [Releases](https://github.com/DhiaaELH/SafeTrip/releases). On peut aussi [lancer le projet](#installer-et-lancer-le-frontend) ou [créer l'APK](#créer-lapk) à partir du code.

**Comptes de démonstration.** Sur l'écran de connexion, le bouton *Scénarios de test* remplit les identifiants. Le mot de passe est `SafeTrip2026` pour tous.

| Compte | Rôle |
|---|---|
| `amira@safetrip.test` | Voyageuse, avec un historique et des lieux favoris |
| `sana@safetrip.test` | Mère d'Amira, suit ses trajets. À ouvrir sur un deuxième téléphone |
| `yassine@safetrip.test` | Voyageur piloté par les scénarios de test |

## Fonctionnalités

### Trajets et suivi

<p align="center"><img src="docs/images/trajet.webp" alt="Quatre écrans : l'accueil, le réglage du trajet, le suivi en direct, et la vue du proche." width="100%"></p>

- Trajet vers une adresse, un favori ou un point sur la carte, avec itinéraire, distance et heure d'arrivée.
- Suivi en direct par les contacts qui ont accepté l'invitation, dans l'application ou par un lien web.
- Minuterie sans destination, et trajet de groupe où chacun voit qui est arrivé.
- Hors connexion, les positions sont gardées jusqu'à une heure, puis envoyées dans l'ordre.

### Détection et alertes

- Détour, arrêt prolongé, retard, vitesse anormale et choc.
- « Êtes-vous en sécurité ? » avant toute alerte : 60 secondes pour répondre, 30 après un choc.
- Bouton SOS, avec 5 secondes pour annuler. Appel de la police en une touche.
- Code « Tout va bien », et code de contrainte : l'écran redevient normal, mais les proches restent alertés.

### Urgence, même sans compte

<p align="center"><img src="docs/images/urgence.webp" alt="Quatre écrans : le bouton Urgence de la page de connexion, les fiches de premiers secours, une étape illustrée, et le coach de massage cardiaque." width="100%"></p>

- 13 fiches de premiers secours illustrées, et un coach de massage cardiaque à 110 compressions par minute, sans internet.
- Numéros d'urgence tunisiens, fiche médicale, constat d'accident en PDF.
- Hôpitaux, pharmacies et postes de police à proximité (avec internet).

### Une application pour tous

<p align="center"><img src="docs/images/application.webp" alt="Quatre écrans : le bouclier de protection, l'application en arabe, le mode clair, et l'historique d'un trajet." width="100%"></p>

- Français, arabe (de droite à gauche) et anglais. Mode sombre et mode clair.
- Un bouclier qui passe du bois à l'acier, puis au soleil, quand le compte est mieux protégé.
- Un historique de chaque trajet, avec ses vérifications, ses alertes et un journal à partager.

### Feuille de route

| État | Fonctions |
|---|---|
| Développé pour l'APK, en cours de validation | Commande vocale, SOS par le bouton volume, suivi en arrière-plan ([détails](DEV_BUILD_FEATURES.md)) |
| Prochaine étape | Notifications quand l'application est fermée, réglage des seuils sur le terrain, Play Store et iPhone |

## Architecture

<p align="center"><img src="docs/images/architecture.webp" alt="Schéma : l'application passe par un relais Cloudflare ou directement par Caddy, puis Express, SQLite et les fichiers. Le serveur interroge OpenStreetMap, Nominatim, OSRM, Overpass et Open-Meteo." width="100%"></p>

Le téléphone détecte les anomalies, car c'est lui qui a le GPS. Le serveur décide des alertes, car il reste allumé même si le téléphone s'éteint. L'application passe par un relais Cloudflare, utile sur les réseaux qui bloquent l'adresse du serveur, et s'y connecte directement si le relais tombe.

| Dossier | Contenu | Technologies |
|---|---|---|
| [`app/`](app) | Frontend : écrans (`src/app`), composants (`src/components`), logique (`src/lib`) | React Native, Expo, Expo Router, Leaflet |
| [`server/`](server) | Backend : API REST (62 points d'accès), règles métier, base de 17 tables | Node.js, Express, SQLite |
| [`relay/`](relay) | Relais entre l'application et le serveur | Cloudflare Workers |

## Installer et lancer le frontend

Il faut [Node.js](https://nodejs.org) 22.13 ou plus récent, et **Expo Go** installé depuis le Play Store.

```bash
git clone https://github.com/DhiaaELH/SafeTrip.git
cd SafeTrip/app
npm install
npx expo start
```

Un QR code s'affiche dans le terminal. Avec le téléphone sur le **même Wi-Fi** que l'ordinateur, ouvrez Expo Go, touchez *Scan QR code* et scannez-le.

Si la connexion échoue (réseaux différents, Wi-Fi d'école ou d'entreprise), relancez avec `npx expo start --tunnel`. Autorisez la **position** et les **notifications** quand l'application le demande.

L'application parle au serveur en ligne. Rien d'autre n'est à configurer.

### Créer l'APK

Il faut le JDK 17 et le SDK Android (variable `ANDROID_HOME`).

```bash
cd app
npx expo prebuild --platform android --clean
cd android
./gradlew assembleRelease          # sous Windows : .\gradlew.bat assembleRelease
```

L'APK se trouve dans `app/android/app/build/outputs/apk/release/`. Sans clé de signature, il est signé avec la clé de débogage, ce qui suffit pour un essai. Pour utiliser votre clé, ajoutez ces lignes dans `~/.gradle/gradle.properties`, jamais dans le dépôt :

```properties
SAFETRIP_KEYSTORE=/chemin/vers/la/cle.jks
SAFETRIP_KEYSTORE_PASSWORD=...
SAFETRIP_KEY_ALIAS=safetrip
SAFETRIP_KEY_PASSWORD=...
```

## Installer et lancer le backend

Il faut seulement Node.js 22.13 ou plus récent : SQLite est inclus dans Node.

```bash
cd SafeTrip/server
npm install
npm start
```

Le serveur écoute sur le port 3000 et crée sa base dans `server/data/`. Pour vérifier :

```bash
curl http://localhost:3000/health
# {"ok":true,"time":1798005494993}
```

**Utiliser ce serveur avec l'application.** Remplacez `192.168.1.20` par l'adresse IP de votre ordinateur.

```bash
# terminal 1, dossier server
HOST=0.0.0.0 PUBLIC_URL=http://192.168.1.20:3000 ENABLE_TEST_SCENARIOS=1 npm start

# terminal 2, dossier app
EXPO_PUBLIC_API_URL=http://192.168.1.20:3000 npx expo start
```

Sous Windows (PowerShell), on définit d'abord les variables : `$env:HOST="0.0.0.0"; $env:PUBLIC_URL="http://192.168.1.20:3000"; npm start`.

Pour créer les comptes de démonstration dans cette base locale : `node src/demo.js reset`, dans le dossier `server`.

| Variable | Rôle | Par défaut |
|---|---|---|
| `PORT`, `HOST` | Port et adresse d'écoute | `3000`, `127.0.0.1` |
| `DATA_DIR` | Dossier de la base et des fichiers | `server/data` |
| `PUBLIC_URL` | Adresse utilisée dans les liens de suivi | `http://localhost:3000` |
| `ENABLE_TEST_SCENARIOS` | `1` active les scénarios de test | désactivé |
| `RELAY_KEY` | Secret partagé avec le relais Cloudflare | vide |

En ligne, le même code tourne comme un service systemd sur un serveur Ubuntu, derrière Caddy pour le HTTPS. Voir [server/README.md](server/README.md).

## Tests

```bash
cd app && npm test       # 16 tests : détecteur d'anomalies, calculs de distance, liens
cd server && npm test    # 23 tests : comptes, consentement, alertes, SOS, contrainte, fichiers, migration
```

Les tests du serveur démarrent un vrai serveur sur une base temporaire.

## Sécurité

- **Consentement.** Un contact ne voit un trajet que s'il a accepté l'invitation, et seulement pendant ce trajet.
- **Comptes.** Mots de passe hachés avec scrypt. La base ne garde que l'empreinte des jetons de session, qui expirent au bout de 90 jours.
- **Application.** HTTPS obligatoire dans l'APK, jeton de session chiffré sur le téléphone, aucun composant ouvert aux autres applications.
- **Analyse MobSF.** Les quatre vulnérabilités élevées relevées par l'outil ont été corrigées : clé de signature, certificat, version minimale d'Android et mode de chiffrement d'une bibliothèque.

## Équipe

Dhia Elhak Fkiri, Elaa Affes, Mohamed Oussema Chihi et Rana Ben Salem.

<sub>Carte : © les contributeurs d'<a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>.</sub>
