# ListenBrainz Scrobbler for Spicetify

[English](README.md) · **Français**

Retrouvez dans [ListenBrainz](https://listenbrainz.org/) les titres que vous écoutez sur Spotify depuis votre ordinateur. Un compte Spotify gratuit suffit.

## Installation

1. Installez [Spicetify](https://spicetify.app/) pour Spotify sur ordinateur.
2. Enregistrez le fichier brut [listenbrainz-scrobbler.js](listenbrainz-scrobbler.js) dans le dossier `Extensions` de Spicetify.
3. Exécutez les commandes suivantes dans un terminal.

```sh
spicetify config extensions listenbrainz-scrobbler.js
spicetify apply
```

| OS | Extensions |
| --- | --- |
| Windows | `%APPDATA%\spicetify\Extensions` |
| Linux / macOS | `~/.config/spicetify/Extensions` |

## Vérifier la première écoute

1. Copiez votre **Music Player Token** dans les [paramètres ListenBrainz](https://listenbrainz.org/settings/).
2. Dans le menu Spotify, ouvrez **ListenBrainz Scrobbler**, collez le jeton et cliquez sur **Enregistrer & Tester**.
3. Lancez un morceau de trois minutes. Il doit apparaître immédiatement en lecture, puis rejoindre votre historique après 90 secondes d’écoute.

## Quand une écoute est-elle comptée ?

Les titres de moins de 30 secondes, les publicités et les podcasts sont ignorés. Pour les autres titres, l’écoute est enregistrée à mi-parcours ou au bout de quatre minutes, au premier seuil atteint. Si la durée est inconnue, le délai est de 30 secondes. L’extension détecte les répétitions et conserve les envois en échec pour les réessayer plus tard.

Le jeton est conservé dans le `localStorage` de Spotify. Par défaut, l’extension contacte `api.listenbrainz.org`. Si vous modifiez `lb_scrobbler_base_url`, choisissez uniquement un serveur auquel vous confieriez votre jeton.
