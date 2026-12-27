/**
 * Ordnet den sichtbaren Inhalt in der gewünschten Reihenfolge:
 * Tagesplan unter der Kopfzeile, Wetter danach, Versorgung/Anreise zu Ende.
 *
 * Der Safe-Bereich kann dazwischen eigene Abschnitte halten; die
 * Anwendungsbereiche bleiben in dieser Reihenfolge.
 */
export function attachContent({ view, tagesplan, weather, versorgung, footer, pois }) {
  if (!view || !tagesplan || !weather || !versorgung) {
    throw new TypeError('attachContent: view, tagesplan, weather und versorgung sind Pflicht.');
  }

  const header = view.querySelector('.app__header');
  if (header) header.after(tagesplan.element);
  else view.prepend(tagesplan.element);

  if (pois) {
    const poisElement = pois.element ?? pois;
    tagesplan.element.after(poisElement);
    pois?.mount?.();
  }

  if (footer) view.insertBefore(weather.element, footer);
  else view.append(weather.element);

  weather.element.after(versorgung.element);
}