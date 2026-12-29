const MAX_CATEGORIES = 3;
const MAX_MACHINE_NAMES = 5;

const toSentence = (items, { two, last }) => {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]}${two}${items[1]}`;
  return `${items.slice(0, -1).join(", ")}${last}${items[items.length - 1]}`;
};

const toSentenceOr = (items) =>
  toSentence(items, { two: " or ", last: ", or " });

const machineFragment = (query, machinesCatalog) => {
  let names = [];
  let showsOtherModels = false;
  if (query.machines?.length > 0) {
    names = query.machines.map((m) => m.name);
    showsOtherModels = query.machines.length === 1 && !!query.machineGroupId;
  } else if (query.opdbIdFilter?.length > 0) {
    names = query.opdbIdFilter
      .map((opdbId) => machinesCatalog.find((m) => m.opdb_id === opdbId))
      .filter(Boolean)
      .map((m) => m.name);
  }
  if (names.length === 0) return null;

  let text =
    names.length > MAX_MACHINE_NAMES
      ? "multiple machines"
      : toSentenceOr(names);
  if (showsOtherModels) {
    text = `${text} (and other models)`;
  }
  return query.icFilter ? `${text} with Insider Connected active` : text;
};

const locationTypeFragment = (query, locationTypes) => {
  const ids = query.locationTypeIds ?? [];
  if (ids.length === 0) return null;

  const names = locationTypes
    .filter((type) => ids.includes(type.id))
    .map((type) => type.name);
  if (names.length === 0) return null;

  return `location type ${toSentenceOr(names)}`;
};

const manufacturerFragment = (query) => {
  const names = query.manufacturerFilter ?? [];
  if (names.length === 0) return null;

  return `machines manufactured by ${toSentenceOr(names)}`;
};

const machineTypeFragment = (query) => {
  if (query.machineTypeFilter !== "em") return null;
  return "EM machines";
};

const yearRangeFragment = (query) => {
  const gte = query.machineYearGte;
  const lte = query.machineYearLte;
  if (gte == null && lte == null) return null;

  if (gte != null && lte != null)
    return `a machine made between ${gte} and ${lte}`;
  if (gte != null) return `a machine made in ${gte} or later`;
  return `a machine made in ${lte} or earlier`;
};

const atLeastNMachinesFragment = (query) => {
  if (!query.numMachines) return null;
  return `at least ${query.numMachines} machines`;
};

const locationIcFragment = (query) => {
  if (!query.locationIcFilter) return null;
  return "at least one Stern Insider Connected machine";
};

const allAgesFragment = (query) => {
  if (!query.allAgesFilter) return null;
  return "all ages allowed";
};

const paymentTypeFragment = (query) => {
  if (!query.paymentTypeFilter) return null;
  return "free play";
};

const operatorFragment = (query, operators) => {
  if (query.selectedOperator === "" || query.selectedOperator == null) {
    return null;
  }
  const operator = operators.find((o) => o.id === query.selectedOperator);
  return operator ? `operator ${operator.name}` : null;
};

const favoritesFragment = (query) => {
  if (!query.viewByFavoriteLocations) return null;
  return "your saved locations";
};

const lifeListFragment = (query) => {
  if (!query.notInLifeListFilter) return null;
  return "a machine not in your life list";
};

export const buildFilterSummary = ({
  query,
  machines = [],
  operators = [],
  locationTypes = [],
}) => {
  const fragments = [
    machineFragment(query, machines),
    locationTypeFragment(query, locationTypes),
    manufacturerFragment(query),
    machineTypeFragment(query),
    yearRangeFragment(query),
    atLeastNMachinesFragment(query),
    locationIcFragment(query),
    allAgesFragment(query),
    paymentTypeFragment(query),
    operatorFragment(query, operators),
    favoritesFragment(query),
    lifeListFragment(query),
  ].filter(Boolean);

  if (fragments.length === 0) return null;
  if (fragments.length > MAX_CATEGORIES) return "multiple filters";

  return toSentence(fragments, { two: " and ", last: ", and " });
};
