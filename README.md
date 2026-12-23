# SafeTrip

SafeTrip est une application mobile de sécurité personnelle pour les trajets de tous les jours, à pied, à vélo ou en voiture. On choisit une destination et les proches qui ont le droit de suivre le trajet. Si quelque chose sort de l'ordinaire, l'application demande « Êtes-vous en sécurité ? ». Sans réponse au bout de 60 secondes, les proches reçoivent une alerte avec la dernière position. À l'arrivée, le partage s'arrête.

L'application fonctionne sur **Android**, dans **Expo Go** ou installée avec l'**APK**. Le serveur est déjà en ligne : pour essayer SafeTrip, il suffit d'installer l'application.

- [Essayer l'application](#essayer-lapplication)
- [Fonctionnalités](#fonctionnalités)
- [Architecture](#architecture)
- [Installer et lancer le frontend](#installer-et-lancer-le-frontend)
- [Installer et lancer le backend](#installer-et-lancer-le-backend)
- [Tests](#tests)
- [Sécurité](#sécurité)
- [Vidéos et présentations](#vidéos-et-présentations)

## Essayer l'application

**Avec l'APK** (Android 10 ou plus récent)

1. Téléchargez `SafeTrip.apk` depuis la page [Releases](https://github.com/DhiaaELH/SafeTrip/releases/latest).
2. Ouvrez le fichier sur le téléphone, puis autorisez l'installation depuis cette source.

**Avec Expo Go** : suivez [Installer et lancer le frontend](#installer-et-lancer-le-frontend). L'APK et Expo Go peuvent rester ensemble sur le même téléphone.

**Comptes de démonstration.** Sur l'écran de connexion, le bouton *Scénarios de test* remplit les identifiants. Le mot de passe est `SafeTrip2026` pour tous.

| Compte | Rôle |
|---|---|
| `amira@safetrip.test` | Voyageuse, avec un historique et des lieux favoris |
| `sana@safetrip.test` | Mère d'Amira, suit ses trajets. À ouvrir sur un deuxième téléphone |
| `yassine@safetrip.test` | Voyageur piloté par les scénarios de test |

L'espace **Urgence** s'ouvre sans compte.

## Fonctionnalités

**Trajets et suivi**
- Trajet vers une adresse, un favori ou un point sur la carte, avec itinéraire, distance et heure d'arrivée.
- Minuterie sans destination, et trajet de groupe où chacun voit qui est arrivé.
- Suivi en direct par les contacts qui ont accepté l'invitation, dans l'application ou par un lien web.

**Détection et alertes**
- Détour, arrêt prolongé, retard, vitesse anormale et choc.
- Question « Êtes-vous en sécurité ? » avant toute alerte : 60 secondes, ou 30 après un choc.
- Bouton SOS, avec 5 secondes pour annuler. Appel de la police en une touche.
- Code « Tout va bien », et code de contrainte : l'écran redevient normal, mais les proches restent alertés.

**Urgence, même sans compte et sans internet**
- 13 fiches de premiers secours illustrées, et un coach de massage cardiaque à 110 compressions par minute.
- Numéros d'urgence tunisiens, fiche médicale, constat d'accident en PDF.
- Hôpitaux, pharmacies et postes de police à proximité (avec internet).

**Application**
- Français, arabe (de droite à gauche) et anglais. Mode sombre et mode clair.
- Hors connexion, les positions sont gardées jusqu'à une heure, puis envoyées dans l'ordre.

**À valider ou à venir.** La commande vocale, le SOS par le bouton volume et le suivi en arrière-plan demandent l'APK et restent à valider sur plusieurs téléphones ([DEV_BUILD_FEATURES.md](DEV_BUILD_FEATURES.md)). Les notifications quand l'application est fermée ne sont pas encore développées.

## Architecture

```
Application (React Native, Expo)
      │  HTTPS, JSON
      ├──────────────► Relais Cloudflare ──┐   pour les réseaux qui bloquent le serveur
      └── en secours ──────────────────────┤
                                           ▼
                        Caddy ► Node.js + Express ► SQLite
                                           │
                 OpenStreetMap, Nominatim, OSRM, Overpass, Open-Meteo
```

| Dossier | Contenu |
|---|---|
| `app/` | Frontend : écrans (`src/app`), composants (`src/components`), logique (`src/lib`) |
| `server/` | Backend : API REST (62 points d'accès), règles métier, base SQLite (17 tables) |
| `relay/` | Relais Cloudflare Worker |

Le téléphone détecte les anomalies, car c'est lui qui a le GPS. Le serveur décide des alertes, car il reste allumé même si le téléphone s'éteint.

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

L'APK a été analysé avec MobSF, avant et après correction. Le rapport détaille chaque vulnérabilité et la solution choisie : [docs/securite](docs/securite).

- Mots de passe hachés avec scrypt. Seule l'empreinte des jetons de session est gardée dans la base.
- HTTPS obligatoire dans l'APK, jeton de session chiffré sur le téléphone.
- Un contact ne voit un trajet que s'il a accepté l'invitation, et seulement pendant ce trajet.

## Vidéos et présentations

| Vidéo | Regarder | Diapositives |
|---|---|---|
| 1. Vision, conception et business | [Vidéo 1](https://github.com/DhiaaELH/SafeTrip/releases/latest/download/SafeTrip_Video_1.mp4) | [PowerPoint](docs/presentations/SafeTrip_Presentation_1_Vision.pptx) |
| 2. Démonstration technique et exécution | [Vidéo 2](https://github.com/DhiaaELH/SafeTrip/releases/latest/download/SafeTrip_Video_2.mp4) | [PowerPoint](docs/presentations/SafeTrip_Presentation_2_Demonstration.pptx) |

## Équipe

Dhia Elhak Fkiri, Elaa Affes, Mohamed Oussema Chihi, Rana Ben Salem.

Carte : © les contributeurs d'[OpenStreetMap](https://www.openstreetmap.org/copyright).
