(function () {
  const DATA = window.LFA_WALK_DATA;
  const { stops, route, osm, timeline } = DATA;

  let activeIdx = 0;
  let activeEraFilter = 'all';
  let activeBaseLayer = 'plan';
  let isPlaying = false;
  let playTimer = null;

  // --- Utilities ---
  function bearingToCompass(deg) {
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return dirs[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
  }

  function makeFovPolygon(lat, lon, bearingDeg, fovDeg, radiusMeters) {
    const pts = [[lat, lon]];
    const steps = 14;
    const start = bearingDeg - fovDeg / 2;
    const dLatM = 110540;
    const dLonM = 111320 * Math.cos((lat * Math.PI) / 180);
    for (let i = 0; i <= steps; i++) {
      const a = ((start + (fovDeg * i) / steps) * Math.PI) / 180;
      const dN = Math.cos(a) * radiusMeters;
      const dE = Math.sin(a) * radiusMeters;
      pts.push([lat + dN / dLatM, lon + dE / dLonM]);
    }
    pts.push([lat, lon]);
    return pts;
  }

  function eraBadgeClass(era) {
    if (era === 'new') return 'era-new';
    if (era === 'mix') return 'era-mix';
    return 'era-classic';
  }

  // --- Init Stats ---
  document.getElementById('statStops').textContent = stops.length;
  document.getElementById('statDist').textContent = `${DATA.totalMiles.toFixed(2)} mi`;
  document.getElementById('statTime').textContent = `~${DATA.estMinutes} min`;

  // --- Init Leaflet Map ---
  const map = L.map('map', {
    zoomControl: true,
    scrollWheelZoom: true,
    maxZoom: 20,
    minZoom: 15,
  }).setView(DATA.campusCenter, 17);

  map.zoomControl.setPosition('bottomright');

  const tileLayers = {
    plan: L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 20,
      subdomains: 'abcd',
      attribution: '&copy; OpenStreetMap &copy; CARTO',
    }),
    satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19,
      attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics',
    }),
    street: L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      maxZoom: 20,
      subdomains: 'abcd',
      attribution: '&copy; OpenStreetMap &copy; CARTO',
    }),
  };
  tileLayers.plan.addTo(map);

  // Grounds layer (fields, tennis courts, formal gardens, fountain)
  const groundsStyle = (f) => {
    const k = f.properties.kind;
    if (k === 'turf') return { color: '#1b6d49', weight: 1.5, fillColor: '#2ea86f', fillOpacity: 0.48 };
    if (k === 'grass') return { color: '#5c8c50', weight: 1, fillColor: '#8ec07a', fillOpacity: 0.28 };
    if (k === 'tennis') return { color: '#1d4d80', weight: 1, fillColor: '#2d76b8', fillOpacity: 0.58 };
    if (k === 'court') return { color: '#6b4d37', weight: 1, fillColor: '#9c785c', fillOpacity: 0.48 };
    if (k === 'garden') return { color: '#4d7c49', weight: 1, fillColor: '#7eb26d', fillOpacity: 0.38 };
    if (k === 'fountain') return { color: '#1c6d8e', weight: 1.5, fillColor: '#56b4d3', fillOpacity: 0.72 };
    return { color: '#888', weight: 1, fillOpacity: 0.2 };
  };
  const groundsLayer = L.geoJSON(osm.grounds, {
    style: groundsStyle,
    onEachFeature: (f, layer) => {
      if (f.properties.name) {
        layer.bindTooltip(f.properties.name, { sticky: true, className: 'bldg-tooltip' });
      }
    },
  }).addTo(map);

  // Roads layer (subtle guide especially on Campus Plan)
  const roadsLayer = L.geoJSON(osm.roads, {
    style: (f) => ({
      color: f.properties.highway === 'footway' ? '#9e9584' : '#ffffff',
      weight: f.properties.highway === 'footway' ? 1.5 : 3.2,
      opacity: f.properties.highway === 'footway' ? 0.55 : 0.72,
      dashArray: f.properties.highway === 'footway' ? '3 4' : null,
    }),
  }).addTo(map);

  // Buildings layer
  function buildingStyle(f) {
    const isNew = f.properties.era === 'new';
    const isSat = activeBaseLayer === 'satellite';
    let dim = false;
    if (activeEraFilter === 'classic' && isNew) dim = true;
    if (activeEraFilter === 'new' && !isNew) dim = true;
    return {
      color: isNew ? '#b64411' : '#1f4f42',
      weight: isSat ? 2 : 1.4,
      fillColor: isNew ? '#d9581e' : '#2c6b59',
      fillOpacity: dim ? 0.08 : isSat ? 0.28 : 0.74,
      opacity: dim ? 0.22 : 0.95,
    };
  }

  const buildingsLayer = L.geoJSON(osm.buildings, {
    style: buildingStyle,
    onEachFeature: (f, layer) => {
      const p = f.properties;
      layer.bindTooltip(`${p.name} · ${p.year}`, { sticky: true, className: 'bldg-tooltip' });
      layer.bindPopup(
        `<span class="pop-era ${p.era}">${p.era === 'new' ? 'New Since 2007' : 'Here in 2007'} · ${p.year}</span>
         <div class="pop-title">${p.name}</div>
         <div class="pop-role">${p.role}</div>
         <p class="pop-note">${p.note}</p>`
      );
      layer.on('mouseover', () => {
        layer.setStyle({ weight: 2.8 });
      });
      layer.on('mouseout', () => {
        buildingsLayer.resetStyle(layer);
      });
    },
  }).addTo(map);

  function refreshLayerStyles() {
    buildingsLayer.setStyle(buildingStyle);
    const isSat = activeBaseLayer === 'satellite';
    roadsLayer.setStyle((f) => ({
      color: isSat ? '#f6f2ea' : f.properties.highway === 'footway' ? '#9e9584' : '#ffffff',
      weight: f.properties.highway === 'footway' ? 1.3 : 2.8,
      opacity: isSat ? 0.35 : f.properties.highway === 'footway' ? 0.55 : 0.75,
      dashArray: f.properties.highway === 'footway' ? '3 4' : null,
    }));
    groundsLayer.setStyle((f) => {
      const base = groundsStyle(f);
      if (isSat) base.fillOpacity *= 0.45;
      return base;
    });
  }

  // Walking Route (full faint dashed + progress solid line)
  L.polyline(route, {
    color: '#1a211f',
    weight: 5,
    opacity: 0.25,
    dashArray: '8 8',
    lineCap: 'round',
  }).addTo(map);

  const progressLine = L.polyline([route[0]], {
    color: '#d9581e',
    weight: 4.5,
    opacity: 0.96,
    lineCap: 'round',
    lineJoin: 'round',
  }).addTo(map);

  // Camera Field-of-View Cone
  let fovLayer = null;

  // Stop Markers
  const markers = stops.map((s, idx) => {
    const icon = L.divIcon({
      className: '',
      html: `<div class="stop-marker ${eraBadgeClass(s.era)}" data-idx="${idx}">${s.num}</div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });
    const m = L.marker([s.lat, s.lon], { icon, zIndexOffset: 200 }).addTo(map);
    m.bindTooltip(`#${s.num} · ${s.title}`, { direction: 'top', offset: [0, -14], className: 'bldg-tooltip' });
    m.on('click', () => {
      stopPlayback();
      selectStop(idx, true);
    });
    return m;
  });

  // Fit full loop bounds nicely
  const routeBounds = L.latLngBounds(route).pad(0.14);
  function fitLoop() {
    map.fitBounds(routeBounds, { paddingTopLeft: [40, 56], paddingBottomRight: [40, 96] });
  }
  fitLoop();

  // --- Filmstrip ---
  const filmstrip = document.getElementById('filmstrip');
  stops.forEach((s, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'thumb';
    btn.title = `Stop ${s.num}: ${s.title}`;
    btn.innerHTML = `<img src="${s.file}" alt="${s.title}" loading="lazy" /><span>${s.num}</span>`;
    btn.addEventListener('click', () => {
      stopPlayback();
      selectStop(idx, true);
    });
    filmstrip.appendChild(btn);
  });

  // --- Select Stop ---
  function selectStop(idx, panMap = true) {
    activeIdx = Math.max(0, Math.min(stops.length - 1, idx));
    const s = stops[activeIdx];

    // Update panel
    const photoFrame = document.getElementById('photoFrame');
    photoFrame.classList.toggle('is-pano', !!s.isPano);
    const img = document.getElementById('stopImg');
    img.src = s.file;
    img.alt = `${s.title} — ${s.subtitle}`;

    const badge = document.getElementById('stopEraBadge');
    badge.textContent = s.eraLabel;
    badge.className = `badge ${eraBadgeClass(s.era)}`;

    document.getElementById('stopCodeBadge').textContent = s.imgCode;
    document.getElementById('expandText').textContent = s.isPano ? 'Pan panorama' : 'Expand';
    document.getElementById('stopNumLabel').textContent = `Stop ${String(s.num).padStart(2, '0')} / ${stops.length}`;
    document.getElementById('stopBearing').textContent = s.isIndoor
      ? 'Indoor · Facing ' + bearingToCompass(s.bearing)
      : 'Facing ' + bearingToCompass(s.bearing);
    document.getElementById('stopDist').textContent = `${s.distMiles.toFixed(2)} mi`;
    document.getElementById('stopTitle').textContent = s.title;
    document.getElementById('stopSubtitle').textContent = s.subtitle;
    document.getElementById('stopCaption').textContent = s.caption;
    document.getElementById('stopFact').textContent = s.fact;

    // Update playback bar
    document.getElementById('pbSlider').value = activeIdx;
    document.getElementById('pbTitle').textContent = `Stop ${s.num} of ${stops.length} · ${s.title}`;
    document.getElementById('pbDist').textContent = `${s.distMiles.toFixed(2)} mi`;

    // Update filmstrip
    const thumbs = filmstrip.querySelectorAll('.thumb');
    thumbs.forEach((t, i) => t.classList.toggle('active', i === activeIdx));
    if (thumbs[activeIdx]) {
      thumbs[activeIdx].scrollIntoView({ inline: 'center', behavior: 'smooth', block: 'nearest' });
    }

    // Update markers & progress route
    markers.forEach((m, i) => {
      const el = m.getElement()?.querySelector('.stop-marker');
      if (el) {
        el.classList.toggle('is-active', i === activeIdx);
        el.classList.toggle('is-visited', i <= activeIdx);
      }
      m.setZIndexOffset(i === activeIdx ? 800 : 200);
    });

    progressLine.setLatLngs(route.slice(0, s.routeIdx + 1));

    // Update camera FOV cone
    if (fovLayer) map.removeLayer(fovLayer);
    const coneRadius = s.isPano ? 68 : s.isIndoor ? 34 : 58;
    fovLayer = L.polygon(makeFovPolygon(s.lat, s.lon, s.bearing, s.fov, coneRadius), {
      color: '#d9581e',
      weight: 1.5,
      opacity: 0.65,
      fillColor: '#d9581e',
      fillOpacity: 0.22,
      interactive: false,
    }).addTo(map);

    if (panMap) {
      map.flyTo([s.lat, s.lon], Math.max(map.getZoom(), 17), { duration: 0.65 });
    }
  }

  // Initial selection without zooming in past full overview
  selectStop(0, false);

  // --- Playback ---
  function startPlayback() {
    if (isPlaying) return;
    isPlaying = true;
    document.getElementById('iconPlay').style.display = 'none';
    document.getElementById('iconPause').style.display = 'block';
    if (activeIdx === stops.length - 1) selectStop(0, true);
    playTimer = setInterval(() => {
      if (activeIdx < stops.length - 1) {
        selectStop(activeIdx + 1, true);
      } else {
        stopPlayback();
      }
    }, 3200);
  }

  function stopPlayback() {
    isPlaying = false;
    if (playTimer) clearInterval(playTimer);
    playTimer = null;
    document.getElementById('iconPlay').style.display = 'block';
    document.getElementById('iconPause').style.display = 'none';
  }

  document.getElementById('btnPlay').addEventListener('click', () => (isPlaying ? stopPlayback() : startPlayback()));
  document.getElementById('btnPrev').addEventListener('click', () => { stopPlayback(); selectStop(activeIdx - 1, true); });
  document.getElementById('btnNext').addEventListener('click', () => { stopPlayback(); selectStop(activeIdx + 1, true); });
  document.getElementById('pbSlider').addEventListener('input', (e) => { stopPlayback(); selectStop(Number(e.target.value), true); });
  document.getElementById('btnFit').addEventListener('click', fitLoop);

  // --- Era & Basemap Pills ---
  document.querySelectorAll('[data-era]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeEraFilter = btn.dataset.era;
      document.querySelectorAll('[data-era]').forEach((b) => b.classList.toggle('active', b === btn));
      refreshLayerStyles();
    });
  });

  document.querySelectorAll('[data-layer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.layer;
      if (target === activeBaseLayer) return;
      map.removeLayer(tileLayers[activeBaseLayer]);
      activeBaseLayer = target;
      tileLayers[activeBaseLayer].addTo(map);
      tileLayers[activeBaseLayer].bringToBack();
      document.querySelectorAll('[data-layer]').forEach((b) => b.classList.toggle('active', b === btn));
      refreshLayerStyles();
    });
  });

  // --- View Switching ---
  function switchView(name) {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === name));
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${name}`));
    if (name === 'map') {
      setTimeout(() => map.invalidateSize(), 60);
    } else {
      stopPlayback();
    }
  }
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  // --- Gallery ---
  const galleryGrid = document.getElementById('galleryGrid');
  function renderGallery(filter = 'all') {
    galleryGrid.innerHTML = '';
    const items = stops.filter((s) => {
      if (filter === 'all') return true;
      if (filter === 'classic') return s.era === 'classic';
      if (filter === 'new') return s.era === 'new';
      return s.category === filter;
    });
    items.forEach((s) => {
      const idx = stops.indexOf(s);
      const card = document.createElement('article');
      card.className = `g-card${s.isPano ? ' is-pano' : ''}`;
      card.innerHTML = `
        <div class="g-img-wrap">
          <img src="${s.file}" alt="${s.title}" loading="lazy" />
          <div class="photo-badges">
            <span class="badge ${eraBadgeClass(s.era)}">${s.eraLabel}</span>
            <span class="badge badge-dark">${s.imgCode}</span>
          </div>
        </div>
        <div class="g-body">
          <div class="g-meta">
            <span>Stop ${String(s.num).padStart(2, '0')} · ${s.category}</span>
            <span>${s.distMiles.toFixed(2)} mi</span>
          </div>
          <h3>${s.title}</h3>
          <p>${s.caption}</p>
          <div class="g-actions">
            <button class="btn-small primary" type="button" data-map="${idx}">Show on map</button>
            <button class="btn-small" type="button" data-zoom="${idx}">Full size</button>
          </div>
        </div>`;
      card.querySelector('.g-img-wrap').addEventListener('click', () => openLightbox(idx));
      card.querySelector('[data-zoom]').addEventListener('click', () => openLightbox(idx));
      card.querySelector('[data-map]').addEventListener('click', () => {
        switchView('map');
        setTimeout(() => selectStop(idx, true), 120);
      });
      galleryGrid.appendChild(card);
    });
  }
  renderGallery('all');

  document.querySelectorAll('#galleryFilters .pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#galleryFilters .pill').forEach((b) => b.classList.toggle('active', b === btn));
      renderGallery(btn.dataset.filter);
    });
  });

  // --- Timeline ---
  const tlList = document.getElementById('timelineList');
  timeline.forEach((item) => {
    const el = document.createElement('div');
    el.className = `tl-item ${item.era}`;
    el.innerHTML = `<div class="tl-year">${item.year}</div><div class="tl-name">${item.name}</div><div class="tl-note">${item.note}</div>`;
    tlList.appendChild(el);
  });

  // --- Lightbox ---
  const lightbox = document.getElementById('lightbox');
  const lbStage = document.getElementById('lbStage');
  const lbImg = document.getElementById('lbImg');
  let lbIdx = 0;

  function openLightbox(idx) {
    lbIdx = (idx + stops.length) % stops.length;
    const s = stops[lbIdx];
    lbImg.src = s.file;
    lbImg.alt = s.title;
    lbStage.classList.toggle('pano', !!s.isPano);
    document.getElementById('lbTitle').textContent = `Stop ${s.num} · ${s.title}`;
    document.getElementById('lbSub').textContent = `${s.subtitle} · ${s.imgCode} · ${s.eraLabel}`;
    lightbox.classList.add('open');
    lightbox.setAttribute('aria-hidden', 'false');
    if (s.isPano) {
      setTimeout(() => { lbStage.scrollLeft = (lbStage.scrollWidth - lbStage.clientWidth) / 2; }, 50);
    }
  }
  function closeLightbox() {
    lightbox.classList.remove('open');
    lightbox.setAttribute('aria-hidden', 'true');
  }

  document.getElementById('photoFrame').addEventListener('click', () => openLightbox(activeIdx));
  document.getElementById('photoFrame').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLightbox(activeIdx); }
  });
  document.getElementById('lbClose').addEventListener('click', closeLightbox);
  document.getElementById('lbPrev').addEventListener('click', () => openLightbox(lbIdx - 1));
  document.getElementById('lbNext').addEventListener('click', () => openLightbox(lbIdx + 1));
  lightbox.addEventListener('click', (e) => { if (e.target === lightbox) closeLightbox(); });

  // --- Info Modal ---
  const infoModal = document.getElementById('infoModal');
  const openInfo = () => { infoModal.classList.add('open'); infoModal.setAttribute('aria-hidden', 'false'); };
  const closeInfo = () => { infoModal.classList.remove('open'); infoModal.setAttribute('aria-hidden', 'true'); };
  document.getElementById('btnInfo').addEventListener('click', openInfo);
  document.getElementById('infoClose').addEventListener('click', closeInfo);
  infoModal.addEventListener('click', (e) => { if (e.target === infoModal) closeInfo(); });

  // --- GPX Export ---
  document.getElementById('btnGpx').addEventListener('click', () => {
    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const wpts = stops
      .map((s) => `  <wpt lat="${s.lat}" lon="${s.lon}"><name>${esc(`#${s.num} ${s.title}`)}</name><desc>${esc(s.caption)}</desc></wpt>`)
      .join('\n');
    const trkpts = route.map(([lat, lon]) => `      <trkpt lat="${lat}" lon="${lon}"></trkpt>`).join('\n');
    const gpx = `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="LFA Class of 2007 Campus Walk" xmlns="http://www.topografix.com/GPX/1/1">\n  <metadata><name>Lake Forest Academy Campus Walk</name></metadata>\n${wpts}\n  <trk><name>LFA Campus Loop</name><trkseg>\n${trkpts}\n    </trkseg></trk>\n</gpx>\n`;
    const blob = new Blob([gpx], { type: 'application/gpx+xml' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'lfa-campus-walk-2007.gpx';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  });

  // --- Keyboard Shortcuts ---
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (lightbox.classList.contains('open')) {
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') openLightbox(lbIdx - 1);
      if (e.key === 'ArrowRight') openLightbox(lbIdx + 1);
      return;
    }
    if (infoModal.classList.contains('open')) {
      if (e.key === 'Escape') closeInfo();
      return;
    }
    if (document.getElementById('view-map').classList.contains('active')) {
      if (e.key === 'ArrowLeft') { stopPlayback(); selectStop(activeIdx - 1, true); }
      if (e.key === 'ArrowRight') { stopPlayback(); selectStop(activeIdx + 1, true); }
      if (e.key === ' ') { e.preventDefault(); isPlaying ? stopPlayback() : startPlayback(); }
    }
  });
})();
