import React, { useCallback, useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { AppState, Animated, Platform, StyleSheet, Text } from "react-native";
import { connect } from "react-redux";
import {
  getRegions,
  getRegionsSuccess,
  fetchLocationTypes,
  getLocationTypeSuccess,
  fetchMachines,
  getMachinesSuccess,
  fetchOperators,
  getOperatorsSuccess,
  setUnitPreference,
  setDisplayInsiderConnectedBadge,
  setRememberMachineSortPreference,
  setLastMachineSortOrder,
  setViewerCountry,
  setSelectedActivitiesFilter,
  setSelectedLocationActivitiesFilter,
  setActivityMachinesFilter,
  setActivityBtnIdx,
  checkAppVersion,
} from "../actions";
import * as SplashScreen from "expo-splash-screen";
import { ActivityIndicator } from "../components";
import { getData } from "../config/request";
import { retrieveItem, storeItem } from "../config/utils";
import {
  KEY_DISPLAY_INSIDER_CONNECTED_BADGE_PREFERENCE,
  KEY_REMEMBER_MACHINE_SORT_PREFERENCE,
  KEY_LAST_MACHINE_SORT_ORDER,
  KEY_VIEWER_COUNTRY,
} from "../utils/constants";
import {
  CACHE_KEY_REGIONS,
  CACHE_KEY_REGIONS_TIMESTAMP,
  CACHE_KEY_MACHINES,
  CACHE_KEY_MACHINES_TIMESTAMP,
  CACHE_KEY_LOCATION_TYPES,
  CACHE_KEY_LOCATION_TYPES_TIMESTAMP,
  CACHE_KEY_OPERATORS,
  CACHE_KEY_OPERATORS_TIMESTAMP,
} from "../utils/constants";

const ONE_HOUR_MS = 60 * 60 * 1000;
const RESOURCE_TIMEOUT_MS = 60 * 1000;
const STARTUP_WAIT_MS = 3 * 1000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Lists loaded since launch, so a slow cache read can't replace fresher data
const loadedTypes = new Set();

const RESOURCE_CONFIGS = [
  {
    statusType: "regions",
    url: "/regions.json",
    cacheKey: CACHE_KEY_REGIONS,
    timestampKey: CACHE_KEY_REGIONS_TIMESTAMP,
    extract: (apiData) => apiData.regions,
  },
  {
    statusType: "machines",
    url: "/machines.json?no_details=1&lmx_count=1",
    cacheKey: CACHE_KEY_MACHINES,
    timestampKey: CACHE_KEY_MACHINES_TIMESTAMP,
    extract: (apiData) => apiData.machines,
  },
  {
    statusType: "location_types",
    url: "/location_types.json",
    cacheKey: CACHE_KEY_LOCATION_TYPES,
    timestampKey: CACHE_KEY_LOCATION_TYPES_TIMESTAMP,
    extract: (apiData) => apiData.location_types,
  },
  {
    statusType: "operators",
    url: "/operators.json?no_details=1",
    cacheKey: CACHE_KEY_OPERATORS,
    timestampKey: CACHE_KEY_OPERATORS_TIMESTAMP,
    extract: (apiData) => apiData.operators,
  },
];

// Checks statuses.json and loads each resource from cache if up-to-date,
// or fetches fresh from the network if stale/missing. The loaders map each
// statusType to a dispatch function that accepts the raw data array.
const checkAndRefreshCachedData = async (loaders) => {
  const statusData = await getData("/statuses.json");
  const serverTimestamps = Object.fromEntries(
    statusData.statuses.map((s) => [s.status_type, s.updated_at]),
  );

  await Promise.all(
    RESOURCE_CONFIGS.map(async (resource) => {
      const serverTimestamp = serverTimestamps[resource.statusType];
      const cachedTimestamp = await retrieveItem(resource.timestampKey);

      if (cachedTimestamp === serverTimestamp) {
        const cachedData = await retrieveItem(resource.cacheKey);
        if (cachedData) {
          loadedTypes.add(resource.statusType);
          loaders[resource.statusType](cachedData);
          return;
        }
      }

      const apiData = await getData(resource.url, {
        timeout: RESOURCE_TIMEOUT_MS,
      });
      const extracted = resource.extract(apiData);
      await Promise.all([
        storeItem(resource.cacheKey, extracted),
        storeItem(resource.timestampKey, serverTimestamp),
      ]);
      loadedTypes.add(resource.statusType);
      loaders[resource.statusType](extracted);
    }),
  );
};

// Loads whatever is saved, even if outdated, skipping lists that are already
// loaded. Resolves to whether every list is now available.
const loadCachedData = async (loaders) => {
  await Promise.all(
    RESOURCE_CONFIGS.map(async ({ statusType, cacheKey }) => {
      const cachedData = await retrieveItem(cacheKey);
      if (!cachedData || loadedTypes.has(statusType)) return;
      loadedTypes.add(statusType);
      loaders[statusType](cachedData);
    }),
  );
  return RESOURCE_CONFIGS.every(({ statusType }) =>
    loadedTypes.has(statusType),
  );
};

const AppWrapper = ({
  children,
  accountDisabled,
  getRegions,
  getLocationTypes,
  getMachines,
  getOperators,
  setUnitPreference,
  setDisplayInsiderConnectedBadge,
  setRememberMachineSortPreference,
  setLastMachineSortOrder,
  setViewerCountry,
  setSelectedActivitiesFilter,
  setSelectedLocationActivitiesFilter,
  setActivityMachinesFilter,
  setActivityBtnIdx,
  loadRegionsFromCache,
  loadMachinesFromCache,
  loadLocationTypesFromCache,
  loadOperatorsFromCache,
  checkAppVersion,
}) => {
  const [loading, setIsLoading] = useState(true);
  const flashOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!accountDisabled) return;
    Animated.sequence([
      Animated.timing(flashOpacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.delay(4000),
      Animated.timing(flashOpacity, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }),
    ]).start();
  }, [accountDisabled]);

  // Global variable to let us swap out to use the staging server if a store tester logs in
  global.API_URL = process.env.EXPO_PUBLIC_API_URL;

  const appStateRef = useRef(AppState.currentState);
  const lastStatusCheckRef = useRef(null);

  const loaded = async () => {
    await SplashScreen.hideAsync();
    setIsLoading(false);
  };

  const loaders = {
    regions: loadRegionsFromCache,
    machines: loadMachinesFromCache,
    location_types: loadLocationTypesFromCache,
    operators: loadOperatorsFromCache,
  };

  const refreshData = useCallback(async () => {
    checkAppVersion();
    try {
      await checkAndRefreshCachedData(loaders);
    } catch (e) {
      // statuses.json unavailable or another error — use the saved lists and
      // fall back to full fetch
      await loadCachedData(loaders);
      await Promise.allSettled([
        getRegions("/regions.json"),
        getLocationTypes("/location_types.json"),
        getMachines("/machines.json?no_details=1&lmx_count=1"),
        getOperators("/operators.json?no_details=1"),
      ]);
    }
  }, []);

  useEffect(() => {
    async function initialize() {
      retrieveItem("unitPreference").then((unitPreference) =>
        setUnitPreference(!!unitPreference),
      );
      retrieveItem(KEY_DISPLAY_INSIDER_CONNECTED_BADGE_PREFERENCE).then(
        (displayInsiderConnectedPreference) =>
          setDisplayInsiderConnectedBadge(!!displayInsiderConnectedPreference),
      );
      retrieveItem(KEY_REMEMBER_MACHINE_SORT_PREFERENCE).then(
        (rememberMachineSortPreference) =>
          setRememberMachineSortPreference(!!rememberMachineSortPreference),
      );
      retrieveItem(KEY_LAST_MACHINE_SORT_ORDER).then(
        (lastMachineSortOrder) =>
          lastMachineSortOrder && setLastMachineSortOrder(lastMachineSortOrder),
      );
      retrieveItem(KEY_VIEWER_COUNTRY).then(
        (viewerCountry) => viewerCountry && setViewerCountry(viewerCountry),
      );

      const savedActivities = (await retrieveItem("selectedActivities")) || [];
      if (savedActivities.length > 0) {
        setSelectedActivitiesFilter(savedActivities);
      }

      const savedActivityMachines =
        (await retrieveItem("selectedActivityMachines")) || [];
      if (savedActivityMachines.length > 0) {
        setActivityMachinesFilter(savedActivityMachines);
      }

      const savedActivityBtnIdx = await retrieveItem("activityBtnIdx");
      if (savedActivityBtnIdx !== null) {
        setActivityBtnIdx(Number(savedActivityBtnIdx));
      }

      const savedLocationActivities =
        (await retrieveItem("selectedLocationActivities")) || [];
      if (savedLocationActivities.length > 0) {
        setSelectedLocationActivitiesFilter(savedLocationActivities);
      }

      const refresh = refreshData().finally(() => {
        lastStatusCheckRef.current = Date.now();
      });
      try {
        const refreshed = await Promise.race([
          refresh.then(() => true),
          sleep(STARTUP_WAIT_MS),
        ]);
        // Open with the saved lists and let the refresh finish in the
        // background. A first launch has none saved, so it has to wait.
        if (!refreshed && !(await loadCachedData(loaders))) await refresh;
      } finally {
        loaded();
      }
    }

    initialize();
  }, []);

  useEffect(() => {
    const handleAppStateChange = (nextAppState) => {
      if (
        appStateRef.current.match(/inactive|background/) &&
        nextAppState === "active" &&
        lastStatusCheckRef.current &&
        Date.now() - lastStatusCheckRef.current >= ONE_HOUR_MS
      ) {
        refreshData().then(() => {
          lastStatusCheckRef.current = Date.now();
        });
      }
      appStateRef.current = nextAppState;
    };

    const subscription = AppState.addEventListener(
      "change",
      handleAppStateChange,
    );
    return () => subscription.remove();
  }, [refreshData]);

  if (loading) return <ActivityIndicator />;

  return (
    <>
      <Animated.View
        style={[s.disabledBanner, { opacity: flashOpacity }]}
        pointerEvents="none"
      >
        <Text style={[s.disabledBannerText, s.bold]}>
          Your account has been disabled. Please contact us if you think this is
          a mistake.
        </Text>
      </Animated.View>
      {children}
    </>
  );
};

const s = StyleSheet.create({
  bold: {
    fontFamily: "Nunito",
    fontWeight: "700",
  },
  disabledBanner: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: "#b91c1c",
    paddingTop: Platform.OS === "ios" ? 50 : 36,
    paddingHorizontal: 16,
    paddingBottom: 10,
    zIndex: 999,
  },
  disabledBannerText: {
    color: "#fff",
    fontSize: 14,
    textAlign: "center",
  },
});

AppWrapper.propTypes = {
  children: PropTypes.node,
  accountDisabled: PropTypes.bool,
  getRegions: PropTypes.func,
  getLocationTypes: PropTypes.func,
  getMachines: PropTypes.func,
  getOperators: PropTypes.func,
  loadRegionsFromCache: PropTypes.func,
  loadMachinesFromCache: PropTypes.func,
  loadLocationTypesFromCache: PropTypes.func,
  loadOperatorsFromCache: PropTypes.func,
  checkAppVersion: PropTypes.func,
  setViewerCountry: PropTypes.func,
};

const mapDispatchToProps = (dispatch) => ({
  getRegions: (url) => dispatch(getRegions(url)),
  getLocationTypes: (url) => dispatch(fetchLocationTypes(url)),
  getMachines: (url) => dispatch(fetchMachines(url)),
  getOperators: (url) => dispatch(fetchOperators(url)),
  setUnitPreference: (pref) => dispatch(setUnitPreference(pref)),
  setDisplayInsiderConnectedBadge: (pref) =>
    dispatch(setDisplayInsiderConnectedBadge(pref)),
  setRememberMachineSortPreference: (pref) =>
    dispatch(setRememberMachineSortPreference(pref)),
  setLastMachineSortOrder: (sortOrder) =>
    dispatch(setLastMachineSortOrder(sortOrder)),
  setViewerCountry: (viewerCountry) =>
    dispatch(setViewerCountry(viewerCountry)),
  setSelectedActivitiesFilter: (activities) =>
    dispatch(setSelectedActivitiesFilter(activities)),
  setActivityMachinesFilter: (machines) =>
    dispatch(setActivityMachinesFilter(machines)),
  setActivityBtnIdx: (btnIdx) => dispatch(setActivityBtnIdx(btnIdx)),
  setSelectedLocationActivitiesFilter: (activities) =>
    dispatch(setSelectedLocationActivitiesFilter(activities)),
  loadRegionsFromCache: (regions) => dispatch(getRegionsSuccess({ regions })),
  loadMachinesFromCache: (machines) =>
    dispatch(getMachinesSuccess({ machines })),
  loadLocationTypesFromCache: (location_types) =>
    dispatch(getLocationTypeSuccess({ location_types })),
  loadOperatorsFromCache: (operators) =>
    dispatch(getOperatorsSuccess({ operators })),
  checkAppVersion: () => dispatch(checkAppVersion()),
});

const mapStateToProps = ({ user }) => ({
  accountDisabled: user.accountDisabled,
});

export default connect(mapStateToProps, mapDispatchToProps)(AppWrapper);
