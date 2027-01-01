import countries from "./countries";

const MIN_QUERY_LENGTH = 2;

// US states that are also the name of a machine
const STATES_WITH_MACHINE = [
  "Alaska",
  "Georgia",
  "Maryland",
  "Mississippi",
  "New York",
  "Oklahoma",
  "Tennessee",
  "Utah",
  "Virginia",
  "Wisconsin",
];

const normalize = (text) =>
  (text ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^\w\s]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const normalizeTitle = (text) => normalize(text).replace(/^the /, "");

const STATE_AND_COUNTRY_NAMES = new Set(
  [...STATES_WITH_MACHINE, ...countries.map(({ name }) => name)].map(normalize),
);
// The machine is far more likely to be what was meant
STATE_AND_COUNTRY_NAMES.delete("congo");

// "Godzilla (Premium)" -> "Godzilla"
export const withoutVersion = (name) => name.replace(/\s+\([^)]*\)$/, "");

// One entry per machine group, or per machine when it has no group
export const buildMachineEntries = (machines) => {
  const groups = new Map();
  for (const machine of machines) {
    const key = machine.machine_group_id
      ? `group-${machine.machine_group_id}`
      : `machine-${machine.id}`;
    if (groups.has(key)) groups.get(key).push(machine);
    else groups.set(key, [machine]);
  }

  return [...groups].map(([key, versions]) => {
    const mostCommon = versions.reduce((a, b) =>
      (b.lmx_count || 0) > (a.lmx_count || 0) ? b : a,
    );
    const oldest = versions.reduce((a, b) =>
      (b.year || Infinity) < (a.year || Infinity) ? b : a,
    );
    const name =
      versions.length > 1 ? withoutVersion(mostCommon.name) : mostCommon.name;
    return {
      key,
      name,
      details: [oldest.manufacturer, oldest.year].filter(Boolean).join(", "),
      machine: mostCommon,
      machineIds: versions.map(({ id }) => id),
      opdbImg:
        mostCommon.opdb_img ?? versions.find((v) => v.opdb_img)?.opdb_img,
      count: versions.reduce((sum, v) => sum + (v.lmx_count || 0), 0),
      searchNames: [
        ...new Set([name, ...versions.map((v) => v.name)].map(normalizeTitle)),
      ],
    };
  });
};

const STARTS_WITH = 0;
const WORD_STARTS_WITH = 1;
const CONTAINS = 2;

const withoutSpaces = (text) => text.replace(/ /g, "");

const matchRank = (searchNames, title, words) => {
  const matches = searchNames.filter((name) =>
    words.every((word) => name.includes(word)),
  );
  if (matches.length === 0) return null;
  // "spider man" should match "spiderman", which is how Spider-Man normalizes
  const compactTitle = withoutSpaces(title);
  if (matches.some((name) => withoutSpaces(name).startsWith(compactTitle)))
    return STARTS_WITH;
  if (matches.some((name) => name.includes(` ${title}`)))
    return WORD_STARTS_WITH;
  return CONTAINS;
};

// Best matches first, then most common. startsWithQuery is true when the best
// match begins with the query.
export const searchMachineEntries = (entries, query) => {
  const title = normalizeTitle(query);
  const words = title.split(" ");
  if (title.length < MIN_QUERY_LENGTH) {
    return { matches: [], startsWithQuery: false };
  }

  const ranked = entries
    .map((entry) => ({
      entry,
      rank: matchRank(entry.searchNames, title, words),
    }))
    .filter(({ rank }) => rank !== null)
    .sort((a, b) => a.rank - b.rank || b.entry.count - a.entry.count);

  return {
    matches: ranked.map(({ entry }) => entry),
    startsWithQuery: ranked[0]?.rank === STARTS_WITH,
  };
};

// The one machine the query names exactly, or null if there are several or the
// query is also the name of a place
export const findExactMachine = (matches, query, placeNames) => {
  const place = normalize(query);
  if (
    STATE_AND_COUNTRY_NAMES.has(place) ||
    placeNames.some((name) => normalize(name) === place)
  ) {
    return null;
  }
  const title = normalizeTitle(query);
  const exact = matches.filter(({ searchNames }) =>
    searchNames.includes(title),
  );
  return exact.length === 1 ? exact[0] : null;
};
