import { Location } from "expo-location/next";
import * as Application from "expo-application";
import store from "../store";
import { ACCOUNT_DISABLED } from "../actions/types";
import { todayStr } from "../utils/dateUtils";
import { getDistance } from "../utils/utilityFunctions";

const ACCOUNT_DISABLED_MSG =
  "Your account has been disabled. Please contact us if you think this is a mistake.";

const handleAccountDisabled = () => {
  store.dispatch({ type: ACCOUNT_DISABLED });
  throw ACCOUNT_DISABLED_MSG;
};

export const TIMEOUT_MSG =
  "Pinball Map took too long to respond. Please check your connection.";
export const NETWORK_MSG =
  "Couldn't reach Pinball Map. Please check your connection.";

const READ_TIMEOUT_MS = 30 * 1000;
const WRITE_TIMEOUT_MS = 20 * 1000;
const UPLOAD_TIMEOUT_MS = 90 * 1000;

const apiFetch = async (method, uri, { body, timeout, handleResponse }) => {
  const headers = {
    Accept: "application/json, text/plain, */*",
    AppVersion: Application.nativeApplicationVersion,
    "X-Api-Token": process.env.EXPO_PUBLIC_PBM_API_TOKEN,
  };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const signal = AbortSignal.timeout(timeout);

  let response;
  try {
    response = await fetch(global.API_URL + uri, {
      method,
      headers,
      signal,
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
  } catch {
    throw new Error(signal.aborted ? TIMEOUT_MSG : NETWORK_MSG);
  }

  // The signal also covers the body download, so reading it can time out too
  try {
    return await handleResponse(response);
  } catch (err) {
    if (signal.aborted) throw new Error(TIMEOUT_MSG);
    throw err;
  }
};

const handleWriteResponse = async (response) => {
  if (response.status === 403) handleAccountDisabled();

  let data;
  try {
    data = await response.json();
  } catch {
    throw "Something went wrong.";
  }

  if (data?.errors) throw data.errors;
  if (data?.error) throw data.error;
  if (!response.ok) throw "Something went wrong.";

  return data;
};

const writeData = (method, uri, body) =>
  apiFetch(method, uri, {
    body,
    timeout: WRITE_TIMEOUT_MS,
    handleResponse: handleWriteResponse,
  }).catch((err) =>
    Promise.reject(err instanceof Error ? err.message : String(err)),
  );

export const postData = (uri, body) => writeData("post", uri, body);

export const putData = (uri, body) => writeData("put", uri, body);

export const deleteData = (uri, body) => writeData("delete", uri, body);

export const getData = (uri, { timeout = READ_TIMEOUT_MS } = {}) =>
  apiFetch("get", uri, {
    timeout,
    handleResponse: (response) => {
      if (response.status === 200) return response.json();

      if (response.status === 403) handleAccountDisabled();

      throw new Error("API response was not ok");
    },
  });

// Event results are cached in memory to avoid refetching when the user toggles
// radius or returns to the Events screen without moving the map much
const EVENTS_CACHE_TTL_MS = 60 * 60 * 1000;
const EVENTS_SEARCH_CACHE_MAX = 20;
// Reuse a cached search if the map center is within this fraction of the radius
const EVENTS_CENTER_TOLERANCE = 0.1;
const KM_PER_MILE = 1.609344;

const eventsSearchCache = [];

const isFresh = (entry) => Date.now() - entry.fetchedAt < EVENTS_CACHE_TTL_MS;

export const getCachedEvents = (radius, distanceUnit, lat, lon, page = 1) => {
  const date_today = todayStr();
  const entry = eventsSearchCache.find((e) => {
    if (
      e.radius !== radius ||
      e.distanceUnit !== distanceUnit ||
      e.page !== page ||
      e.date !== date_today ||
      !isFresh(e)
    )
      return false;

    const miles = getDistance(e.lat, e.lon, lat, lon);
    const distance = distanceUnit === "k" ? miles * KM_PER_MILE : miles;
    return distance < radius * EVENTS_CENTER_TOLERANCE;
  });
  return entry?.data;
};

export const getEvents = (radius, distanceUnit, lat, lon, page = 1) => {
  const cached = getCachedEvents(radius, distanceUnit, lat, lon, page);
  if (cached) return Promise.resolve(cached);

  const date_today = todayStr();

  return getData(
    `/events.json?lat=${lat}&lon=${lon}&distance_unit=${distanceUnit}&radius=${radius}&start_date=${date_today}&page=${page}`,
  )
    .then((data) => {
      eventsSearchCache.unshift({
        radius,
        distanceUnit,
        lat,
        lon,
        page,
        date: date_today,
        data,
        fetchedAt: Date.now(),
      });
      eventsSearchCache.length = Math.min(
        eventsSearchCache.length,
        EVENTS_SEARCH_CACHE_MAX,
      );
      return data;
    })
    .catch((err) => Promise.reject(err));
};

export const postFormData = (uri, formData) => {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", global.API_URL + uri);
    xhr.setRequestHeader("Accept", "application/json");
    xhr.setRequestHeader("AppVersion", Application.nativeApplicationVersion);
    xhr.setRequestHeader("X-Api-Token", process.env.EXPO_PUBLIC_PBM_API_TOKEN);
    xhr.onload = () => {
      try {
        if (xhr.status === 403) handleAccountDisabled();
        const data = JSON.parse(xhr.responseText);
        if (data.errors) {
          reject(
            typeof data.errors === "object"
              ? data.errors.toString()
              : data.errors,
          );
        } else if (data.error) {
          reject(
            typeof data.error === "object" ? data.error.toString() : data.error,
          );
        } else {
          resolve(data);
        }
      } catch (e) {
        reject(e.toString());
      }
    };
    xhr.timeout = UPLOAD_TIMEOUT_MS;
    xhr.ontimeout = () => reject(TIMEOUT_MSG);
    xhr.onerror = () => reject(NETWORK_MSG);
    xhr.send(formData);
  });
};

export const getCurrentLocation = async () => {
  // Only prompts while the permission is undetermined.
  await Location.requestForegroundPermissions();
  // Waits up to `timeout` seconds for a fresh fix, then falls back to the
  // last known position. On Android it uses Google Play services when
  // present and the framework LocationManager otherwise (de-Googled phones).
  const position = await Location.getPosition({
    maxCachedAge: 60,
    timeout: 5,
  });
  if (!position) throw "Unable to determine your location";
  return position;
};
