import { saveAuth } from "../config/authStorage";
import {
  FETCHING_LOCATION_TRACKING_ENABLED,
  FETCHING_LOCATION_TRACKING_SUCCESS,
  FETCHING_LOCATION_TRACKING_FAILURE,
  LOG_IN,
  LOG_OUT,
  LOGIN_LATER,
  FETCHING_FAVORITE_LOCATIONS_SUCCESS,
  FAVORITE_LOCATION_ADDED,
  FAVORITE_LOCATION_REMOVED,
  SELECT_FAVORITE_LOCATION_FILTER_BY,
  SUBMITTING_MESSAGE,
  MESSAGE_SUBMITTED,
  MESSAGE_SUBMISSION_FAILED,
  CLEAR_MESSAGE,
  SET_UNIT_PREFERENCE,
  HIDE_NO_LOCATION_TRACKING_MODAL,
  INITIAL_FETCHING_LOCATION_TRACKING_FAILURE,
  SET_LOCATION_SERVICES_ENABLED,
  SET_DISPLAY_INSIDER_CONNECTED_BADGE_PREFERENCE,
  SET_REMEMBER_MACHINE_SORT_PREFERENCE,
  SET_LAST_MACHINE_SORT_ORDER,
  ACCOUNT_DISABLED,
  FETCHING_LIFE_LIST_MACHINE_IDS_SUCCESS,
  SET_UPDATE_AVAILABLE,
  SET_VIEWER_COUNTRY,
} from "../actions/types";
import { getDeviceRegion } from "../utils/utilityFunctions";
import { LOCATION_SORT_NEAR } from "../utils/constants";

export const initialState = {
  isFetchingLocationTrackingEnabled: false,
  lat: null,
  lon: null,
  locationTrackingServicesEnabled: false,
  loggedIn: false,
  loginLater: false,
  authentication_token: "",
  email: "",
  id: null,
  username: "",
  faveLocations: [],
  selectedFavoriteLocationFilter: LOCATION_SORT_NEAR,
  lifeListMachineIds: [],
  lifeListFetched: false,
  submittingMessage: false,
  confirmationMessage1: "",
  confirmationMessage2: "",
  unitPreference: 0,
  displayInsiderConnectedBadgePreference: false,
  rememberMachineSortPreference: false,
  lastMachineSortOrder: "alpha",
  showNoLocationTrackingModal: false,
  isLocationServicesEnabled: true,
  accountDisabled: false,
  updateAvailable: false,
  viewerCountry: getDeviceRegion(),
};

export default (state = initialState, action) => {
  switch (action.type) {
    case SET_LOCATION_SERVICES_ENABLED:
      return {
        ...state,
        isLocationServicesEnabled: action.isFetchingLocationTrackingEnabled,
      };
    case FETCHING_LOCATION_TRACKING_ENABLED:
      return {
        ...state,
        isFetchingLocationTrackingEnabled: true,
      };
    case FETCHING_LOCATION_TRACKING_SUCCESS:
      return {
        ...state,
        isFetchingLocationTrackingEnabled: false,
        lat: Number(action.lat),
        lon: Number(action.lon),
        locationTrackingServicesEnabled: true,
        isLocationServicesEnabled: true,
      };
    case INITIAL_FETCHING_LOCATION_TRACKING_FAILURE: {
      return {
        ...state,
        isFetchingLocationTrackingEnabled: false,
        lat: Number(action.lat),
        lon: Number(action.lon),
        locationTrackingServicesEnabled: false,
      };
    }
    case FETCHING_LOCATION_TRACKING_FAILURE:
      return {
        ...state,
        showNoLocationTrackingModal: true,
        locationTrackingServicesEnabled: false,
      };
    case HIDE_NO_LOCATION_TRACKING_MODAL:
      return {
        ...state,
        showNoLocationTrackingModal: false,
      };
    case LOG_IN: {
      if (!action.credentials) return state;

      saveAuth(action.credentials);

      return {
        ...state,
        loggedIn: true,
        authentication_token: action.credentials.authentication_token,
        email: action.credentials.email,
        id: action.credentials.id,
        username: action.credentials.username,
      };
    }
    case LOG_OUT: {
      saveAuth({ loggedIn: false });

      return {
        ...state,
        loggedIn: false,
        loginLater: false,
        authentication_token: "",
        email: "",
        id: null,
        username: "",
        faveLocations: [],
        accountDisabled: false,
        lifeListMachineIds: [],
        lifeListFetched: false,
      };
    }
    case LOGIN_LATER: {
      saveAuth({ loggedIn: false });

      return {
        ...state,
        loginLater: true,
      };
    }
    case FETCHING_FAVORITE_LOCATIONS_SUCCESS:
      return {
        ...state,
        faveLocations: action.faveLocations,
      };
    case FAVORITE_LOCATION_ADDED:
      return {
        ...state,
        addingFavoriteLocation: false,
        favoriteModalText: "Successfully added location to your saved list",
      };
    case FAVORITE_LOCATION_REMOVED:
      return {
        ...state,
        removingFavoriteLocation: false,
        favoriteModalText: "Successfully removed location from your saved list",
        faveLocations: state.faveLocations.filter(
          (location) => location.location_id !== action.id,
        ),
      };
    case SELECT_FAVORITE_LOCATION_FILTER_BY:
      return {
        ...state,
        selectedFavoriteLocationFilter: action.sortKey,
      };
    case SUBMITTING_MESSAGE:
      return {
        ...state,
        submittingMessage: true,
      };
    case MESSAGE_SUBMITTED:
      return {
        ...state,
        submittingMessage: false,
        confirmationMessage1: "Thanks for the message!",
        confirmationMessage2:
          "We'll try to respond soon. Check your spam folder or whitelist admin@pinballmap.com",
      };
    case MESSAGE_SUBMISSION_FAILED:
      return {
        ...state,
        submittingMessage: false,
      };
    case CLEAR_MESSAGE:
      return {
        ...state,
        confirmationMessage1: "",
        confirmationMessage2: "",
      };
    case SET_UNIT_PREFERENCE:
      return {
        ...state,
        unitPreference: action.unitPreference,
      };
    case SET_DISPLAY_INSIDER_CONNECTED_BADGE_PREFERENCE:
      return {
        ...state,
        displayInsiderConnectedBadgePreference:
          action.displayInsiderConnectedBadge,
      };
    case SET_REMEMBER_MACHINE_SORT_PREFERENCE:
      return {
        ...state,
        rememberMachineSortPreference: action.rememberMachineSortPreference,
      };
    case SET_LAST_MACHINE_SORT_ORDER:
      return {
        ...state,
        lastMachineSortOrder: action.lastMachineSortOrder,
      };
    case ACCOUNT_DISABLED:
      return {
        ...state,
        accountDisabled: true,
      };
    case FETCHING_LIFE_LIST_MACHINE_IDS_SUCCESS:
      return {
        ...state,
        lifeListMachineIds: action.lifeListMachineIds,
        lifeListFetched: true,
      };
    case SET_UPDATE_AVAILABLE:
      return {
        ...state,
        updateAvailable: action.updateAvailable,
      };
    case SET_VIEWER_COUNTRY:
      return {
        ...state,
        viewerCountry: action.viewerCountry,
      };
    default:
      return state;
  }
};
