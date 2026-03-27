(function () {
  "use strict";

  const API_URL = "https://data-rosy.vercel.app/radio.json";
  const STORAGE_KEY = "islamic-radio-favorites";

  /** @type {{ id: number, name: string, url: string, img: string }[]} */
  let allRadios = [];
  /** @type {number | null} */
  let currentStationId = null;
  /** @type {'playing' | 'paused' | 'stopped'} */
  let playState = "stopped";

  const els = {
    stationsContainer: document.getElementById("stations-container"),
    favoritesContainer: document.getElementById("favorites-container"),
    searchInput: document.getElementById("search-stations"),
    audio: document.getElementById("radio-audio"),
    nowPlayingName: document.getElementById("now-playing-name"),
    playerPlay: document.getElementById("player-play"),
    playerPause: document.getElementById("player-pause"),
    playerStop: document.getElementById("player-stop"),
    toastCopy: document.getElementById("toast-copy"),
  };

  function getFavoriteIds() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(Number).filter((n) => !isNaN(n)) : [];
    } catch {
      return [];
    }
  }

  function setFavoriteIds(ids) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  }

  function isFavorite(id) {
    return getFavoriteIds().includes(id);
  }

  function toggleFavorite(id) {
    let ids = getFavoriteIds();
    if (ids.includes(id)) {
      ids = ids.filter((x) => x !== id);
    } else {
      ids.push(id);
    }
    setFavoriteIds(ids);
    renderFavorites();
    renderStations(document.getElementById("search-stations").value.trim());
  }

  function getStationById(id) {
    return allRadios.find((r) => r.id === id) || null;
  }

  function showToast(message) {
    if (!els.toastCopy) return;
    els.toastCopy.textContent = message;
    els.toastCopy.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => els.toastCopy.classList.remove("show"), 2200);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      showToast("تم نسخ الرابط");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        showToast("تم نسخ الرابط");
      } catch {
        showToast("تعذر النسخ");
      }
      document.body.removeChild(ta);
    }
  }

  async function shareStation(station) {
    const shareData = {
      title: station.name,
      text: "استمع إلى: " + station.name,
      url: window.location.href.split("#")[0] + "#station-" + station.id,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (e) {
        if (e && e.name !== "AbortError") {
          copyText(shareData.url);
        }
      }
    } else {
      copyText(shareData.url);
    }
  }

  function updatePlayingUI() {
    document.querySelectorAll(".station-card").forEach((card) => {
      const id = Number(card.dataset.stationId);
      const wave = card.querySelector(".sound-wave");
      const isCurrent = currentStationId === id;
      const playing = isCurrent && playState === "playing";
      card.classList.toggle("is-playing", isCurrent && playState !== "stopped");
      if (wave) wave.classList.toggle("active", playing);
    });

    const station = currentStationId ? getStationById(currentStationId) : null;
    if (els.nowPlayingName) {
      els.nowPlayingName.textContent = station
        ? station.name
        : "لم يتم اختيار محطة";
    }
  }

  function setAudioSource(station) {
    if (!station || !els.audio) return;
    els.audio.src = station.url;
  }

  function playStation(station) {
    if (!station) return;
    currentStationId = station.id;
    setAudioSource(station);
    els.audio
      .play()
      .then(() => {
        playState = "playing";
        updatePlayingUI();
        updatePlayerButtons();
      })
      .catch(() => {
        playState = "paused";
        updatePlayingUI();
        updatePlayerButtons();
      });
  }

  function pausePlayback() {
    if (!els.audio) return;
    els.audio.pause();
    playState = "paused";
    updatePlayingUI();
    updatePlayerButtons();
  }

  function stopPlayback() {
    if (!els.audio) return;
    els.audio.pause();
    els.audio.currentTime = 0;
    playState = "stopped";
    currentStationId = null;
    if (els.audio.src) {
      els.audio.removeAttribute("src");
      els.audio.load();
    }
    updatePlayingUI();
    updatePlayerButtons();
  }

  function updatePlayerButtons() {
    const hasStation = currentStationId != null;
    if (els.playerPlay)
      els.playerPlay.disabled = !hasStation || playState === "playing";
    if (els.playerPause) els.playerPause.disabled = !hasStation || playState !== "playing";
    if (els.playerStop) els.playerStop.disabled = !hasStation;
  }

  function createStationCard(station) {
    const fav = isFavorite(station.id);
    const isCurrent = currentStationId === station.id;
    const playing = isCurrent && playState === "playing";

    const col = document.createElement("div");
    col.className = "col-12 col-sm-6 col-lg-4 col-xl-3";
    col.innerHTML = `
      <div class="station-card ${isCurrent && playState !== "stopped" ? "is-playing" : ""}" data-station-id="${station.id}">
        <img class="station-card-img" src="${escapeAttr(station.img)}" alt="" loading="lazy" onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22400%22 height=%22140%22%3E%3Crect fill=%22%230d4a38%22 width=%22400%22 height=%22140%22/%3E%3C/svg%3E'">
        <div class="station-card-body">
          <div class="station-name">${escapeHtml(station.name)}</div>
          <div class="d-flex flex-wrap gap-2 mb-2 justify-content-center">
            <button type="button" class="btn btn-station btn-play" data-action="play" aria-label="تشغيل">▶ تشغيل</button>
            <button type="button" class="btn btn-station btn-pause" data-action="pause" aria-label="إيقاف مؤقت">⏸ إيقاف مؤقت</button>
            <button type="button" class="btn btn-station btn-stop" data-action="stop" aria-label="إيقاف">■ إيقاف</button>
          </div>
          <div class="d-flex flex-wrap gap-2 justify-content-center">
            <button type="button" class="btn btn-station btn-fav ${fav ? "btn-fav-active" : ""}" data-action="fav" aria-label="مفضلة">${fav ? "♥ في المفضلة" : "♥ إضافة للمفضلة"}</button>
            <button type="button" class="btn btn-station" data-action="share" aria-label="مشاركة">↗ مشاركة</button>
            <button type="button" class="btn btn-station" data-action="copy" aria-label="نسخ الرابط">⎘ نسخ الرابط</button>
          </div>
          <div class="sound-wave ${playing ? "active" : ""}" aria-hidden="true">
            <span></span><span></span><span></span><span></span><span></span>
          </div>
        </div>
      </div>
    `;

    const card = col.querySelector(".station-card");
    card.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const action = btn.dataset.action;
      if (action === "play") {
        playStation(station);
      } else if (action === "pause") {
        if (currentStationId === station.id) pausePlayback();
      } else if (action === "stop") {
        if (currentStationId === station.id) stopPlayback();
      } else if (action === "fav") {
        toggleFavorite(station.id);
      } else if (action === "share") {
        shareStation(station);
      } else if (action === "copy") {
        copyText(station.url);
      }
    });

    return col;
  }

  function escapeHtml(s) {
    const div = document.createElement("div");
    div.textContent = s;
    return div.innerHTML;
  }

  function escapeAttr(s) {
    return String(s).replace(/"/g, "&quot;");
  }

  function renderSkeletons(count) {
    if (!els.stationsContainer) return;
    els.stationsContainer.innerHTML = "";
    for (let i = 0; i < count; i++) {
      const col = document.createElement("div");
      col.className = "col-12 col-sm-6 col-lg-4 col-xl-3";
      col.innerHTML = `
        <div class="skeleton-card">
          <div class="skeleton-img skeleton-shimmer"></div>
          <div class="p-3">
            <div class="skeleton-line skeleton-shimmer"></div>
            <div class="skeleton-line short skeleton-shimmer"></div>
            <div class="skeleton-line skeleton-shimmer mt-3"></div>
          </div>
        </div>
      `;
      els.stationsContainer.appendChild(col);
    }
  }

  function filterRadios(query) {
    if (!query) return allRadios;
    const q = query.toLowerCase();
    return allRadios.filter((r) => r.name.toLowerCase().includes(q));
  }

  function renderStations(query) {
    if (!els.stationsContainer || !allRadios.length) return;
    const list = filterRadios(query);
    els.stationsContainer.innerHTML = "";
    if (!list.length) {
      els.stationsContainer.innerHTML =
        '<div class="col-12 text-center py-4 text-white-50">لا توجد محطات مطابقة للبحث</div>';
      return;
    }
    list.forEach((station) => {
      els.stationsContainer.appendChild(createStationCard(station));
    });
    updatePlayingUI();
  }

  function renderFavorites() {
    if (!els.favoritesContainer) return;
    const ids = getFavoriteIds();
    const list = ids.map((id) => getStationById(id)).filter(Boolean);
    els.favoritesContainer.innerHTML = "";
    if (!list.length) {
      els.favoritesContainer.innerHTML =
        '<div class="col-12 empty-favorites">لا توجد محطات في المفضلة بعد. اضغط «إضافة للمفضلة» على أي محطة.</div>';
      return;
    }
    list.forEach((station) => {
      els.favoritesContainer.appendChild(createStationCard(station));
    });
    updatePlayingUI();
  }

  function renderApiError() {
    if (!els.stationsContainer) return;
    els.stationsContainer.innerHTML =
      '<div class="col-12"><div class="api-error-box">حدث خطأ أثناء تحميل المحطات</div></div>';
  }

  async function loadRadios() {
    renderSkeletons(8);
    try {
      const res = await fetch(API_URL);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      if (!data || !Array.isArray(data.radios)) throw new Error("Invalid data");
      allRadios = data.radios;
      renderStations("");
      renderFavorites();
    } catch {
      renderApiError();
    }
  }

  function initPlayerControls() {
    if (els.playerPlay) {
      els.playerPlay.addEventListener("click", () => {
        const s = currentStationId ? getStationById(currentStationId) : null;
        if (!s) return;
        if (playState === "paused") {
          els.audio
            .play()
            .then(() => {
              playState = "playing";
              updatePlayingUI();
              updatePlayerButtons();
            })
            .catch(() => {});
        }
      });
    }
    if (els.playerPause) {
      els.playerPause.addEventListener("click", () => pausePlayback());
    }
    if (els.playerStop) {
      els.playerStop.addEventListener("click", () => stopPlayback());
    }
    if (els.audio) {
      els.audio.addEventListener("play", () => {
        playState = "playing";
        updatePlayingUI();
        updatePlayerButtons();
      });
      els.audio.addEventListener("pause", () => {
        if (els.audio.currentTime === 0 && !els.audio.src) return;
        if (currentStationId && els.audio.paused && playState !== "stopped") {
          playState = "paused";
          updatePlayingUI();
          updatePlayerButtons();
        }
      });
    }
  }

  function initSearch() {
    if (!els.searchInput) return;
    let t;
    els.searchInput.addEventListener("input", () => {
      clearTimeout(t);
      t = setTimeout(() => {
        renderStations(els.searchInput.value.trim());
      }, 200);
    });
  }

  function scrollToHash() {
    const hash = window.location.hash;
    const m = /^#station-(\d+)$/.exec(hash);
    if (m) {
      const id = Number(m[1]);
      const station = getStationById(id);
      if (station) {
        const el = document.querySelector(`.station-card[data-station-id="${id}"]`);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }

  function placeHeroStars() {
    const wrap = document.querySelector(".hero-stars");
    if (!wrap) return;
    for (let i = 0; i < 40; i++) {
      const star = document.createElement("span");
      star.className = "hero-star";
      star.style.left = Math.random() * 100 + "%";
      star.style.top = Math.random() * 55 + "%";
      star.style.animationDelay = Math.random() * 3 + "s";
      wrap.appendChild(star);
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    placeHeroStars();
    initPlayerControls();
    initSearch();
    updatePlayerButtons();
    loadRadios().then(() => {
      scrollToHash();
    });
    window.addEventListener("hashchange", scrollToHash);
  });
})();
