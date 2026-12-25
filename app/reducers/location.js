import {
  FETCHING_LOCATION,
  FETCHING_LOCATION_SUCCESS,
  FETCHING_LOCATION_FAILURE,
  LOCATION_METADATA_SUCCESS,
  FETCHING_LMX_SUCCESS,
  LMX_MUTATED,
  LOCATION_DETAILS_CONFIRMED,
  SET_SELECTED_LMX,
  LOCATION_MACHINE_REMOVED,
  ADDING_MACHINE_TO_LOCATION,
  MACHINE_ADDED_TO_LOCATION,
  MACHINE_ADDED_TO_LOCATION_FAILURE,
  UPDATING_LOCATION_DETAILS,
  LOCATION_DETAILS_UPDATED,
  FAILED_LOCATION_DETAILS_UPDATE,
  MACHINE_LIFE_LIST_STATUS_UPDATED,
  ADD_MACHINE_TO_LIST,
  REMOVE_MACHINE_FROM_LIST,
  CLEAR_SELECTED_STATE,
  SUGGESTING_LOCATION,
  LOCATION_SUGGESTED,
  RESET_SUGGEST_LOCATION,
  SUGGEST_LOCATION_FAILURE,
  SET_SELECTED_OPERATOR,
  SET_SELECTED_LOCATION_TYPE,
  IC_ENABLED_UPDATED,
  FAVORITE_LOCATION_ADDED,
  FAVORITE_LOCATION_REMOVED,
} from "../actions/types";

import { todayStr } from "../utils/dateUtils";

export const initialState = {
  isFetchingLocation: false,
  isFetchingLmx: false,
  lmxMutated: false,
  location: {},
  confirmationMessage: "",
  curLmx: null,
  addingMachineToLocation: false,
  updatingLocationDetails: false,
  machineList: [],
  operator: null,
  locationType: null,
  isSuggestingLocation: false,
  locationSuggested: false,
  suggestLocationError: "",
};

export default (state = initialState, action) => {
  switch (action.type) {
    case FETCHING_LOCATION:
      return {
        ...state,
        isFetchingLocation: true,
      };
    case FETCHING_LOCATION_SUCCESS:
      return {
        ...state,
        isFetchingLocation: false,
        lmxMutated: false,
        location: action.location,
      };
    case LOCATION_METADATA_SUCCESS:
      if (action.location.id !== state.location.id) return state;
      return {
        ...state,
        lmxMutated: false,
        location: {
          ...state.location,
          ...action.location,
          location_machine_xrefs: state.location.location_machine_xrefs,
        },
      };
    case FETCHING_LOCATION_FAILURE:
      return {
        ...state,
        isFetchingLocation: false,
        location:
          String(state.location.id) === String(action.id) ? state.location : {},
      };
    case FAVORITE_LOCATION_ADDED:
    case FAVORITE_LOCATION_REMOVED:
      if (
        action.id !== state.location.id ||
        typeof action.faveCount !== "number"
      )
        return state;
      return {
        ...state,
        location: { ...state.location, fave_count: action.faveCount },
      };
    case LOCATION_DETAILS_CONFIRMED:
      if (action.id !== state.location.id) return state;
      return {
        ...state,
        location: {
          ...state.location,
          last_updated_by_username: action.username,
          date_last_updated: todayStr(),
        },
      };
    case SET_SELECTED_LMX:
      return {
        ...state,
        isFetchingLmx: true,
        curLmx: action.lmx,
      };
    case LMX_MUTATED:
      return {
        ...state,
        lmxMutated: true,
      };
    case FETCHING_LMX_SUCCESS: {
      const location_machine_xrefs = state.location.location_machine_xrefs?.map(
        (m) =>
          m.id === action.lmx.id
            ? { ...m, updated_at: action.lmx.updated_at }
            : m,
      );
      return {
        ...state,
        isFetchingLmx: false,
        curLmx: action.lmx,
        location: {
          ...state.location,
          location_machine_xrefs,
        },
      };
    }
    case LOCATION_MACHINE_REMOVED: {
      if (action.location_id !== state.location.id) return state;
      const location_machine_xrefs =
        state.location.location_machine_xrefs.filter(
          (m) => m.id !== action.lmx,
        );

      return {
        ...state,
        curLmx: null,
        location: {
          ...state.location,
          last_updated_by_username: action.username,
          date_last_updated: todayStr(),
          location_machine_xrefs,
        },
      };
    }
    case IC_ENABLED_UPDATED: {
      const location_machine_xrefs = state.location.location_machine_xrefs.map(
        (m) => {
          if (m.id === action.machine.id) {
            return { ...m, ic_enabled: action.machine.ic_enabled };
          }
          return m;
        },
      );

      return {
        ...state,
        location: {
          ...state.location,
          location_machine_xrefs,
        },
      };
    }
    case MACHINE_LIFE_LIST_STATUS_UPDATED: {
      const location_machine_xrefs = state.location.location_machine_xrefs?.map(
        (m) =>
          m.machine_id === action.machineId
            ? { ...m, in_life_list: action.inList }
            : m,
      );

      return {
        ...state,
        location: {
          ...state.location,
          location_machine_xrefs,
        },
      };
    }
    case ADDING_MACHINE_TO_LOCATION:
      return {
        ...state,
        addingMachineToLocation: true,
      };
    case MACHINE_ADDED_TO_LOCATION:
      return {
        ...state,
        addingMachineToLocation: false,
      };
    case MACHINE_ADDED_TO_LOCATION_FAILURE:
      return {
        ...state,
        addingMachineToLocation: false,
      };
    case UPDATING_LOCATION_DETAILS:
      return {
        ...state,
        updatingLocationDetails: true,
      };
    case FAILED_LOCATION_DETAILS_UPDATE:
      return {
        ...state,
        updatingLocationDetails: false,
      };
    case LOCATION_DETAILS_UPDATED: {
      const {
        phone,
        website,
        description,
        operator_id,
        location_type_id,
        all_ages,
        payment_type,
      } = action.data.location;
      return {
        ...state,
        updatingLocationDetails: false,
        location: {
          ...state.location,
          last_updated_by_username: action.username,
          date_last_updated: todayStr(),
          phone,
          website,
          description,
          operator_id,
          location_type_id,
          all_ages,
          payment_type,
        },
      };
    }
    case ADD_MACHINE_TO_LIST:
      return {
        ...state,
        machineList: state.machineList.concat([action.machine]),
      };

    case REMOVE_MACHINE_FROM_LIST: {
      const { id } = action.machine;
      const machineList = state.machineList.filter((m) => m.id !== id);
      return {
        ...state,
        machineList,
      };
    }
    case CLEAR_SELECTED_STATE:
      return {
        ...state,
        machineList: [],
        operator: null,
        locationType: null,
      };
    case SUGGESTING_LOCATION:
      return {
        ...state,
        isSuggestingLocation: true,
        locationSuggested: false,
        suggestLocationError: "",
      };
    case LOCATION_SUGGESTED:
      return {
        ...state,
        isSuggestingLocation: false,
        locationSuggested: true,
      };
    case SUGGEST_LOCATION_FAILURE:
      return {
        ...state,
        isSuggestingLocation: false,
        locationSuggested: false,
        suggestLocationError: action.error,
      };
    case RESET_SUGGEST_LOCATION:
      return {
        ...state,
        isSuggestingLocation: false,
        locationSuggested: false,
        suggestLocationError: "",
      };
    case SET_SELECTED_OPERATOR:
      return {
        ...state,
        operator: action.id,
      };
    case SET_SELECTED_LOCATION_TYPE:
      return {
        ...state,
        locationType: action.id,
      };
    default:
      return state;
  }
};
