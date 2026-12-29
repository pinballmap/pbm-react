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
  FETCHING_LIFE_LIST_MACHINE_IDS_SUCCESS,
  MACHINE_LIFE_LIST_STATUS_UPDATED,
  SET_UPDATE_AVAILABLE,
  SET_VIEWER_COUNTRY,
} from "./types";
import { getCurrentLocation, getData, postData } from "../config/request";
import { reloadMapMarkers, triggerUpdateBounds } from "./locations_actions";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { alertWriteFailed } from "../utils/alertWriteFailed";
import { coordsToBounds } from "../utils/utilityFunctions";
import { retrieveItem, storeItem } from "../config/utils";
import { Location } from "expo-location/next";
import * as Application from "expo-application";
import { Platform } from "react-native";
import {
  KEY_DISPLAY_INSIDER_CONNECTED_BADGE_PREFERENCE,
  KEY_REMEMBER_MACHINE_SORT_PREFERENCE,
  KEY_LAST_MACHINE_SORT_ORDER,
  KEY_VIEWER_COUNTRY,
} from "../utils/constants";

export const fetchCurrentLocation = (isInitialLoad) => (dispatch, getState) => {
  dispatch({ type: FETCHING_LOCATION_TRACKING_ENABLED });

  return Promise.resolve()
    .then(() => {
      const isLocationServicesEnabled = Location.hasLocationServicesEnabled();
      dispatch({
        type: SET_LOCATION_SERVICES_ENABLED,
        isLocationServicesEnabled,
      });

      if (isLocationServicesEnabled) return getCurrentLocation();
      return Promise.reject();
    })
    .then(
      (data) => {
        dispatch(updateViewerCountry(data.coordinates));
        return dispatch(getLocationTrackingEnabledSuccess(data));
      },
      async () => {
        let coords = {};
        if (isInitialLoad) {
          const coordsFromStorage = (await retrieveItem("lastCoords")) ?? {};
          coords =
            coordsFromStorage.lat && coordsFromStorage.lon
              ? coordsFromStorage
              : { lat: 45.51322, lon: -122.6587 };
          dispatch(getInitialLocationTrackingEnabledFailure(coords));
        } else {
          dispatch(getLocationTrackingEnabledFailure());
        }
        return coords;
      },
    )
    .then(({ lat, lon }) => {
      // The initial centering only applies if nothing has positioned the map
      // yet. On a cold start restored to LocationDetails, backing out to the
      // map can set it to that location before the GPS fix arrives.
      if (isInitialLoad && getState().query.swLat !== null) return;
      if (lat && lon) {
        const bounds = coordsToBounds({ lat, lon });
        dispatch(triggerUpdateBounds(bounds, true));
      }
    })
    .catch((err) => console.log(err));
};

export const getLocationTrackingEnabledSuccess = (data) => {
  return {
    type: FETCHING_LOCATION_TRACKING_SUCCESS,
    lat: data.coordinates.latitude,
    lon: data.coordinates.longitude,
  };
};

export const getInitialLocationTrackingEnabledFailure = ({ lat, lon }) => {
  return {
    type: INITIAL_FETCHING_LOCATION_TRACKING_FAILURE,
    lat,
    lon,
  };
};

export const getLocationTrackingEnabledFailure = () => ({
  type: FETCHING_LOCATION_TRACKING_FAILURE,
});

export const setViewerCountry = (viewerCountry) => ({
  type: SET_VIEWER_COUNTRY,
  viewerCountry,
});

let viewerCountryGeocoded = false;

const updateViewerCountry = (coordinates) => (dispatch) => {
  if (viewerCountryGeocoded) return;
  viewerCountryGeocoded = true;

  Location.reverseGeocode(coordinates)
    .then(([address]) => {
      const viewerCountry = address?.isoCountryCode?.toUpperCase();
      if (!viewerCountry) return;
      storeItem(KEY_VIEWER_COUNTRY, viewerCountry);
      dispatch(setViewerCountry(viewerCountry));
    })
    .catch(() => {
      viewerCountryGeocoded = false;
    });
};

export const hideNoLocationTrackingModal = () => ({
  type: HIDE_NO_LOCATION_TRACKING_MODAL,
});

export const login = (credentials) => {
  if (process.env.EXPO_PUBLIC_STORE_TESTERS.includes(credentials.username)) {
    global.API_URL = process.env.EXPO_PUBLIC_STAGING_API_URL;
  }
  return {
    type: LOG_IN,
    credentials,
  };
};

export const logout = () => (dispatch, getState) => {
  // Go back to standard API on logout in case we were pointing to the staging API
  global.API_URL = process.env.EXPO_PUBLIC_API_URL;

  const { notInLifeListFilter, viewByFavoriteLocations } = getState().query;
  dispatch({ type: LOG_OUT });
  if (notInLifeListFilter || viewByFavoriteLocations)
    dispatch(reloadMapMarkers());
};

export const loginLater = () => {
  return {
    type: LOGIN_LATER,
  };
};

export const updateEmail = (email, currentPassword) => (dispatch, getState) => {
  const { id, authentication_token, username } = getState().user;
  return postData(`/users/${id}/update_email.json`, {
    user_token: authentication_token,
    email,
    current_password: currentPassword,
  }).then(() => {
    dispatch(login({ authentication_token, email, id, username }));
  });
};

export const getFavoriteLocations = (id) => (dispatch) => {
  return getData(`/users/${id}/list_fave_locations.json`)
    .then((data) => dispatch(getFavoriteLocationsSuccess(data)))
    .catch((err) => console.log(err));
};

export const getFavoriteLocationsSuccess = (data) => {
  return {
    type: FETCHING_FAVORITE_LOCATIONS_SUCCESS,
    faveLocations: data.user_fave_locations,
  };
};

export const addFavoriteLocation = (location_id) => (dispatch, getState) => {
  const { email, authentication_token, id } = getState().user;
  const body = {
    user_email: email,
    user_token: authentication_token,
    location_id,
  };

  return postData(`/users/${id}/add_fave_location.json`, body)
    .then(
      (data) => dispatch(favoriteLocationAdded(location_id, data.fave_count)),
      (err) => {
        if (
          typeof err === "string" &&
          err.includes("already saved as a fave")
        ) {
          return;
        }
        alertWriteFailed("Couldn't save location", err);
        throw err;
      },
    )
    .then(() => dispatch(getFavoriteLocations(id)));
};

export const favoriteLocationAdded = (id, faveCount) => {
  return {
    type: FAVORITE_LOCATION_ADDED,
    id,
    faveCount,
  };
};

export const removeFavoriteLocation = (location_id) => (dispatch, getState) => {
  const { email, authentication_token, id } = getState().user;
  const body = {
    user_email: email,
    user_token: authentication_token,
    location_id,
  };

  return postData(`/users/${id}/remove_fave_location.json`, body).then(
    (data) => {
      dispatch(favoriteLocationRemoved(location_id, data.fave_count));
      return true;
    },
    (err) => {
      alertWriteFailed("Couldn't remove saved location", err);
      return false;
    },
  );
};

export const favoriteLocationRemoved = (id, faveCount) => {
  return {
    type: FAVORITE_LOCATION_REMOVED,
    id,
    faveCount,
  };
};

export const selectFavoriteLocationFilterBy = (sortKey) => {
  return {
    type: SELECT_FAVORITE_LOCATION_FILTER_BY,
    sortKey,
  };
};

export const submitMessage =
  ({ name, email, message, locationName }) =>
  (dispatch, getState) => {
    dispatch({ type: SUBMITTING_MESSAGE });

    const messageWithLocationName = locationName
      ? `${message} \n\n Location Name: ${locationName}`
      : message;
    const {
      email: user_email,
      authentication_token,
      lat,
      lon,
      locationTrackingServicesEnabled,
    } = getState().user;
    const body = {
      message: messageWithLocationName,
      name,
      email,
    };

    if (authentication_token) {
      ((body.user_token = authentication_token),
        (body.user_email = user_email));
    }

    if (locationTrackingServicesEnabled) {
      body.lat = lat;
      body.lon = lon;
    }

    return postData(`/regions/contact.json`, body)
      .then(() => dispatch(messageSubmitted()))
      .catch((err) => {
        dispatch(messageSubmissionFailed(err));
        alertWriteFailed("Couldn't send message", err);
      });
  };

export const messageSubmitted = () => {
  return { type: MESSAGE_SUBMITTED };
};

export const clearMessage = () => ({ type: CLEAR_MESSAGE });

export const messageSubmissionFailed = (err) => {
  console.log(err);
  return { type: MESSAGE_SUBMISSION_FAILED };
};

export const setUnitPreference = (unitPreference) => {
  AsyncStorage.setItem("unitPreference", JSON.stringify(!!unitPreference));
  return {
    type: SET_UNIT_PREFERENCE,
    unitPreference,
  };
};

export const setDisplayInsiderConnectedBadge = (
  displayInsiderConnectedBadge,
) => {
  AsyncStorage.setItem(
    KEY_DISPLAY_INSIDER_CONNECTED_BADGE_PREFERENCE,
    JSON.stringify(!!displayInsiderConnectedBadge),
  );
  return {
    type: SET_DISPLAY_INSIDER_CONNECTED_BADGE_PREFERENCE,
    displayInsiderConnectedBadge,
  };
};

export const setRememberMachineSortPreference = (
  rememberMachineSortPreference,
) => {
  AsyncStorage.setItem(
    KEY_REMEMBER_MACHINE_SORT_PREFERENCE,
    JSON.stringify(!!rememberMachineSortPreference),
  );
  return {
    type: SET_REMEMBER_MACHINE_SORT_PREFERENCE,
    rememberMachineSortPreference,
  };
};

export const setLastMachineSortOrder = (lastMachineSortOrder) => {
  AsyncStorage.setItem(
    KEY_LAST_MACHINE_SORT_ORDER,
    JSON.stringify(lastMachineSortOrder),
  );
  return {
    type: SET_LAST_MACHINE_SORT_ORDER,
    lastMachineSortOrder,
  };
};

export const fetchLifeListMachineIds = () => (dispatch, getState) => {
  const { id } = getState().user;
  if (!id) return Promise.resolve();

  return getData(`/users/${id}/profile_info.json?life_list_ids_only=1`)
    .then((data) => {
      const lifeListMachineIds = data.profile_info?.life_list_machine_ids || [];
      dispatch(fetchLifeListMachineIdsSuccess(lifeListMachineIds));
    })
    .catch((err) => console.log(err));
};

export const fetchLifeListMachineIdsSuccess = (lifeListMachineIds) => ({
  type: FETCHING_LIFE_LIST_MACHINE_IDS_SUCCESS,
  lifeListMachineIds,
});

export const fetchMachineLifeListStatus = (machineId, userId) => () => {
  return getData(
    `/users/life_list_info.json?by_machine_id=${machineId}&by_user_id=${userId}`,
  ).then((data) => data.life_list_info);
};

export const addMachineToLifeList = (machineId) => (dispatch, getState) => {
  const { email, authentication_token, id } = getState().user;
  const body = {
    user_email: email,
    user_token: authentication_token,
    machine_id: machineId,
  };
  return postData(`/users/${id}/add_life_list_machine.json`, body).then(
    (data) => {
      dispatch({
        type: MACHINE_LIFE_LIST_STATUS_UPDATED,
        machineId,
        inList: true,
      });
      return data;
    },
  );
};

export const removeMachineFromLifeList =
  (machineId) => (dispatch, getState) => {
    const { email, authentication_token, id } = getState().user;
    const body = {
      user_email: email,
      user_token: authentication_token,
      machine_id: machineId,
    };
    return postData(`/users/${id}/remove_life_list_machine.json`, body).then(
      (data) => {
        dispatch({
          type: MACHINE_LIFE_LIST_STATUS_UPDATED,
          machineId,
          inList: false,
        });
        return data;
      },
    );
  };

const isOlderVersion = (current, latest) => {
  const a = current.split(".").map(Number);
  const b = latest.split(".").map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] || 0) - (b[i] || 0);
    if (diff !== 0) return diff < 0;
  }
  return false;
};

export const checkAppVersion = () => (dispatch) => {
  const currentVersion = Application.nativeApplicationVersion;
  if (!currentVersion) return Promise.resolve();

  return getData("/app_versions.json")
    .then((data) => {
      const latest = data?.[Platform.OS]?.latest;
      if (!latest) return;
      dispatch({
        type: SET_UPDATE_AVAILABLE,
        updateAvailable: isOlderVersion(currentVersion, latest),
      });
    })
    .catch(() => {});
};
