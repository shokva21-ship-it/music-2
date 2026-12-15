const playlists = [
    { id: "chill", name: "Chill Vibes", color: "#7c3aed" },
    { id: "workout", name: "Mashg'ulot", color: "#06b6d4" },
    { id: "night", name: "Tungi sayohat", color: "#ec4899" }
];

const tracks = [
    { id: "demo-1", title: "Midnight Horizon", artist: "Synth Wave Collective", playlistId: "night", duration: 95, liked: true, gradient: "linear-gradient(135deg, #7c3aed, #06b6d4)", icon: "fa-compact-disc", notes: [261.63, 329.63, 392.0, 493.88], url: null },
    { id: "demo-2", title: "Morning Breeze", artist: "Lo-Fi Studio", playlistId: "chill", duration: 84, liked: false, gradient: "linear-gradient(135deg, #06b6d4, #3b82f6)", icon: "fa-music", notes: [220.0, 261.63, 329.63, 392.0], url: null },
    { id: "demo-3", title: "Pulse Drive", artist: "Apex Beats", playlistId: "workout", duration: 110, liked: false, gradient: "linear-gradient(135deg, #ec4899, #7c3aed)", icon: "fa-bolt", notes: [196.0, 246.94, 293.66, 369.99], url: null }
];

let activeFilter = "all", searchQuery = "", currentTrackId = null;
let isPlaying = false, isShuffle = false, isRepeat = false;
let volume = 0.75, selectedColor = "#7c3aed", demoElapsed = 0;
let audioCtx = null, synthTimer = null, demoSimTimer = null;

const audio = new Audio();
audio.volume = volume;

const playlistNavList = document.getElementById("playlistNavList");
const tracksTableBody = document.getElementById("tracksTableBody");
const progressTrack = document.getElementById("progressTrack");
const progressFill = document.getElementById("progressFill");
const currentTimeLabel = document.getElementById("currentTimeLabel");
const totalTimeLabel = document.getElementById("totalTimeLabel");
const volumeSlider = document.getElementById("volumeSlider");
const muteBtn = document.getElementById("muteBtn");
const equalizer = document.getElementById("equalizer");
const playPauseBtn = document.getElementById("playPauseBtn");
const dropzone = document.getElementById("dropzone");
const audioFileInput = document.getElementById("audioFileInput");
const playlistModal = document.getElementById("playlistModal");
const playlistForm = document.getElementById("playlistForm");
const playlistNameInput = document.getElementById("playlistNameInput");

const fmt = (sec) => {
    const s = Math.max(0, Math.floor(sec || 0));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

const stopSynth = () => { clearInterval(synthTimer); clearInterval(demoSimTimer); };

function updateStats() {
    document.getElementById("statTracks").textContent = tracks.length;
    document.getElementById("statPlaylists").textContent = playlists.length;
    const total = tracks.reduce((sum, t) => sum + (t.duration || 0), 0);
    document.getElementById("statDuration").textContent = `${Math.max(1, Math.round(total / 60))}m`;
}

function renderPlaylists() {
    playlistNavList.innerHTML = playlists.map(pl => `
        <li class="nav-item ${activeFilter === pl.id ? "active" : ""}" data-playlist="${pl.id}">
            <span class="playlist-dot" style="background:${pl.color};"></span>
            <span>${pl.name}</span>
        </li>`).join("");
}

function getFilteredTracks() {
    const q = searchQuery.trim().toLowerCase();
    return tracks.filter(t => {
        const okFilter = activeFilter === "all" || (activeFilter === "favorites" ? t.liked : t.playlistId === activeFilter);
        const pl = playlists.find(p => p.id === t.playlistId);
        const okSearch = !q || [t.title, t.artist, pl?.name].some(v => v?.toLowerCase().includes(q));
        return okFilter && okSearch;
    });
}

function renderTracks() {
    const list = getFilteredTracks();
    const pl = playlists.find(p => p.id === activeFilter);
    document.getElementById("tableSectionTitle").textContent = activeFilter === "favorites" ? "Sevimli qo'shiqlar" : pl ? pl.name : "Barcha treklar";
    document.getElementById("trackCountPill").innerHTML = `<i class="fa-solid fa-sliders"></i> ${list.length} ta trek`;

    if (!list.length) {
        tracksTableBody.innerHTML = `<tr><td colspan="5" class="empty-row">Hech qanday qo'shiq topilmadi. Yangi audio fayl yuklang!</td></tr>`;
        return;
    }

    tracksTableBody.innerHTML = list.map((t, i) => {
        const active = t.id === currentTrackId;
        const opts = playlists.map(p => `<option value="${p.id}" ${p.id === t.playlistId ? "selected" : ""}>${p.name}</option>`).join("");
        return `
        <tr class="${active ? "playing" : ""}" data-id="${t.id}">
            <td>${active && isPlaying ? '<i class="fa-solid fa-volume-high playing-icon"></i>' : i + 1}</td>
            <td>
                <div class="track-cell">
                    <div class="track-cover" style="background:${t.gradient};"><i class="fa-solid ${t.icon}"></i></div>
                    <div><div class="track-name">${t.title}</div><div class="track-artist">${t.artist}</div></div>
                </div>
            </td>
            <td onclick="event.stopPropagation()"><select class="playlist-select" data-track-id="${t.id}">${opts}</select></td>
            <td>${fmt(t.duration)}</td>
            <td onclick="event.stopPropagation()">
                <button class="icon-btn ${t.liked ? "liked" : ""}" data-like-id="${t.id}" title="Sevimli"><i class="${t.liked ? "fa-solid" : "fa-regular"} fa-heart"></i></button>
                <button class="icon-btn" data-delete-id="${t.id}" title="O'chirish"><i class="fa-solid fa-trash"></i></button>
            </td>
        </tr>`;
    }).join("");
}

function updatePlayerUI() {
    playPauseBtn.innerHTML = `<i class="fa-solid fa-${isPlaying ? "pause" : "play"}"></i>`;
    equalizer.classList.toggle("paused", !isPlaying);
    renderTracks();
}

function startDemoSynth(track) {
    stopSynth();
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();

    let step = 0;
    const tick = () => {
        if (!isPlaying) return;
        const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(track.notes[step++ % track.notes.length], audioCtx.currentTime);
        gain.gain.setValueAtTime(0.001, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.01, volume * 0.12), audioCtx.currentTime + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.7);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(); osc.stop(audioCtx.currentTime + 0.75);
    };

    tick();
    synthTimer = setInterval(tick, 750);
    demoSimTimer = setInterval(() => {
        if (!isPlaying) return;
        if ((demoElapsed += 0.25) >= track.duration) return handleTrackEnd();
        currentTimeLabel.textContent = fmt(demoElapsed);
        progressFill.style.width = `${(demoElapsed / track.duration) * 100}%`;
    }, 250);
}

function playTrackById(id) {
    const track = tracks.find(t => t.id === id);
    if (!track) return;

    const same = currentTrackId === id;
    currentTrackId = id;
    document.getElementById("playerTitle").textContent = track.title;
    document.getElementById("playerArtist").textContent = track.artist;
    const cover = document.getElementById("playerCover");
    cover.style.background = track.gradient;
    cover.innerHTML = `<i class="fa-solid ${track.icon}"></i>`;
    totalTimeLabel.textContent = fmt(track.duration);

    if (track.url) {
        stopSynth();
        if (!same) audio.src = track.url;
        audio.play();
    } else {
        audio.pause();
        if (!same) demoElapsed = 0;
        startDemoSynth(track);
    }
    isPlaying = true;
    updatePlayerUI();
}

function togglePlayPause() {
    if (!currentTrackId && tracks.length) return playTrackById(tracks[0].id);
    const track = tracks.find(t => t.id === currentTrackId);
    if (!track) return;
    isPlaying = !isPlaying;
    track.url ? (isPlaying ? audio.play() : audio.pause()) : (isPlaying ? startDemoSynth(track) : stopSynth());
    updatePlayerUI();
}

function stepTrack(dir) {
    if (!tracks.length) return;
    if (isShuffle && dir === 1) return playTrackById(tracks[Math.floor(Math.random() * tracks.length)].id);
    const i = tracks.findIndex(t => t.id === currentTrackId);
    playTrackById(tracks[(i + dir + tracks.length) % tracks.length].id);
}

function handleTrackEnd() {
    if (isRepeat && currentTrackId) { demoElapsed = 0; audio.currentTime = 0; return playTrackById(currentTrackId); }
    stepTrack(1);
}

function handleFilesUpload(files) {
    [...files].filter(f => f.type.startsWith("audio/")).forEach(file => {
        const url = URL.createObjectURL(file);
        const temp = new Audio(url);
        temp.onloadedmetadata = () => {
            tracks.unshift({
                id: `upload-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
                title: file.name.replace(/\.[^/.]+$/, ""),
                artist: "Mahalliy audio fayl",
                playlistId: playlists[0]?.id || "chill",
                duration: temp.duration || 0,
                liked: false,
                gradient: "linear-gradient(135deg, #10b981, #06b6d4)",
                icon: "fa-file-audio",
                notes: [],
                url
            });
            updateStats(); renderTracks();
        };
    });
}

tracksTableBody.onclick = (e) => {
    const like = e.target.closest("[data-like-id]");
    const del = e.target.closest("[data-delete-id]");
    const row = e.target.closest("tr[data-id]");
    if (like) { const t = tracks.find(x => x.id === like.dataset.likeId); if (t) { t.liked = !t.liked; renderTracks(); } }
    else if (del) {
        const id = del.dataset.deleteId, i = tracks.findIndex(x => x.id === id);
        if (i !== -1) {
            if (currentTrackId === id) { audio.pause(); stopSynth(); isPlaying = false; currentTrackId = null; updatePlayerUI(); }
            tracks.splice(i, 1); updateStats(); renderTracks();
        }
    } else if (row && !e.target.closest("select")) playTrackById(row.dataset.id);
};

tracksTableBody.onchange = (e) => {
    if (e.target.matches(".playlist-select")) {
        const t = tracks.find(x => x.id === e.target.dataset.trackId);
        if (t) { t.playlistId = e.target.value; renderTracks(); }
    }
};

playlistNavList.onclick = (e) => {
    const item = e.target.closest(".nav-item");
    if (!item) return;
    activeFilter = item.dataset.playlist;
    document.querySelectorAll("#mainNav .nav-item").forEach(el => el.classList.remove("active"));
    renderPlaylists(); renderTracks();
};

document.querySelectorAll("#mainNav .nav-item").forEach(item => {
    item.onclick = () => {
        document.querySelectorAll("#mainNav .nav-item").forEach(el => el.classList.remove("active"));
        item.classList.add("active");
        activeFilter = item.dataset.filter;
        renderPlaylists(); renderTracks();
    };
});

audio.ontimeupdate = () => {
    if (!audio.duration) return;
    currentTimeLabel.textContent = fmt(audio.currentTime);
    progressFill.style.width = `${(audio.currentTime / audio.duration) * 100}%`;
};
audio.onended = handleTrackEnd;

progressTrack.onclick = (e) => {
    const t = tracks.find(x => x.id === currentTrackId);
    if (!t) return;
    const r = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    if (t.url && audio.duration) audio.currentTime = ratio * audio.duration;
    else { demoElapsed = ratio * t.duration; currentTimeLabel.textContent = fmt(demoElapsed); progressFill.style.width = `${ratio * 100}%`; }
};

playPauseBtn.onclick = togglePlayPause;
document.getElementById("nextBtn").onclick = () => stepTrack(1);
document.getElementById("prevBtn").onclick = () => stepTrack(-1);
document.getElementById("shuffleBtn").onclick = (e) => e.currentTarget.classList.toggle("active-control", isShuffle = !isShuffle);
document.getElementById("repeatBtn").onclick = (e) => e.currentTarget.classList.toggle("active-control", isRepeat = !isRepeat);

const setVolume = (val) => {
    volume = val / 100;
    audio.volume = volume;
    muteBtn.innerHTML = `<i class="fa-solid fa-volume-${volume === 0 ? "xmark" : "high"}"></i>`;
};
volumeSlider.oninput = (e) => setVolume(Number(e.target.value));
muteBtn.onclick = () => {
    volumeSlider.value = volume > 0 ? ((volumeSlider.dataset.prev = volumeSlider.value), 0) : (volumeSlider.dataset.prev || 75);
    setVolume(Number(volumeSlider.value));
};

document.getElementById("searchInput").oninput = (e) => { searchQuery = e.target.value; renderTracks(); };

document.getElementById("uploadTriggerBtn").onclick = document.getElementById("dropzoneSelectBtn").onclick = () => audioFileInput.click();
audioFileInput.onchange = (e) => handleFilesUpload(e.target.files);
dropzone.ondragover = (e) => { e.preventDefault(); dropzone.classList.add("dragover"); };
dropzone.ondragleave = () => dropzone.classList.remove("dragover");
dropzone.ondrop = (e) => { e.preventDefault(); dropzone.classList.remove("dragover"); handleFilesUpload(e.dataTransfer.files); };

const toggleModal = (open) => {
    playlistModal.classList.toggle("open", open);
    open ? playlistNameInput.focus() : playlistForm.reset();
};
document.getElementById("openPlaylistModalBtn").onclick = document.getElementById("sidebarAddPlaylistBtn").onclick = () => toggleModal(true);
document.getElementById("closeModalBtn").onclick = document.getElementById("cancelModalBtn").onclick = () => toggleModal(false);

document.querySelectorAll(".color-swatch").forEach(sw => sw.onclick = () => {
    document.querySelectorAll(".color-swatch").forEach(s => s.classList.remove("selected"));
    sw.classList.add("selected");
    selectedColor = sw.dataset.color;
});

playlistForm.onsubmit = (e) => {
    e.preventDefault();
    const name = playlistNameInput.value.trim();
    if (!name) return;
    playlists.push({ id: `pl-${Date.now()}`, name, color: selectedColor });
    updateStats(); renderPlaylists(); renderTracks(); toggleModal(false);
};

renderPlaylists(); renderTracks(); updateStats();