# ListenBrainz Scrobbler for Spicetify

**English** · [Français](README.fr.md)

Keep a [ListenBrainz](https://listenbrainz.org/) history of the songs you play in Spotify for desktop. Works with a free Spotify account.

## Installation

1. Set up [Spicetify](https://spicetify.app/) for the Spotify desktop app.
2. Save the raw [listenbrainz-scrobbler.js](listenbrainz-scrobbler.js) file in your Spicetify `Extensions` folder.
3. Run these commands in a terminal.

```sh
spicetify config extensions listenbrainz-scrobbler.js
spicetify apply
```

| OS | Extensions |
| --- | --- |
| Windows | `%APPDATA%\spicetify\Extensions` |
| Linux / macOS | `~/.config/spicetify/Extensions` |

## Record your first listen

1. Copy your **Music Player Token** from [ListenBrainz settings](https://listenbrainz.org/settings/).
2. Open **ListenBrainz Scrobbler** in the Spotify menu. Paste the token and select **Enregistrer & Tester** (Save & Test).
3. Play a three-minute song. It should appear as *playing now* immediately and enter your history after 90 seconds of playback.

## What counts as a listen?

Tracks under 30 seconds, ads and podcasts are skipped. Longer tracks count halfway through or after four minutes, whichever comes first. If the duration is unknown, the extension waits 30 seconds. It detects repeats and queues failed submissions locally for retry.

Spotify stores the token in `localStorage`. The default destination is `api.listenbrainz.org`. Only change `lb_scrobbler_base_url` to a server you trust with your token.
