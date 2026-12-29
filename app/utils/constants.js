/**
 * Keys used to cache startup API responses.
 *
 * These caches are only invalidated when the server's per-resource
 * updated_at (from /statuses.json) changes — that reflects edits to the
 * underlying data, not changes to which fields the app requests. Adding or
 * changing a field in one of these payloads (e.g. lmx_count on machines,
 * 2026-07-09) doesn't bump updated_at, so devices with a pre-existing cache
 * would never refetch and pick it up. Bump CACHE_SCHEMA_VERSION whenever a
 * payload shape changes to force exactly one fresh fetch on every device.
 */
export const CACHE_SCHEMA_VERSION = 1;
export const CACHE_KEY_REGIONS = `cache_regions_v${CACHE_SCHEMA_VERSION}`;
export const CACHE_KEY_REGIONS_TIMESTAMP = `cache_regions_timestamp_v${CACHE_SCHEMA_VERSION}`;
export const CACHE_KEY_MACHINES = `cache_machines_v${CACHE_SCHEMA_VERSION}`;
export const CACHE_KEY_MACHINES_TIMESTAMP = `cache_machines_timestamp_v${CACHE_SCHEMA_VERSION}`;
export const CACHE_KEY_LOCATION_TYPES = `cache_location_types_v${CACHE_SCHEMA_VERSION}`;
export const CACHE_KEY_LOCATION_TYPES_TIMESTAMP = `cache_location_types_timestamp_v${CACHE_SCHEMA_VERSION}`;
export const CACHE_KEY_OPERATORS = `cache_operators_v${CACHE_SCHEMA_VERSION}`;
export const CACHE_KEY_OPERATORS_TIMESTAMP = `cache_operators_timestamp_v${CACHE_SCHEMA_VERSION}`;

/**
 * Keys used to persist setting values
 */
export const KEY_THEME = "themeOverride"; // Which visual theme to use for te app
export const KEY_DISPLAY_INSIDER_CONNECTED_BADGE_PREFERENCE =
  "displayInsiderConnectedBadgePreference"; // Display the Insider Connected badge
export const KEY_REMEMBER_MACHINE_SORT_PREFERENCE =
  "rememberMachineSortPreference"; // Retain the most recent machine sort order across locations
export const KEY_LAST_MACHINE_SORT_ORDER = "lastMachineSortOrder"; // Most recently selected machine sort order
export const KEY_VIEWER_COUNTRY = "viewerCountry"; // ISO code of the country the device was last located in

/**
 * Setting Values
 * Represents the values for the app's theme setting.
 * These are the values that are stored and read as the theme option on the
 * settings screen is changed.
 */
export const THEME_SYSTEM_SETTING_VALUE = 0;
export const THEME_LIGHT_SETTING_VALUE = 1;
export const THEME_DARK_SETTING_VALUE = 2;

export const THEME_DEFAULT_VALUE = THEME_SYSTEM_SETTING_VALUE;

export const THEME_DARK = "dark";
export const THEME_LIGHT = ""; // Yes, it's empty

/**
 * all_ages / payment_type option values.
 *
 * "No" is a valid stored value for data-management purposes (explicitly
 * marking a location as not all-ages / not free play), but it is never
 * surfaced in read-only views - only "Yes"/"At Times" and "Free Play" are
 * shown there. Check against these exact values rather than truthiness.
 */
export const ALL_AGES_YES = "Yes";
export const ALL_AGES_AT_TIMES = "At Times";
export const ALL_AGES_NO = "No";
export const ALL_AGES_OPTIONS = [
  { value: ALL_AGES_YES, label: "Yes" },
  { value: ALL_AGES_AT_TIMES, label: "At Times" },
  { value: ALL_AGES_NO, label: "Not All Ages" },
];

export const PAYMENT_TYPE_FREE_PLAY = "Free Play";
export const PAYMENT_TYPE_NO = "No";
export const PAYMENT_TYPE_OPTIONS = [
  { value: PAYMENT_TYPE_FREE_PLAY, label: "Free Play" },
  { value: PAYMENT_TYPE_NO, label: "Not Free Play" },
];

export const LOCATION_SORT_NEAR = "near";
export const LOCATION_SORT_OPTIONS = [
  { key: LOCATION_SORT_NEAR, label: "Near", summary: "by proximity" },
  { key: "alpha", label: "A-Z", summary: "alphabetically" },
  { key: "machine_count", label: "# of Machines", summary: "by most machines" },
  { key: "fave_count", label: "Most Saved", summary: "by most saved" },
  {
    key: "updated",
    label: "Last Updated",
    summary: "by most recently updated",
  },
];

export const MACHINE_SORT_OPTIONS = [
  { key: "alpha", label: "A-Z", shortLabel: "A-Z" },
  { key: "year_desc", label: "Year (Newest First)", shortLabel: "Newest" },
  { key: "year_asc", label: "Year (Oldest First)", shortLabel: "Oldest" },
  { key: "lmx_count_asc", label: "Rarest First", shortLabel: "Rarest" },
  {
    key: "lmx_count_desc",
    label: "Most Common First",
    shortLabel: "Most Common",
  },
  { key: "manufacturer", label: "Manufacturer", shortLabel: "Manufacturer" },
];

export const LIFE_LIST_SORT_OPTION = {
  key: "not_in_life_list",
  label: "Not in Life List First",
  shortLabel: "Not in Life List",
};

export const resolveLocationSort = (sortKey, locationTrackingEnabled) =>
  sortKey === LOCATION_SORT_NEAR && !locationTrackingEnabled
    ? "alpha"
    : sortKey;
