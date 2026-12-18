# ListenBrainz Scrobbler pour Spicetify

Scrobble ta lecture Spotify directement vers [ListenBrainz](https://listenbrainz.org) — aucun compte Premium requis.

## Fonctionnalités

- Envoie `playing_now` au lancement d'un titre, puis un scrobble une fois le seuil atteint (50 % du titre, ou 30 s pour les titres courts, plafonné à 4 min)
- Ignore les pubs, podcasts et episodes
- File d'attente locale : les scrobbles envoyés en cas d'erreur réseau ou de serveur indisponible sont renvoyés plus tard (`import`)
- Détecte la répétition d'un même titre
- Menu dans la barre latérale Spicetify pour configurer le token, activer/désactiver et tester la connexion

## Installation

1. Copie `listenbrainz-scrobbler.js` dans ton dossier d'extensions Spicetify :
   - Windows : `%APPDATA%\spicetify\Extensions`
   - Linux/macOS : `~/.config/spicetify/Extensions`
2. Active l'extension :

   ```bash
   spicetify config extensions listenbrainz-scrobbler.js
   spicetify apply
   ```

## Configuration

1. Crée un token utilisateur sur [listenbrainz.org/settings](https://listenbrainz.org/settings) (section *Music Player Token*).
2. Dans Spotify, ouvre le menu **ListenBrainz Scrobbler** (barre latérale), colle le token puis clique sur **Enregistrer & Tester**.

Le token est stocké dans le `localStorage` de Spotify et n'est jamais envoyé ailleurs que vers `api.listenbrainz.org`.

## Développement

Pour pointer vers une autre instance, définis `lb_scrobbler_base_url` dans le `localStorage`, ou modifie `DEFAULT_BASE_URL` en haut du fichier.
