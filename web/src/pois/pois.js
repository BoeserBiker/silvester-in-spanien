import {
  coordinateStatusLabel,
  countWithCoordinates,
  filterPois,
  hasCoordinates,
  poiData,
} from './poi-data.js';

function el(tag, className, text, attrs = {}) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null) continue;
    if (key === 'text') {
      node.textContent = value;
    } else {
      node.setAttribute(key, String(value));
    }
  }
  return node;
}

function plural(n, singular, pluralForm = `${singular}s`) {
  return `${n} ${n === 1 ? singular : pluralForm}`;
}

function summaryText(activePois) {
  if (activePois.length === 0) return 'Keine aktiven POI.';
  const withMap = countWithCoordinates(activePois);
  const withoutMap = activePois.length - withMap;
  let text = `${plural(activePois.length, 'POI')} · ${withMap} mit Karte`;
  if (withoutMap > 0) text += ` · ${withoutMap} ohne Koordinate`;
  return text;
}

function poiDetailRow(label, value) {
  const row = el('div', 'poi-item__detail');
  row.append(el('span', 'poi-item__detail-label', label));
  row.append(el('span', 'poi-item__detail-text', value));
  return row;
}

function poiItem(poi, data) {
  const category = data.categories.find((entry) => entry.id === poi.category);
  const item = el('li', 'poi-item');

  const head = el('div', 'poi-item__head');
  head.append(el('strong', null, poi.name));
  head.append(el('span', 'badge', category?.label ?? 'POI'));
  item.append(head);

  item.append(el('p', 'poi-item__address', poi.address));
  if (poi.description) item.append(el('p', 'poi-item__description', poi.description));
  if (poi.location || poi.food) {
    const details = el('div', 'poi-item__details');
    if (poi.location) details.append(poiDetailRow('Lage', poi.location));
    if (poi.food) details.append(poiDetailRow('Essen', poi.food));
    item.append(details);
  }

  const meta = el('div', 'poi-item__meta');
  const coordinate = el(
    'span',
    `badge${poi.coordinateStatus === 'open' ? ' badge-warn' : ''}`,
    coordinateStatusLabel(poi.coordinateStatus),
  );
  meta.append(coordinate);
  if (poi.availability) meta.append(el('span', 'badge', poi.availability));
  item.append(meta);

  if (poi.note) item.append(el('p', 'poi-item__note', poi.note));

  if (poi.mapsUrl) {
    item.append(
      el(
        'a',
        'btn btn--small',
        'Google Maps öffnen',
        {
          href: poi.mapsUrl,
          target: '_blank',
          rel: 'noopener noreferrer',
        },
      ),
    );
  } else {
    item.append(el('span', 'poi-item__open', 'Karte offen'));
  }

  return item;
}

function poiPopup(poi, isHotel = false) {
  const box = el('div', `poi-popup${isHotel ? ' poi-popup--hotel' : ''}`);
  if (isHotel) box.append(el('span', 'poi-popup__kicker', 'Unser Hotel'));
  box.append(el('strong', 'poi-popup__title', poi.name));
  box.append(el('p', 'poi-popup__address', poi.address));
  if (poi.note) box.append(el('p', 'poi-popup__note', poi.note));
  if (poi.mapsUrl) {
    box.append(
      el('a', 'poi-popup__link', 'Google Maps öffnen', {
        href: poi.mapsUrl,
        target: '_blank',
        rel: 'noopener noreferrer',
      }),
    );
  }
  return box;
}

export function createPoiOverview({ data = poiData, initMap = true } = {}) {
  const hotel = data.hotel ?? null;
  const hasHotel = Boolean(hotel) && hasCoordinates(hotel);
  const active = new Set(data.categories.map((category) => category.id));
  const filterButtons = new Map();

  const root = el('section', 'card pois');
  root.id = 'poi-uebersicht';
  root.setAttribute('aria-labelledby', 'poi-uebersicht-title');

  const head = el('div', 'pois__head');
  head.append(
    el('p', 'app__eyebrow', 'Orte & POI'),
    el('h2', 'safe__title', data.title, { id: 'poi-uebersicht-title' }),
    el('p', 'pois__intro', data.intro),
  );
  root.append(head);

  const summary = el('p', 'pois__summary', '', {
    role: 'status',
    'aria-live': 'polite',
  });
  root.append(summary);

  const withCoordinates = countWithCoordinates(data.pois);
  const banner = el('div', 'vbanner');
  banner.append(
    el(
      'p',
      'vbanner__title',
      `Karten-Datenstand: ${withCoordinates} von ${data.pois.length} POIs mit Koordinate`,
    ),
    el(
      'p',
      'vbanner__text',
      `${data.pois.length - withCoordinates} POIs (Bay Bikes, Ciclos JR, CC Dos Mares, Busbahnhof) haben noch keine Koordinate; sie bleiben in der Liste. Koordinaten sind teils ungeprüft (Befund F-07).`,
    ),
  );
  root.append(banner);

  const filters = el('div', 'pois__filters', '', {
    role: 'group',
    'aria-label': 'POI-Kategorien filtern',
  });
  for (const category of data.categories) {
    const button = el(
      'button',
      'btn btn--ghost poi-filter',
      `${category.icon} ${category.label}`,
      { type: 'button', 'aria-pressed': 'true' },
    );
    button.addEventListener('click', () => {
      if (active.has(category.id)) active.delete(category.id);
      else active.add(category.id);
      button.setAttribute('aria-pressed', String(active.has(category.id)));
      render();
    });
    filters.append(button);
    filterButtons.set(category.id, button);
  }

  const reset = el('button', 'btn btn--ghost', 'Alle anzeigen', {
    type: 'button',
  });
  reset.addEventListener('click', () => {
    for (const category of data.categories) active.add(category.id);
    for (const button of filterButtons.values()) {
      button.setAttribute('aria-pressed', 'true');
    }
    render();
  });
  filters.append(reset);

  const grid = el('div', 'pois__grid');
  const mapColumn = el('div', 'pois__map-column');
  const mapHintText = hasHotel
    ? `Kartenkacheln werden bei Bedarf aus Esri oder CARTO Voyager geladen; ${hotel.shortName} ist immer als Hotel-Marker sichtbar. Offline bleibt die Liste nutzbar.`
    : 'Kartenkacheln werden bei Bedarf aus Esri oder CARTO Voyager geladen; offline bleibt die Liste nutzbar.';
  const mapHint = el('p', 'pois__map-hint', mapHintText);
  const mapEl = el('div', 'pois__map', '', {
    role: 'region',
    'aria-label': 'Karte der POI',
    'aria-describedby': 'poi-map-hint poi-map-note',
  });
  const mapNote = el('p', 'pois__map-note', '', { id: 'poi-map-note' });
  mapColumn.append(mapHint, mapEl, mapNote);

  const listColumn = el('div', 'pois__list-column');
  const list = el('ul', 'pois__list', '', { 'aria-label': 'POI-Liste' });
  const empty = el('p', 'pois__empty', 'Keine POI für die aktiven Kategorien.');
  empty.hidden = true;
  listColumn.append(list, empty);
  grid.append(mapColumn, listColumn);
  root.append(filters, grid);

  let leaflet = null;
  let map = null;
  let markerLayer = null;
  let mapStatus = null;
  let mapStatusTimer = null;
  let tileErrors = 0;
  let tilesLoaded = 0;
  let activeTileLayer = null;

  const CARTO_TILE_URL =
    'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
  const ESRI_TILE_URL =
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';
  const MAP_LOADING_TEXT = 'Karte wird geladen …';
  const MAP_ERROR_TEXT =
    'Kartenkacheln nicht ladebar (Netzwerk oder Anbieter). Die Liste bleibt nutzbar.';

  function updateMap(activePois) {
    if (!map || !markerLayer) return;
    markerLayer.clearLayers();
    const points = [];
    for (const poi of activePois) {
      if (!hasCoordinates(poi)) continue;
      const marker = leaflet.marker([poi.lat, poi.lon], { title: poi.name });
      marker.bindTooltip(poi.name, { direction: 'top', offset: [0, -8] });
      marker.bindPopup(poiPopup(poi));
      marker.addTo(markerLayer);
      points.push([poi.lat, poi.lon]);
    }

    if (hasHotel) {
      points.push([hotel.lat, hotel.lon]);
      const hotelMarker = leaflet.marker([hotel.lat, hotel.lon], {
        title: hotel.name,
        zIndexOffset: 1000,
      });
      hotelMarker.setIcon(
        leaflet.divIcon({
          className: 'poi-hotel-marker-wrap',
          html: `
            <span class="poi-hotel-marker">
              <span class="poi-hotel-marker__pin" aria-hidden="true">🏨</span>
              <span class="poi-hotel-marker__label">${hotel.shortName}</span>
            </span>
          `,
          iconSize: [126, 42],
          iconAnchor: [63, 42],
          popupAnchor: [0, -42],
        }),
      );
      hotelMarker.bindPopup(poiPopup(hotel, true));
      hotelMarker.addTo(markerLayer);
    }

    if (points.length === 0) {
      map.setView([37.825, -0.785], 14);
    } else if (points.length === 1) {
      map.setView(points[0], 15);
    } else {
      map.fitBounds(leaflet.latLngBounds(points), { padding: [64, 48] });
    }
  }

  function render() {
    const activePois = filterPois(data.pois, [...active]);
    list.replaceChildren();

    if (activePois.length === 0) {
      empty.hidden = false;
      empty.textContent = 'Keine POI für die aktiven Kategorien.';
      mapNote.textContent = 'Keine Kategorie aktiv.';
    } else {
      empty.hidden = true;
      for (const poi of activePois) list.append(poiItem(poi, data));
      const withMap = countWithCoordinates(activePois);
      const withoutMap = activePois.length - withMap;
      mapNote.textContent =
        withMap === 0
          ? 'Keine Koordinaten für die aktiven POI.'
          : `Karte zeigt ${withMap} von ${activePois.length} aktiven ${activePois.length === 1 ? 'POI' : 'POIs'}; ${withoutMap} ohne Koordinate.`;
    }

    summary.textContent = summaryText(activePois);
    updateMap(activePois);
  }

  const mount = () => {
    if (!initMap || map) return;
    import('leaflet')
      .then((mod) => {
        leaflet = mod.default ?? mod;
        map = leaflet.map(mapEl, { zoomControl: true, attributionControl: true }).setView(
          [37.825, -0.785],
          14,
        );
        mapStatus = el('div', 'pois__map-status', MAP_LOADING_TEXT, {
          role: 'status',
          'aria-live': 'polite',
        });
        mapStatus.hidden = false;
        mapEl.append(mapStatus);

        const finishTileLoad = () => {
          tilesLoaded += 1;
          if (mapStatus) mapStatus.hidden = true;
          if (mapStatusTimer !== null) {
            window.clearTimeout(mapStatusTimer);
            mapStatusTimer = null;
          }
        };

        const showMapError = () => {
          if (mapStatus) {
            mapStatus.hidden = false;
            mapStatus.textContent = MAP_ERROR_TEXT;
          }
          mapNote.textContent = MAP_ERROR_TEXT;
          mapEl.setAttribute('aria-label', `Karte der POI: ${MAP_ERROR_TEXT}`);
        };

        const esri = leaflet.tileLayer(ESRI_TILE_URL, {
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.esri.com/">Esri</a>, HERE, Garmin, &copy; OpenStreetMap contributors',
        }).addTo(map);
        const carto = leaflet.tileLayer(CARTO_TILE_URL, {
          maxZoom: 19,
          subdomains: ['a', 'b', 'c'],
          detectRetina: true,
          attribution: '&copy; OpenStreetMap-Mitwirkende &copy; CARTO',
        });
        activeTileLayer = esri;

        esri.on('tileload', finishTileLoad);
        esri.on('tileerror', () => {
          tileErrors += 1;
          if (tileErrors >= 2 && activeTileLayer === esri) {
            esri.remove();
            carto.addTo(map);
            activeTileLayer = carto;
            if (mapStatus) {
              mapStatus.hidden = false;
              mapStatus.textContent = 'CARTO Voyager wird geladen …';
            }
          }
        });
        carto.on('tileload', finishTileLoad);
        carto.on('tileerror', () => {
          tileErrors += 1;
          if (tileErrors >= 4) showMapError();
        });

        mapStatusTimer = window.setTimeout(() => {
          if (tilesLoaded === 0) showMapError();
        }, 8000);
        markerLayer = leaflet.layerGroup().addTo(map);
        mapEl.setAttribute('aria-label', 'Karte der POI; Karte wird geladen.');

        const invalidateSize = () => map.invalidateSize();
        if ('ResizeObserver' in window) {
          new ResizeObserver(invalidateSize).observe(mapEl);
        }
        if ('IntersectionObserver' in window) {
          new IntersectionObserver(
            (entries) => {
              if (entries.some((entry) => entry.isIntersecting)) invalidateSize();
            },
            { threshold: 0.01 },
          ).observe(mapEl);
        }
        window.addEventListener('resize', invalidateSize);
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden) invalidateSize();
        });
        requestAnimationFrame(invalidateSize);
        window.setTimeout(invalidateSize, 200);
        window.setTimeout(invalidateSize, 1500);
        render();
      })
      .catch(() => {
        mapEl.replaceChildren(
          el(
            'p',
            'pois__map-placeholder',
            'Karte konnte nicht geladen werden. Die Liste bleibt nutzbar.',
          ),
        );
        mapNote.textContent = 'Karte nicht ladebar.';
      });
  };

  render();
  return { element: root, mount };
}
