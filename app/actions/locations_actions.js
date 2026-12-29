import {
  FETCHING_LOCATION_TYPES,
  FETCHING_LOCATION_TYPES_SUCCESS,
  FETCHING_LOCATION_TYPES_FAILURE,
  FETCHING_MAP_MARKERS,
  FETCHING_MAP_MARKERS_SUCCESS,
  FETCHING_MAP_MARKERS_FAILURE,
  FETCHING_LIST_LOCATIONS,
  FETCHING_LIST_LOCATIONS_SUCCESS,
  FETCHING_LIST_LOCATIONS_FAILURE,
  FETCHING_SELECTED_LOCATION_DETAILS_SUCCESS,
  SELECT_LOCATION_LIST_FILTER_BY,
  UPDATE_BOUNDS,
  SET_SELECTED_MAP_LOCATION,
  FETCHING_MAP_AREA_MACHINE_IDS_SUCCESS,
} from "./types";
import { getData } from "../config/request";
import { atLeastMinZoom, coordsToBounds } from "../utils/utilityFunctions";
import { LOCATION_SORT_NEAR } from "../utils/constants";

export const fetchLocationTypes = (url) => (dispatch) => {
  dispatch({ type: FETCHING_LOCATION_TYPES });

  return getData(url)
    .then((data) => dispatch(getLocationTypeSuccess(data)))
    .catch((err) => dispatch(getLocationTypeFailure(err)));
};

export const getLocationTypeSuccess = (data) => {
  return {
    type: FETCHING_LOCATION_TYPES_SUCCESS,
    locationTypes: data.location_types,
  };
};

export const getLocationTypeFailure = () => ({
  type: FETCHING_LOCATION_TYPES_FAILURE,
});

const buildFilterQueryString = (query, userId) => {
  const {
    machineId,
    machineIds = [],
    machineGroupId,
    icFilter,
    manufacturerFilter = [],
    machineTypeFilter = "",
    machineYearGte = null,
    machineYearLte = null,
    locationIcFilter = false,
    opdbIdFilter = [],
    allAgesFilter = false,
    paymentTypeFilter = false,
    locationType,
    locationTypeIds = [],
    numMachines,
    selectedOperator,
    viewByFavoriteLocations,
    notInLifeListFilter = false,
  } = query;
  const machineQueryString =
    machineIds.length > 1
      ? machineIds.map((id) => `by_machine_single_id%5B%5D=${id}`).join("&") +
        "&"
      : machineGroupId
        ? `by_machine_group_id=${machineGroupId}&`
        : machineIds.length === 1
          ? `by_machine_single_id=${machineIds[0]}&`
          : machineId
            ? `by_machine_single_id=${machineId}&`
            : "";
  const locationTypeQueryString =
    locationTypeIds.length > 1
      ? locationTypeIds.map((id) => `by_type_id%5B%5D=${id}`).join("&") + "&"
      : locationTypeIds.length === 1
        ? `by_type_id=${locationTypeIds[0]}&`
        : locationType
          ? `by_type_id=${locationType}&`
          : "";
  const icQueryString =
    icFilter && machineIds.length === 1
      ? machineGroupId
        ? `by_machine_id_ic=${machineIds[0]}&`
        : `by_machine_single_id_ic=${machineIds[0]}&`
      : "";
  const manufacturerQueryString =
    manufacturerFilter.length > 0 && machineIds.length === 0
      ? manufacturerFilter.length === 1
        ? `manufacturer=${encodeURIComponent(manufacturerFilter[0])}&`
        : manufacturerFilter
            .map((m) => `manufacturer%5B%5D=${encodeURIComponent(m)}`)
            .join("&") + "&"
      : "";
  const machineTypeQueryString =
    machineTypeFilter === "em"
      ? "by_machine_type%5B%5D=em&by_machine_type%5B%5D=me&"
      : "";
  const machineYearQueryString = [
    machineYearGte ? `by_machine_year_gte=${machineYearGte}&` : "",
    machineYearLte ? `by_machine_year_lte=${machineYearLte}&` : "",
  ].join("");
  const locationIcQueryString = locationIcFilter ? "by_ic_active=true&" : "";
  const allAgesQueryString = allAgesFilter
    ? `by_all_ages%5B%5D=${encodeURIComponent("Yes")}&by_all_ages%5B%5D=${encodeURIComponent("At Times")}&`
    : "";
  const paymentTypeQueryString = paymentTypeFilter
    ? `by_payment_type=${encodeURIComponent("Free Play")}&`
    : "";
  const numMachinesQueryString = numMachines
    ? `by_at_least_n_machines_type=${numMachines}&`
    : "";
  const byOperator = selectedOperator
    ? `by_operator_id=${selectedOperator}&`
    : "";
  const byUserFaved =
    viewByFavoriteLocations && userId ? `user_faved=${userId}&` : "";
  const notInLifeList =
    notInLifeListFilter && userId ? `not_in_life_list=${userId}&` : "";
  const byOpdbId =
    opdbIdFilter.length > 0
      ? opdbIdFilter.length === 1
        ? `by_opdb_id=${encodeURIComponent(opdbIdFilter[0])}&`
        : opdbIdFilter
            .map((id) => `by_opdb_id%5B%5D=${encodeURIComponent(id)}`)
            .join("&") + "&"
      : "";
  return `${machineQueryString}${icQueryString}${manufacturerQueryString}${machineTypeQueryString}${machineYearQueryString}${locationTypeQueryString}${numMachinesQueryString}${locationIcQueryString}${allAgesQueryString}${paymentTypeQueryString}${byOperator}${byUserFaved}${notInLifeList}${byOpdbId}`;
};

// Ignore stale responses so a slow request can't overwrite newer markers
let latestMarkersRequestId = 0;

export const getMapMarkers =
  ({ swLat, swLon, neLat, neLon }) =>
  (dispatch, getState) => {
    const { query, user } = getState();
    const filterParams = buildFilterQueryString(query, user.id);
    const url = `/locations/within_bounding_box.geojson?swlat=${swLat}&swlon=${swLon}&nelat=${neLat}&nelon=${neLon}&${filterParams}no_details=2`;
    const requestId = ++latestMarkersRequestId;
    dispatch({
      type: FETCHING_MAP_MARKERS,
      bounds: { swLat, swLon, neLat, neLon },
    });
    return getData(url)
      .then((data) => {
        if (requestId !== latestMarkersRequestId) return;
        dispatch({
          type: FETCHING_MAP_MARKERS_SUCCESS,
          features: data.features ?? [],
        });
      })
      .catch(() => {
        if (requestId !== latestMarkersRequestId) return;
        dispatch({ type: FETCHING_MAP_MARKERS_FAILURE });
      });
  };

const boundsContain = (outer, inner) =>
  !!outer &&
  inner.swLat >= outer.swLat &&
  inner.swLon >= outer.swLon &&
  inner.neLat <= outer.neLat &&
  inner.neLon <= outer.neLon;

// Bounding-box requests aren't capped, so a viewport inside the last
// requested box already has all its markers
export const autoRefreshMapMarkers = (bounds) => (dispatch, getState) => {
  dispatch(updateBounds(bounds));
  if (boundsContain(getState().locations.markersBounds, bounds)) return false;
  dispatch(getMapMarkers(bounds));
  return true;
};

// Keyed by LOCATION_SORT_OPTIONS keys
const ORDER_BY_MAP = {
  near: "distance",
  alpha: "name",
  machine_count: "machine_count",
  updated: "date_last_updated",
  fave_count: "fave_count",
};
const DEFAULT_LIST_LIMIT = 50;

export const getListLocations =
  ({ swLat, swLon, neLat, neLon }, page = 1, sortKey = LOCATION_SORT_NEAR) =>
  (dispatch, getState) => {
    const { query, user } = getState();
    const filterParams = buildFilterQueryString(query, user.id);
    const isNear = sortKey === LOCATION_SORT_NEAR;
    const orderBy = ORDER_BY_MAP[sortKey] ?? "name";
    const nearParams =
      isNear && user.lat && user.lon
        ? `&user_lat=${user.lat}&user_lon=${user.lon}`
        : "";
    const url = `/locations/within_bounding_box.json?swlat=${swLat}&swlon=${swLon}&nelat=${neLat}&nelon=${neLon}&${filterParams}no_details=1&limit=${DEFAULT_LIST_LIMIT}&page=${page}&order_by=${orderBy}${nearParams}`;
    dispatch({ type: FETCHING_LIST_LOCATIONS });
    return getData(url)
      .then((data) =>
        dispatch({
          type: FETCHING_LIST_LOCATIONS_SUCCESS,
          locations: data.locations ?? [],
          pagy: data.pagy ?? null,
        }),
      )
      .catch(() => dispatch({ type: FETCHING_LIST_LOCATIONS_FAILURE }));
  };

export const fetchSelectedLocationDetails = (id) => (dispatch) => {
  return getData(`/locations/${id}.json?no_details=2`)
    .then((data) =>
      dispatch({
        type: FETCHING_SELECTED_LOCATION_DETAILS_SUCCESS,
        location: data,
      }),
    )
    .catch((err) => console.log(err));
};

export const updateBounds = (bounds) => (dispatch) => {
  dispatch({ type: UPDATE_BOUNDS, bounds });
};

export const triggerUpdateBounds = (bounds) => (dispatch) => {
  dispatch({
    type: UPDATE_BOUNDS,
    bounds: atLeastMinZoom(bounds),
    triggerUpdateBounds: true,
  });
};

export const selectLocationListFilterBy = (sortKey) => {
  return {
    type: SELECT_LOCATION_LIST_FILTER_BY,
    sortKey,
  };
};

export const getLocationsByRegion = (region) => (dispatch) => {
  const { lat, lon, effective_radius } = region;

  const getDelta = () => {
    switch (true) {
      case effective_radius > 301:
        return 14;
      case effective_radius >= 300:
        return 8;
      case effective_radius >= 250:
        return 7;
      case effective_radius >= 200:
        return 5.5;
      case effective_radius >= 150:
        return 4.5;
      case effective_radius >= 125:
        return 4;
      case effective_radius >= 100:
        return 3;
      case effective_radius >= 50:
        return 1.25;
      case effective_radius > 25:
        return 0.8;
      default:
        return 0.5;
    }
  };

  const delta = getDelta();
  const bounds = coordsToBounds({
    lat: parseFloat(lat),
    lon: parseFloat(lon),
    latDelta: delta,
    lonDelta: delta,
  });
  dispatch({ type: UPDATE_BOUNDS, bounds, triggerUpdateBounds: true });
};

export const getMapAreaMachineIds = () => (dispatch, getState) => {
  const { query, user } = getState();
  const { swLat, swLon, neLat, neLon } = query;
  const filterParams = buildFilterQueryString(query, user.id);
  const url = `/locations/within_bounding_box.json?swlat=${swLat}&swlon=${swLon}&nelat=${neLat}&nelon=${neLon}&${filterParams}machines_only=1`;
  return getData(url)
    .then((data) =>
      dispatch({
        type: FETCHING_MAP_AREA_MACHINE_IDS_SUCCESS,
        machineIds: data.machine_ids ?? [],
      }),
    )
    .catch(() => {});
};

// Convenience: re-fetch markers using the currently stored bounds + filters.
// Use this after filter changes instead of the old updateFilterLocations.
export const reloadMapMarkers = () => (dispatch, getState) => {
  const { swLat, swLon, neLat, neLon } = getState().query;
  dispatch(getMapMarkers({ swLat, swLon, neLat, neLon }));
};

export const setSelectedMapLocation = (id) => (dispatch) => {
  dispatch({ type: SET_SELECTED_MAP_LOCATION, id });
  if (id) {
    dispatch(fetchSelectedLocationDetails(id));
  }
};
