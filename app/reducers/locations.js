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
  LOCATION_MACHINE_REMOVED,
  MACHINE_ADDED_TO_LOCATION,
  SET_SELECTED_MAP_LOCATION,
  FAVORITE_LOCATION_ADDED,
  FAVORITE_LOCATION_REMOVED,
} from "../actions/types";
import { LOCATION_SORT_NEAR } from "../utils/constants";

export const initialState = {
  isFetchingLocationTypes: false,
  locationTypes: [],
  isFetchingMarkers: false,
  mapMarkers: [],
  markersBounds: null,
  isFetchingList: false,
  listLocations: [],
  listPagy: null,
  listNeedsRefetch: false,
  selectedLocationListFilter: LOCATION_SORT_NEAR,
  selectedMapLocation: null,
  selectedMapLocationDetails: null,
};

export default (state = initialState, action) => {
  switch (action.type) {
    case FETCHING_LOCATION_TYPES:
      return {
        ...state,
        isFetchingLocationTypes: true,
      };
    case FETCHING_LOCATION_TYPES_SUCCESS:
      return {
        ...state,
        isFetchingLocationTypes: false,
        locationTypes: action.locationTypes,
      };
    case FETCHING_LOCATION_TYPES_FAILURE:
      return {
        ...state,
        isFetchingLocationTypes: false,
        locationTypes: [],
      };
    case FETCHING_MAP_MARKERS:
      return {
        ...state,
        isFetchingMarkers: true,
        markersBounds: action.bounds,
      };
    case FETCHING_MAP_MARKERS_SUCCESS:
      return {
        ...state,
        isFetchingMarkers: false,
        mapMarkers: action.features,
      };
    case FETCHING_MAP_MARKERS_FAILURE:
      return {
        ...state,
        isFetchingMarkers: false,
        mapMarkers: [],
        markersBounds: null,
      };
    case FETCHING_LIST_LOCATIONS:
      return {
        ...state,
        isFetchingList: true,
      };
    case FETCHING_LIST_LOCATIONS_SUCCESS:
      return {
        ...state,
        isFetchingList: false,
        listLocations: action.locations,
        listPagy: action.pagy,
        listNeedsRefetch: false,
      };
    case FETCHING_LIST_LOCATIONS_FAILURE:
      return {
        ...state,
        isFetchingList: false,
        listLocations: [],
        listPagy: null,
      };
    case FETCHING_SELECTED_LOCATION_DETAILS_SUCCESS:
      return {
        ...state,
        selectedMapLocationDetails: action.location,
      };
    case SELECT_LOCATION_LIST_FILTER_BY:
      return {
        ...state,
        selectedLocationListFilter: action.sortKey,
      };
    case LOCATION_MACHINE_REMOVED: {
      const { location_id } = action;
      const mapMarkers = state.mapMarkers.map((feature) => {
        if (feature.id === location_id) {
          return {
            ...feature,
            properties: {
              ...feature.properties,
              machine_count: feature.properties.machine_count - 1,
            },
          };
        }
        return feature;
      });
      return { ...state, mapMarkers, listNeedsRefetch: true };
    }
    case MACHINE_ADDED_TO_LOCATION: {
      const { location_id } = action;
      const mapMarkers = state.mapMarkers.map((feature) => {
        if (feature.id === location_id) {
          return {
            ...feature,
            properties: {
              ...feature.properties,
              machine_count: feature.properties.machine_count + 1,
            },
          };
        }
        return feature;
      });
      return { ...state, mapMarkers, listNeedsRefetch: true };
    }
    case FAVORITE_LOCATION_ADDED:
    case FAVORITE_LOCATION_REMOVED: {
      const { id, faveCount } = action;
      if (typeof faveCount !== "number") return state;
      const details = state.selectedMapLocationDetails;
      return {
        ...state,
        listLocations: state.listLocations.map((loc) =>
          loc.id === id ? { ...loc, fave_count: faveCount } : loc,
        ),
        selectedMapLocationDetails:
          details?.id === id ? { ...details, fave_count: faveCount } : details,
      };
    }
    case SET_SELECTED_MAP_LOCATION: {
      return {
        ...state,
        selectedMapLocation: action.id,
        selectedMapLocationDetails: action.id
          ? state.selectedMapLocationDetails
          : null,
      };
    }
    default:
      return state;
  }
};
