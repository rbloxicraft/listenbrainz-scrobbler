// NAME: ListenBrainz Scrobbler
// AUTHOR: Custom for Spicetify
// DESCRIPTION: Scrobble Spotify playback directly to ListenBrainz (no Premium required)

(function ListenBrainzScrobbler() {
  const VERSION = "1.0.1";
  const DEFAULT_BASE_URL = "https://api.listenbrainz.org/1";
  const DEFAULT_TOKEN = "";

  const STORAGE_KEYS = {
    token: "lb_scrobbler_token",
    enabled: "lb_scrobbler_enabled",
    baseUrl: "lb_scrobbler_base_url",
    queue: "lb_scrobbler_queue",
    lastScrobble: "lb_scrobbler_last",
  };

  function getToken() {
    const stored = localStorage.getItem(STORAGE_KEYS.token);
    if (stored !== null && stored.trim() !== "") return stored.trim();
    return DEFAULT_TOKEN && DEFAULT_TOKEN.trim() !== "" ? DEFAULT_TOKEN.trim() : "";
  }

  function isEnabled() {
    const val = localStorage.getItem(STORAGE_KEYS.enabled);
    return val === null ? true : val === "true";
  }

  function getBaseUrl() {
    const stored = localStorage.getItem(STORAGE_KEYS.baseUrl);
    return (stored && stored.trim() ? stored.trim() : DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  function safeIsPlaying() {
    try {
      return Boolean(Spicetify.Player.isPlaying?.());
    } catch {
      return false;
    }
  }

  function safeGetProgress() {
    try {
      return Number(Spicetify.Player.getProgress?.() || 0);
    } catch {
      return 0;
    }
  }

  function safeGetDuration() {
    try {
      return Number(Spicetify.Player.getDuration?.() || 0);
    } catch {
      return 0;
    }
  }

  function loadQueue() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.queue);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveQueue(queue) {
    try {
      localStorage.setItem(STORAGE_KEYS.queue, JSON.stringify(queue.slice(-200)));
    } catch {}
  }

  function extractTrack(data) {
    const item = data?.item || data?.track;
    if (!item) return null;

    const uri = item.uri || "";
    const meta = item.metadata || {};

    if (
      !uri ||
      item.isAd ||
      meta.is_advertisement === "true" ||
      uri.startsWith("spotify:ad:") ||
      uri.startsWith("spotify:episode:") ||
      uri.startsWith("spotify:show:") ||
      (item.type && item.type !== "track" && item.type !== "local")
    ) {
      return null;
    }

    if (!uri.startsWith("spotify:track:") && !uri.startsWith("spotify:local:")) {
      return null;
    }

    const trackName = (item.name || meta.title || "").trim();
    let artists = [];
    if (Array.isArray(item.artists) && item.artists.length > 0) {
      artists = item.artists.map((a) => (a?.name || "").trim()).filter(Boolean);
    } else if (meta.artist_name) {
      artists = [String(meta.artist_name).trim()];
      for (let i = 1; i <= 10; i++) {
        const extra = meta[`artist_name:${i}`];
        if (extra) artists.push(String(extra).trim());
      }
    }

    const artistName = artists.join(", ");
    if (!trackName || !artistName) return null;

    const releaseName = (item.album?.name || meta.album_title || "").trim();
    const rawDuration =
      item.duration?.milliseconds ??
      (meta.duration ? Number(meta.duration) : 0) ??
      0;
    const durationMs = Number(rawDuration) || safeGetDuration() || 0;
    const trackNumber = Number(item.trackNumber ?? meta.track_number ?? 0) || undefined;
    const spotifyTrackId = uri.startsWith("spotify:track:") ? uri.split(":")[2] : null;
    const spotifyUrl = spotifyTrackId ? `https://open.spotify.com/track/${spotifyTrackId}` : undefined;

    const additionalInfo = {
      media_player: "Spotify",
      submission_client: "spicetify-listenbrainz-scrobbler",
      submission_client_version: VERSION,
      music_service: "spotify.com",
    };
    if (durationMs > 0) additionalInfo.duration_ms = Math.round(durationMs);
    if (trackNumber) additionalInfo.tracknumber = trackNumber;
    if (artists.length > 0) additionalInfo.artist_names = artists;
    if (spotifyUrl) {
      additionalInfo.origin_url = spotifyUrl;
      additionalInfo.spotify_id = spotifyUrl;
    }

    const trackMetadata = {
      artist_name: artistName,
      track_name: trackName,
      additional_info: additionalInfo,
    };
    if (releaseName) trackMetadata.release_name = releaseName;

    return {
      uri,
      trackName,
      artistName,
      releaseName,
      durationMs,
      trackMetadata,
    };
  }

  async function submitToListenBrainz(body) {
    const token = getToken();
    if (!token) return { ok: false, status: 0, error: "Token manquant" };

    const resp = await fetch(`${getBaseUrl()}/submit-listens`, {
      method: "POST",
      headers: {
        Authorization: `Token ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!resp.ok) {
      let text = "";
      try {
        text = await resp.text();
      } catch {}
      return { ok: false, status: resp.status, error: text || `HTTP ${resp.status}` };
    }
    return { ok: true, status: resp.status };
  }

  async function validateToken(token) {
    if (!token) return { valid: false, message: "Token vide" };
    const resp = await fetch(`${getBaseUrl()}/validate-token`, {
      headers: { Authorization: `Token ${token}` },
    });
    if (!resp.ok) return { valid: false, message: `HTTP ${resp.status}` };
    return await resp.json();
  }

  let flushing = false;
  async function flushQueue() {
    if (flushing || !isEnabled()) return;
    const queue = loadQueue();
    if (queue.length === 0) return;
    flushing = true;
    try {
      const res = await submitToListenBrainz({
        listen_type: "import",
        payload: queue,
      });
      if (res.ok) {
        saveQueue([]);
        console.info(`[ListenBrainz] ${queue.length} Ã©coute(s) en attente envoyÃ©e(s).`);
      }
    } catch (err) {
      console.warn("[ListenBrainz] Ã‰chec envoi file d'attente:", err);
    } finally {
      flushing = false;
    }
  }

  const state = {
    uri: null,
    track: null,
    startedAt: 0,
    playedMs: 0,
    lastTick: 0,
    lastProgressMs: 0,
    nowPlayingSent: false,
    scrobbled: false,
  };

  function resetState(track) {
    state.uri = track ? track.uri : null;
    state.track = track || null;
    state.startedAt = Date.now();
    state.playedMs = 0;
    state.lastTick = Date.now();
    state.lastProgressMs = safeGetProgress();
    state.nowPlayingSent = false;
    state.scrobbled = false;
  }

  function scrobbleThresholdMs(durationMs) {
    if (!durationMs || durationMs <= 0) return 30000;
    return Math.min(Math.floor(durationMs / 2), 240000);
  }

  async function sendPlayingNow(track) {
    if (!isEnabled() || !getToken() || !track) return;
    try {
      const res = await submitToListenBrainz({
        listen_type: "playing_now",
        payload: [{ track_metadata: track.trackMetadata }],
      });
      if (!res.ok) {
        console.warn("[ListenBrainz] playing_now refusÃ©:", res.status, res.error);
      }
    } catch (err) {
      console.warn("[ListenBrainz] Erreur rÃ©seau playing_now:", err);
    }
  }

  async function sendScrobble(track, listenedAtSec) {
    if (!isEnabled() || !getToken() || !track) return;
    const entry = {
      listened_at: listenedAtSec,
      track_metadata: track.trackMetadata,
    };
    try {
      const res = await submitToListenBrainz({
        listen_type: "single",
        payload: [entry],
      });
      if (res.ok) {
        localStorage.setItem(
          STORAGE_KEYS.lastScrobble,
          JSON.stringify({
            artist: track.artistName,
            track: track.trackName,
            at: new Date().toISOString(),
          })
        );
        console.info(`[ListenBrainz] ScrobblÃ©: ${track.artistName} - ${track.trackName}`);
        flushQueue();
      } else {
        console.warn("[ListenBrainz] Scrobble refusÃ©:", res.status, res.error);
        if (res.status >= 500 || res.status === 429 || res.status === 0) {
          const q = loadQueue();
          q.push(entry);
          saveQueue(q);
        }
      }
    } catch (err) {
      console.warn("[ListenBrainz] Erreur rÃ©seau scrobble, mise en file:", err);
      const q = loadQueue();
      q.push(entry);
      saveQueue(q);
    }
  }

  function handleTrackCheck() {
    try {
      const data = Spicetify.Player.data;
      const track = extractTrack(data);
      const playing = safeIsPlaying();
      const progressMs = safeGetProgress();
      const now = Date.now();

      if (!track) {
        resetState(null);
        return;
      }

      if (track.uri !== state.uri) {
        resetState(track);
        if (playing) {
          state.nowPlayingSent = true;
          sendPlayingNow(track);
        }
        return;
      }

      // Detect repeat of the same track after it was already scrobbled
      if (state.scrobbled && state.lastProgressMs > 30000 && progressMs < 5000) {
        resetState(track);
        if (playing) {
          state.nowPlayingSent = true;
          sendPlayingNow(track);
        }
        return;
      }

      if (playing) {
        if (!state.nowPlayingSent) {
          state.nowPlayingSent = true;
          sendPlayingNow(track);
        }
        const delta = Math.max(0, Math.min(now - state.lastTick, 5000));
        state.playedMs += delta;

        const minDurationOk = track.durationMs === 0 || track.durationMs >= 30000;
        const threshold = scrobbleThresholdMs(track.durationMs);
        if (!state.scrobbled && minDurationOk && state.playedMs >= threshold) {
          state.scrobbled = true;
          sendScrobble(track, Math.floor(state.startedAt / 1000));
        }
      }

      state.lastTick = now;
      state.lastProgressMs = progressMs;
    } catch (err) {
      console.warn("[ListenBrainz] Erreur handleTrackCheck:", err);
    }
  }

  function openSettingsModal() {
    const container = document.createElement("div");
    container.style.display = "flex";
    container.style.flexDirection = "column";
    container.style.gap = "12px";
    container.style.padding = "4px 0";

    let lastInfo = "Aucun scrobble enregistrÃ© pour l'instant.";
    try {
      const last = JSON.parse(localStorage.getItem(STORAGE_KEYS.lastScrobble) || "null");
      if (last) {
        lastInfo = `Dernier scrobble : ${last.artist} - ${last.track} (${new Date(last.at).toLocaleTimeString()})`;
      }
    } catch {}
    const queueCount = loadQueue().length;

    container.innerHTML = `
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
        <input id="lb-enabled" type="checkbox" ${isEnabled() ? "checked" : ""} />
        <span>Activer le scrobbling vers ListenBrainz</span>
      </label>
      <div style="display:flex;flex-direction:column;gap:4px;">
        <label for="lb-token" style="font-size:12px;opacity:0.8;">User Token ListenBrainz</label>
        <input id="lb-token" type="password" placeholder="Coller le token ListenBrainz"
          style="padding:8px;border-radius:4px;border:1px solid #555;background:#181818;color:#fff;" />
      </div>
      <div style="display:flex;gap:8px;">
        <button id="lb-save" class="main-buttons-button" style="padding:8px 14px;border-radius:20px;background:#1db954;color:#000;font-weight:700;border:none;cursor:pointer;">Enregistrer & Tester</button>
      </div>
      <div id="lb-status" style="font-size:12px;opacity:0.85;">${lastInfo}${queueCount ? ` | En attente : ${queueCount}` : ""}</div>
    `;

    const tokenInput = container.querySelector("#lb-token");
    tokenInput.value = getToken();

    const statusEl = container.querySelector("#lb-status");
    const enabledEl = container.querySelector("#lb-enabled");

    container.querySelector("#lb-save").addEventListener("click", async () => {
      const newToken = tokenInput.value.trim();
      localStorage.setItem(STORAGE_KEYS.enabled, enabledEl.checked ? "true" : "false");
      if (newToken) {
        localStorage.setItem(STORAGE_KEYS.token, newToken);
      }
      statusEl.textContent = "VÃ©rification du token...";
      try {
        const res = await validateToken(newToken || getToken());
        if (res.valid) {
          statusEl.textContent = `ConnectÃ© en tant que ${res.user_name} (scrobbling ${enabledEl.checked ? "activÃ©" : "dÃ©sactivÃ©"}).`;
          Spicetify.showNotification?.(`ListenBrainz : connectÃ© (${res.user_name})`);
          flushQueue();
        } else {
          statusEl.textContent = `Token invalide : ${res.message || "vÃ©rifie ton token"}`;
        }
      } catch (err) {
        statusEl.textContent = `Erreur rÃ©seau : ${err.message}`;
      }
    });

    Spicetify.PopupModal.display({
      title: "ListenBrainz Scrobbler",
      content: container,
      isLarge: false,
    });
  }

  function init() {
    if (
      typeof Spicetify === "undefined" ||
      !Spicetify.Player ||
      !Spicetify.Player.addEventListener
    ) {
      setTimeout(init, 500);
      return;
    }

    Spicetify.Player.addEventListener("songchange", handleTrackCheck);
    Spicetify.Player.addEventListener("onplaypause", handleTrackCheck);
    setInterval(handleTrackCheck, 1000);

    if (Spicetify.Menu?.Item) {
      new Spicetify.Menu.Item("ListenBrainz Scrobbler", false, openSettingsModal).register();
    }

    handleTrackCheck();
    flushQueue();
    console.info(`[ListenBrainz] Extension v${VERSION} chargÃ©e.`);
  }

  init();
})();