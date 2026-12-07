interface CitySelectionEvents {
  pick: (key: string | null) => void;
  civic?: () => void;
}

/** The renderers supply their hit tests, while buildings keep priority over the civic entrance. */
export function activateCitySelection(
  key: string | null,
  events: CitySelectionEvents,
  hitsCivic: () => boolean
): void {
  if (key === null && events.civic && hitsCivic()) {
    events.civic();
    return;
  }
  events.pick(key);
}
