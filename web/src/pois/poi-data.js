// POI-Übersicht: alle Einkaufspunkte, den Busbahnhof, die Restaurants
// und die Fahrradverleiher aus dem Pflichtenheft und dem Entwurf 08.
//
// Datenstand-Regel: Nur Koordinaten, die im Projektcode stehen, werden
// verwendet. Fehlende Koordinaten bleiben "Karte offen" und werden nicht
// geschätzt. Die Liste ist die vollständige Übersicht; die Karte ist die
// zusätzliche, visuelle Ansicht.

export const poiCategories = [
  {
    id: 'shopping',
    label: 'Einkaufen',
    icon: '🛍️',
    description: 'Überdachtes Einkaufszentrum und Einkaufsstopps.',
  },
  {
    id: 'bus',
    label: 'Busbahnhof',
    icon: '🚌',
    description: 'Abhol- und Ankunftspunkt für den Bus.',
  },
  {
    id: 'restaurants',
    label: 'Restaurants',
    icon: '🍽️',
    description: 'Abendessen vor oder außerhalb des Hotels.',
  },
  {
    id: 'bike',
    label: 'Fahrradverleiher',
    icon: '🚲',
    description: 'Ausleihe vor dem Start bzw. vor einer Radrunde.',
  },
];

export const poiData = {
  title: 'POI-Übersicht',
  intro:
    'Alle Einkaufspunkte, den Busbahnhof, die Restaurants und die Fahrradverleiher auf einen Blick. Kategorien lassen sich einzeln aus- und einblenden.',
  categories: poiCategories,
  pois: [
    {
      id: 'casa-huertano',
      category: 'restaurants',
      name: 'Casa el Huertano',
      address: 'San Pedro del Pinatar (ca. 250 m vom Hotel)',
      note: 'Kürzester Weg zum Abendessen; exakte Adresse im Pflichtenheft nicht angegeben (ungeprüft).',
      availability: '04.01. früher Abreise',
      mapsUrl: 'https://maps.google.com/?q=Restaurante+Casa+el+Huertano+San+Pedro+del+Pinatar',
      lat: 37.8263,
      lon: -0.7789,
      coordinateStatus: 'data',
    },
    {
      id: 'vista-del-mar',
      category: 'restaurants',
      name: 'Vista del Mar Lo Pagán',
      address: 'Lo Pagán (ca. 900 m vom Hotel)',
      note: 'Vorab oder danach Belén Viviente am Parkplatz Emilio Castelar; exakte Adresse/Vista del Mar ungeprüft.',
      availability: '01.01. ungeprüft',
      mapsUrl: 'https://maps.google.com/?q=Vista+del+Mar+Lo+Pagan',
      lat: 37.8203,
      lon: -0.7768,
      coordinateStatus: 'data',
    },
    {
      id: 'la-terracica',
      category: 'restaurants',
      name: 'La Terracica',
      address: 'San Pedro del Pinatar (ca. 1,5 km vom Hotel)',
      note: 'Auch 31.12./01.01. geöffnet (laut Pflichtenheft); exakte Adresse ungeprüft.',
      availability: '31.12./01.01. geöffnet',
      mapsUrl: 'https://maps.google.com/?q=Restaurante+La+Terracica+San+Pedro+del+Pinatar',
      lat: 37.8146,
      lon: -0.7857,
      coordinateStatus: 'data',
    },
    {
      id: 'venezuela',
      category: 'restaurants',
      name: 'Venezuela',
      address: 'San Pedro del Pinatar (ca. 1,6 km vom Hotel)',
      note: 'Venezolanische Küche; exakte Adresse ungeprüft.',
      availability: '01.01. ungeprüft',
      mapsUrl: 'https://maps.google.com/?q=Restaurante+Venezuela+San+Pedro+del+Pinatar',
      lat: 37.8183,
      lon: -0.7859,
      coordinateStatus: 'data',
    },
    {
      id: 'el-rubio',
      category: 'restaurants',
      name: 'El Rubio 360º',
      address: 'San Pedro del Pinatar (ca. 1,7 km vom Hotel)',
      note: 'Tapas/Raum mit Aussicht; exakte Adresse ungeprüft.',
      availability: '01.01. ungeprüft',
      mapsUrl: 'https://maps.google.com/?q=Restaurante+El+Rubio+360+San+Pedro+del+Pinatar',
      lat: 37.8141,
      lon: -0.7843,
      coordinateStatus: 'data',
    },
    {
      id: 'angru',
      category: 'restaurants',
      name: 'Angru Restaurante',
      address: 'Calle Víctor Pradera 7, San Pedro del Pinatar',
      note: 'Moderne mediterrane Küche (Reservierung empfohlen); am 01.01. geschlossen (laut Pflichtenheft).',
      availability: '01.01. geschlossen',
      mapsUrl: 'https://maps.google.com/?q=Angru+Restaurante+San+Pedro+del+Pinatar',
      lat: 37.8363,
      lon: -0.7922,
      coordinateStatus: 'data',
    },
    {
      id: 'tienda-bicicletas',
      category: 'bike',
      name: 'Tienda Bicicletas Mar Menor',
      address: 'Av. del Puerto 109, San Pedro del Pinatar',
      note: 'ca. 15–20 € / 2 Std. (Entwurf); WhatsApp vorab. ca. 900 m vom Hotel.',
      availability: '04.01. früher Abreise',
      mapsUrl: 'https://maps.google.com/?q=Tienda+Bicicletas+Mar+Menor+Avenida+del+Puerto+109+San+Pedro+del+Pinatar',
      lat: 37.8211,
      lon: -0.7761,
      coordinateStatus: 'data',
    },
    {
      id: 'reparacion-bicicletas',
      category: 'bike',
      name: 'Reparación y Alquiler de Bicicletas San Pedro Lo Pagán',
      address: 'Av. del Puerto 113, ca. 850 m',
      note: 'Kein eigener POI verifiziert; Koordinate entspricht der Tienda Bicicletas Mar Menor (Av. del Puerto 109), dito Betrieb.',
      availability: '01.01. ungeprüft',
      mapsUrl: 'https://maps.google.com/?q=Reparacion+y+Alquiler+de+Bicicletas+Avenida+del+Puerto+113+San+Pedro+del+Pinatar',
      lat: 37.8211,
      lon: -0.7761,
      coordinateStatus: 'inferred',
    },
    {
      id: 'bay-bikes',
      category: 'bike',
      name: 'Bay Bikes',
      address: 'Adresse offen (Entwurf: 2,1 km)',
      note: 'Entwurf; kein verifizierter Standort im Pflichtenheft.',
      availability: '01.01. ungeprüft',
      mapsUrl: '',
      coordinateStatus: 'open',
    },
    {
      id: 'ciclos-jr',
      category: 'bike',
      name: 'Ciclos JR & Rent-Bike JR',
      address: 'Adresse offen (Entwurf: 2,5 km)',
      note: 'Entwurf; Lieferservice; kein verifizierter Standort im Pflichtenheft.',
      availability: '01.01. ungeprüft',
      mapsUrl: '',
      coordinateStatus: 'open',
    },
    {
      id: 'cc-dos-mares',
      category: 'shopping',
      name: 'CC Dos Mares',
      address: 'Überdachtes Einkaufszentrum, ca. 2,5 km (kurzes Taxi)',
      note: 'Schlechtwetter-Alternative aus dem Pflichtenheft; genaue Adresse offen.',
      availability: '01.01. ungeprüft',
      mapsUrl: '',
      coordinateStatus: 'open',
    },
    {
      id: 'bus-bahnhof',
      category: 'bus',
      name: 'Busbahnhof BAM',
      address: 'Busbahnhof / BAM vor Ort',
      note: 'Abhol- und Ankunftspunkt für den Bus; genaue Adresse offen.',
      availability: '01.01. ungeprüft',
      mapsUrl: '',
      coordinateStatus: 'open',
    },
  ],
};

export function filterPois(pois, activeCategoryIds) {
  const active = new Set(activeCategoryIds);
  return pois.filter((poi) => active.has(poi.category));
}

export function hasCoordinates(poi) {
  return Number.isFinite(poi.lat) && Number.isFinite(poi.lon);
}

export function countWithCoordinates(pois) {
  return pois.filter(hasCoordinates).length;
}

export function coordinateStatusLabel(status) {
  switch (status) {
    case 'data':
      return 'Koordinate im Datenstand';
    case 'inferred':
      return 'Koordinate abgeleitet';
    case 'open':
      return 'Karte offen';
    default:
      return 'Koordinate offen';
  }
}
