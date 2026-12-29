import countries from "./countries";

//This function takes in latitude and longitude of two location and returns the distance between them as the crow flies (in miles)
export function getDistance(lat1, lon1, lat2, lon2) {
  var R = 3956; // miles
  var dLat = toRad(lat2 - lat1);
  var dLon = toRad(lon2 - lon1);
  lat1 = toRad(lat1);
  lat2 = toRad(lat2);

  var a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
  var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  var d = R * c;

  return d;
}

// Converts numeric degrees to radians
function toRad(Value) {
  return (Value * Math.PI) / 180;
}

export const coordsToBounds = ({
  lat,
  lon,
  latDelta = 0.05,
  lonDelta = 0.05,
}) => ({
  swLat: lat - latDelta,
  swLon: lon - lonDelta,
  neLat: lat + latDelta,
  neLon: lon + lonDelta,
});

export const boundsToCoords = ({ swLat, swLon, neLat, neLon }) => ({
  lat: (swLat + neLat) / 2,
  lon: (swLon + neLon) / 2,
});

export const atLeastMinZoom = (bounds) => {
  const { swLat, swLon, neLat, neLon } = bounds;
  // If a search resolves a small set of coords, enforce a minimum zoom. Otherwise,
  // add a negligible buffer.
  const minZoom = 0.025;
  const buffer = 0.0015;
  const offSet =
    Math.abs(swLat - neLat) < minZoom || Math.abs(swLon - neLon) < minZoom
      ? minZoom
      : buffer;

  return {
    swLat: swLat - offSet,
    swLon: swLon - offSet,
    neLat: neLat + offSet,
    neLon: neLon + offSet,
  };
};

export const formatAddress = (street, cityState, zip, countryName) => {
  return [street, [cityState, zip].filter(Boolean).join(" "), countryName]
    .filter(Boolean)
    .join(", ");
};

export const getDeviceRegion = () => {
  try {
    const { locale } = Intl.DateTimeFormat().resolvedOptions();
    return locale?.match(/[-_]([A-Z]{2})(?:[-_]|$)/)?.[1] ?? null;
  } catch {
    return null;
  }
};

let countryNamesByCode;

export const countryName = (country) => {
  if (!country) return null;
  const code = country.toUpperCase();
  countryNamesByCode ??= new Map(countries.map((c) => [c.code, c.name]));
  return countryNamesByCode.get(code) ?? code;
};

export const foreignCountryName = (country, viewerCountry) => {
  if (!country || !viewerCountry) return null;
  if (country.toUpperCase() === viewerCountry) return null;
  return countryName(country);
};

export const formatNumWithCommas = (num) => {
  if (!num) return "";
  return num.toString().replace(/(\d)(?=(\d{3})+(?!\d))/g, "$1,");
};
export const formatInputNumWithCommas = (num) => {
  if (!num) return "";
  return (parseInt(num.replace(/[^\d]+/gi, "")) || 0).toLocaleString("en-US");
};
export const removeCommasFromNum = (num) => {
  if (!num) return "";
  return num.toString().replace(/,/g, "");
};

export const getOpdbThumbnail = (url) =>
  url?.replace(/-medium(\.\w+)$/, "-small$1");

const machineSortNames = new WeakMap();

const getMachineSortNames = (machine) => {
  let names = machineSortNames.get(machine);
  if (!names) {
    const fullName = machine.name.replace(/^the /i, "");
    const title = fullName.replace(/\s+\(.*/, "").toLowerCase();
    names = { fullName, title };
    machineSortNames.set(machine, names);
  }
  return names;
};

const compareMachineNames = (a, b) => {
  const nameA = getMachineSortNames(a).fullName.toLowerCase();
  const nameB = getMachineSortNames(b).fullName.toLowerCase();
  return nameA < nameB ? -1 : nameA === nameB ? 0 : 1;
};

// Lists the most common model of a title first. Keep in sync with Machine#picker_sort_key in pbm
export const compareMachinesForPicker = (a, b) => {
  const namesA = getMachineSortNames(a);
  const namesB = getMachineSortNames(b);
  if (namesA.title !== namesB.title)
    return namesA.title < namesB.title ? -1 : 1;

  const yearDiff = (a.year || 0) - (b.year || 0);
  if (yearDiff !== 0) return yearDiff;

  const countDiff = (b.lmx_count || 0) - (a.lmx_count || 0);
  if (countDiff !== 0) return countDiff;

  if (namesA.fullName === namesB.fullName) return 0;
  return namesA.fullName < namesB.fullName ? -1 : 1;
};

export const getMachineLetterIndexes = (machines) => {
  const indexes = {};
  machines.forEach((machine, index) => {
    const first = getMachineSortNames(machine)
      .title.normalize("NFD")
      .charAt(0)
      .toUpperCase();
    const letter = /[A-Z]/.test(first) ? first : "#";
    if (!(letter in indexes)) indexes[letter] = index;
  });
  return indexes;
};

export const alphaSortNameObj = (array, compare = compareMachineNames) => {
  return array.sort(compare);
};

export const alphaSort = (array) => {
  return array.sort((a, b) => {
    const locA = a.startsWith("The ")
      ? a.slice(4).toUpperCase()
      : a.toUpperCase();
    const locB = b.startsWith("The ")
      ? b.slice(4).toUpperCase()
      : b.toUpperCase();
    return locA < locB ? -1 : locA === locB ? 0 : 1;
  });
};

export const sortMachinesByYear = (
  array,
  direction = "desc",
  compare = compareMachineNames,
) => {
  return array.sort((a, b) => {
    if (!a.year && !b.year) return compare(a, b);
    if (!a.year) return 1;
    if (!b.year) return -1;
    if (a.year === b.year) return compare(a, b);
    return direction === "desc" ? b.year - a.year : a.year - b.year;
  });
};

export const sortMachinesByManufacturer = (
  array,
  compare = compareMachineNames,
) => {
  return array.sort((a, b) => {
    if (!a.manufacturer && !b.manufacturer) return compare(a, b);
    if (!a.manufacturer) return 1;
    if (!b.manufacturer) return -1;
    const manA = a.manufacturer.toUpperCase();
    const manB = b.manufacturer.toUpperCase();
    if (manA === manB) return compare(a, b);
    return manA < manB ? -1 : 1;
  });
};

export const sortMachinesByLmxCount = (
  array,
  direction = "asc",
  compare = compareMachineNames,
) => {
  return array.sort((a, b) => {
    if (a.lmx_count === b.lmx_count) return compare(a, b);
    return direction === "asc"
      ? a.lmx_count - b.lmx_count
      : b.lmx_count - a.lmx_count;
  });
};

export const sortMachinesByLifeListStatus = (array) => {
  return array.sort((a, b) => {
    if (!a.in_life_list === !b.in_life_list) return compareMachineNames(a, b);
    return a.in_life_list ? 1 : -1;
  });
};

export const sortMachinesByLifeListMembership = (
  array,
  lifeListIdsSet,
  compare = compareMachineNames,
) => {
  return array.sort((a, b) => {
    const aIn = lifeListIdsSet.has(a.id);
    const bIn = lifeListIdsSet.has(b.id);
    if (aIn === bIn) return compare(a, b);
    return aIn ? 1 : -1;
  });
};

export const getDistanceWithUnit = (lat1, lon1, lat2, lon2, unitPreference) => {
  const defaultKm = Boolean(unitPreference);
  let distance = getDistance(lat1, lon1, lat2, lon2);
  if (defaultKm) {
    distance = distance / 0.62137;
  }
  distance = formatNumWithCommas(
    distance > 9 ? Math.round(distance) : distance.toFixed(1),
  );
  return `${distance} ${defaultKm ? "km" : "mi"}`;
};
