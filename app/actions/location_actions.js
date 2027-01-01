import {
  FETCHING_LOCATION,
  FETCHING_LOCATION_SUCCESS,
  FETCHING_LOCATION_FAILURE,
  LOCATION_METADATA_SUCCESS,
  FETCHING_LMX_SUCCESS,
  LOCATION_DETAILS_CONFIRMED,
  SET_SELECTED_LMX,
  LOCATION_MACHINE_REMOVED,
  ADDING_MACHINE_TO_LOCATION,
  MACHINE_ADDED_TO_LOCATION,
  MACHINE_ADDED_TO_LOCATION_FAILURE,
  UPDATING_LOCATION_DETAILS,
  LOCATION_DETAILS_UPDATED,
  FAILED_LOCATION_DETAILS_UPDATE,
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
  LMX_MUTATED,
} from "./types";

import { Alert } from "react-native";
import * as ImageManipulator from "expo-image-manipulator";
import {
  getData,
  postData,
  postFormData,
  putData,
  deleteData,
} from "../config/request";
import { alertWriteFailed } from "../utils/alertWriteFailed";
import { coordsToBounds } from "../utils/utilityFunctions";
import { triggerUpdateBounds } from "./locations_actions";

const alertDeleteFailed = (err) => alertWriteFailed("Delete failed", err);

export const fetchLocation = (id, userId) => (dispatch) => {
  dispatch({ type: FETCHING_LOCATION });

  const userIdParam = userId ? `&user_id=${userId}` : "";
  return getData(`/locations/${id}.json?no_details=1${userIdParam}`)
    .then((data) => dispatch(getLocationSuccess(data)))
    .catch(() => dispatch({ type: FETCHING_LOCATION_FAILURE, id }));
};

export const fetchUserHighScore = (userId) => (dispatch, getState) => {
  const { machine_id } = getState().location.curLmx;
  return getData(
    `/machine_score_xrefs/highest.json?by_user_id=${userId}&by_machine_id=${machine_id}`,
  );
};

export const fetchLocationMetadata = (id) => (dispatch) => {
  return getData(`/locations/${id}.json?metadata_only=1`).then((data) =>
    dispatch({ type: LOCATION_METADATA_SUCCESS, location: data }),
  );
};

export const fetchLmx = (lmxId, userId) => (dispatch) => {
  return getData(
    `/location_machine_xrefs/${lmxId}.json?user_id=${userId || 0}&all_scores=1`,
  ).then((data) =>
    dispatch({ type: FETCHING_LMX_SUCCESS, lmx: data.location_machine }),
  );
};

export const updateMap = (lat, lon, delta) => async (dispatch) => {
  const parsedLat = parseFloat(lat);
  const parsedLon = parseFloat(lon);
  // NaN bounds leave the Map stuck on its loading spinner
  if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLon)) return;
  const bounds = coordsToBounds({
    lat: parsedLat,
    lon: parsedLon,
    latDelta: delta,
    lonDelta: delta,
  });
  dispatch(triggerUpdateBounds(bounds));
};

export const getLocationSuccess = (data) => {
  return {
    type: FETCHING_LOCATION_SUCCESS,
    location: data,
  };
};

export const confirmLocationIsUpToDate = (body, id, username) => (dispatch) => {
  return putData(`/locations/${id}/confirm.json`, body)
    .then(
      () => {
        dispatch(locationDetailsConfirmed(username, id));
        dispatch(fetchLocationMetadata(id));
      },
      (err) => {
        throw err;
      },
    )
    .catch((err) => alertWriteFailed("Couldn't confirm location", err));
};

const locationDetailsConfirmed = (username, id) => {
  return {
    type: LOCATION_DETAILS_CONFIRMED,
    username,
    id,
  };
};

export const setCurrentMachine = (id) => (dispatch, getState) => {
  const { location } = getState().location;
  const location_machine_xrefs = location.location_machine_xrefs
    ? location.location_machine_xrefs
    : [];
  const lmx = location_machine_xrefs.find((machine) => machine.id === id);

  // TODO: Error handling for if no lmx comes back
  return dispatch({ type: SET_SELECTED_LMX, lmx });
};

export const addMachineCondition = (condition, lmx) => (dispatch, getState) => {
  const { email, authentication_token, id: userId } = getState().user;
  const body = {
    user_email: email,
    user_token: authentication_token,
    condition,
  };

  return putData(`/location_machine_xrefs/${lmx}.json`, body)
    .then(() => {
      dispatch({ type: LMX_MUTATED });
      dispatch(fetchLmx(lmx, userId));
      return true;
    })
    .catch((err) => {
      alertWriteFailed("Couldn't add comment", err);
      return false;
    });
};

export const addMachineScore = (score, lmx) => (dispatch, getState) => {
  const { email, authentication_token, id: userId } = getState().user;
  const body = {
    user_email: email,
    user_token: authentication_token,
    score,
    location_machine_xref_id: lmx,
  };

  return postData(`/machine_score_xrefs.json`, body)
    .then(() => {
      dispatch({ type: LMX_MUTATED });
      dispatch(fetchLmx(lmx, userId));
      return true;
    })
    .catch((err) => {
      alertWriteFailed("Couldn't add score", err);
      return false;
    });
};

export const addStandaloneScore =
  (machineId, score) => (dispatch, getState) => {
    const { email, authentication_token, id: userId } = getState().user;
    const body = {
      user_email: email,
      user_token: authentication_token,
      score,
      machine_id: machineId,
      user_id: userId,
    };
    return postData(`/machine_score_xrefs.json`, body);
  };

export const updateIcEnabled = (id, ic_enabled) => (dispatch, getState) => {
  const { email, authentication_token, id: userId } = getState().user;
  const body = {
    user_email: email,
    user_token: authentication_token,
    ...(ic_enabled !== undefined && { ic_enabled }),
  };
  return putData(`/location_machine_xrefs/${id}/ic_toggle.json`, body)
    .then((data) => {
      dispatch({ type: IC_ENABLED_UPDATED, machine: data.location_machine });
      dispatch({ type: LMX_MUTATED });
      dispatch(fetchLmx(id, userId));
    })
    .catch((err) => alertWriteFailed("Couldn't update Insider Connected", err));
};

export const removeMachineFromLocation =
  (curLmx, location_id) => (dispatch, getState) => {
    const { id: lmx, machine_id } = curLmx;
    const { email, authentication_token, username } = getState().user;
    const body = {
      user_email: email,
      user_token: authentication_token,
    };
    return deleteData(`/location_machine_xrefs/${lmx}.json`, body)
      .then(() => {
        dispatch(
          locationMachineRemoved(lmx, machine_id, location_id, username),
        );
        dispatch(fetchLocationMetadata(location_id));
      }, alertDeleteFailed)
      .catch((err) => console.log(err));
  };

export const locationMachineRemoved = (
  lmx,
  machine_id,
  location_id,
  username,
) => {
  return {
    type: LOCATION_MACHINE_REMOVED,
    lmx,
    machine_id,
    location_id,
    username,
  };
};

export const addMachineToLocation =
  (machine, condition, ic_enabled) => (dispatch, getState) => {
    dispatch({ type: ADDING_MACHINE_TO_LOCATION });

    const { id: machine_id } = machine;
    const { email, authentication_token } = getState().user;
    const { id: location_id } = getState().location.location;
    const body = {
      user_email: email,
      user_token: authentication_token,
      location_id,
      machine_id,
    };

    if (condition) body.condition = condition;

    return postData(`/location_machine_xrefs.json`, body)
      .then(
        ({ location_machine }) => {
          dispatch(machineAddedToLocation(location_id, machine_id));
          if (ic_enabled !== undefined) {
            dispatch(updateIcEnabled(location_machine.id, ic_enabled));
          }
        },
        (err) => {
          throw err;
        },
      )
      .catch((err) => {
        dispatch(addMachineToLocationFailure());
        alertWriteFailed("Couldn't add machine", err);
      });
  };

const machineAddedToLocation = (location_id, machine_id) => (dispatch) => {
  dispatch({ type: MACHINE_ADDED_TO_LOCATION, location_id, machine_id });
  dispatch(fetchLocation(location_id)).then(({ location }) => {
    if (location) return;
    Alert.alert(
      "Machine added",
      "The machine list couldn't refresh. Reopen this location to see it.",
    );
  });
};

export const addMachineToLocationFailure = () => (dispatch) => {
  dispatch({ type: MACHINE_ADDED_TO_LOCATION_FAILURE });
};

export const updateLocationDetails =
  (goBack, phone, website, description, allAges, paymentType) =>
  (dispatch, getState) => {
    dispatch({ type: UPDATING_LOCATION_DETAILS });

    const { email, authentication_token, username } = getState().user;
    const { locationType, operator, location } = getState().location;
    const location_type =
      locationType === -1
        ? ""
        : locationType
          ? locationType
          : location.location_type_id;
    const operator_id =
      operator === -1 ? "" : operator ? operator : location.operator_id;

    const { id } = location;
    const body = {
      user_email: email,
      user_token: authentication_token,
      phone,
      website,
      description,
      location_type,
      operator_id,
      all_ages: allAges ?? "",
      payment_type: paymentType ?? "",
    };

    return putData(`/locations/${id}.json`, body)
      .then((data) => dispatch(locationDetailsUpdated(goBack, data, username)))
      .catch((err) => {
        dispatch(updateLocationDetailsFailure());
        alertWriteFailed("Couldn't update location", err);
      });
  };

export const locationDetailsUpdated =
  (goBack, data, username) => (dispatch) => {
    dispatch({ type: LOCATION_DETAILS_UPDATED, data, username });
    dispatch(fetchLocationMetadata(data.location.id));
    goBack();
  };

export const updateLocationDetailsFailure = () => (dispatch) => {
  dispatch({ type: FAILED_LOCATION_DETAILS_UPDATE });
};

export const addMachineToList = (machine) => ({
  type: ADD_MACHINE_TO_LIST,
  machine,
});
export const removeMachineFromList = (machine) => ({
  type: REMOVE_MACHINE_FROM_LIST,
  machine,
});
export const clearSelectedState = () => ({ type: CLEAR_SELECTED_STATE });

export const suggestLocation = (locationDetails) => (dispatch, getState) => {
  dispatch({ type: SUGGESTING_LOCATION });

  const {
    email,
    authentication_token,
    lat,
    lon,
    locationTrackingServicesEnabled,
  } = getState().user;
  const { machineList, operator, locationType } = getState().location;

  const {
    locationName: location_name,
    street: location_street,
    city: location_city,
    state: location_state,
    zip: location_zip,
    country: location_country,
    phone: location_phone,
    website: location_website,
    description: location_comments,
    placeId: place_id,
    allAges,
    paymentType,
  } = locationDetails;

  const location_type = locationType > -1 ? locationType : null;
  const location_operator = operator > -1 ? operator : null;
  const location_machines = `${machineList
    .map((m) => m.nameManYear)
    .join(", ")},`;

  const body = {
    user_email: email,
    user_token: authentication_token,
    location_name,
    location_street,
    location_city,
    location_state,
    location_zip,
    location_country,
    location_phone,
    location_website,
    location_comments,
    location_type,
    location_operator,
    location_machines,
    place_id,
    location_all_ages: allAges ?? null,
    location_payment_type: paymentType ?? null,
  };

  if (locationTrackingServicesEnabled) {
    body.lat = lat;
    body.lon = lon;
  }

  return postData(`/locations/suggest.json`, body)
    .then(
      (response) => {
        if (response.errors) {
          throw new Error(response.errors);
        }
        dispatch(locationSuggested());
      },
      (err) => {
        throw err;
      },
    )
    .catch((err) => dispatch(suggestLocationFailure(err)));
};

export const locationSuggested = () => (dispatch) => {
  dispatch({ type: LOCATION_SUGGESTED });
};

export const suggestLocationFailure = (error) => (dispatch) => {
  dispatch({
    type: SUGGEST_LOCATION_FAILURE,
    error: typeof error === "string" ? error : String(error ?? ""),
  });
};

export const resetSuggestLocation = () => ({
  type: RESET_SUGGEST_LOCATION,
});

export const setSelectedOperator = (id) => {
  return {
    type: SET_SELECTED_OPERATOR,
    id,
  };
};

export const setSelectedLocationType = (id) => {
  return {
    type: SET_SELECTED_LOCATION_TYPE,
    id,
  };
};

export const fetchLocationPictures = (locationId) => () => {
  return getData(
    `/locations/${locationId}/picture_details.json?thumbnail=1`,
  ).then((data) => data.pictures ?? []);
};

export const uploadLocationPicture =
  (locationId, imageUri, imageWidth, imageHeight) =>
  async (dispatch, getState) => {
    const { email, authentication_token } = getState().user;

    const resize =
      imageWidth >= imageHeight
        ? { width: Math.min(imageWidth, 1200) }
        : { height: Math.min(imageHeight, 1200) };

    const { uri } = await ImageManipulator.manipulateAsync(
      imageUri,
      [{ resize }],
      { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG },
    );

    const formData = new FormData();
    formData.append("location_id", locationId);
    formData.append("user_email", email);
    formData.append("user_token", authentication_token);
    formData.append("photo", { uri, name: "photo.jpg", type: "image/jpeg" });
    return postFormData("/location_picture_xrefs.json", formData);
  };

export const deleteLocationPicture = (lpxId) => (dispatch, getState) => {
  const { email, authentication_token } = getState().user;
  const body = { user_email: email, user_token: authentication_token };
  return deleteData(`/location_picture_xrefs/${lpxId}.json`, body);
};

export const fetchLocationPictureFullRes = (lpxId) => () => {
  return getData(`/location_picture_xrefs/${lpxId}.json`).then(
    (data) => data.location_picture,
  );
};

export const deleteCondition = (conditionId, user) => (dispatch, getState) => {
  const body = {
    user_email: user.email,
    user_token: user.authentication_token,
  };
  const { id: lmxId } = getState().location.curLmx;
  const { id: userId } = getState().user;
  return deleteData(`/machine_conditions/${conditionId}.json`, body)
    .then(() => {
      dispatch({ type: LMX_MUTATED });
      dispatch(fetchLmx(lmxId, userId));
    }, alertDeleteFailed)
    .catch((err) => console.log(err));
};

export const editCondition =
  (conditionId, comment, user) => (dispatch, getState) => {
    const body = {
      user_email: user.email,
      user_token: user.authentication_token,
      comment,
    };
    const { id: lmxId } = getState().location.curLmx;
    const { id: userId } = getState().user;
    return putData(`/machine_conditions/${conditionId}.json`, body)
      .then(() => {
        dispatch({ type: LMX_MUTATED });
        dispatch(fetchLmx(lmxId, userId));
        return true;
      })
      .catch((err) => {
        alertWriteFailed("Couldn't update comment", err);
        return false;
      });
  };

export const deleteScore = (scoreId, user) => (dispatch, getState) => {
  const body = {
    user_email: user.email,
    user_token: user.authentication_token,
  };
  const { id: lmxId } = getState().location.curLmx;
  const { id: userId } = getState().user;
  return deleteData(`/machine_score_xrefs/${scoreId}.json`, body)
    .then(() => {
      dispatch({ type: LMX_MUTATED });
      dispatch(fetchLmx(lmxId, userId));
    }, alertDeleteFailed)
    .catch((err) => console.log(err));
};

export const editScore = (scoreId, score, user) => (dispatch, getState) => {
  const body = {
    user_email: user.email,
    user_token: user.authentication_token,
    score,
  };
  const { id: lmxId } = getState().location.curLmx;
  const { id: userId } = getState().user;
  return putData(`/machine_score_xrefs/${scoreId}.json`, body)
    .then(() => {
      dispatch({ type: LMX_MUTATED });
      dispatch(fetchLmx(lmxId, userId));
      return true;
    })
    .catch((err) => {
      alertWriteFailed("Couldn't update score", err);
      return false;
    });
};
