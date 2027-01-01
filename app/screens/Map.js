import React, { useEffect, useState, useRef } from "react";
import { connect, useDispatch } from "react-redux";
import {
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { loadAuth } from "../config/authStorage";
import { sleep } from "../utils";
import { getData } from "../config/request";
import FontAwesome6 from "@react-native-vector-icons/fontawesome6/static";
import Ionicons from "@react-native-vector-icons/ionicons/static";
import MaterialIcons from "@react-native-vector-icons/material-icons/static";
import Mapbox from "@rnmapbox/maps";
import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons/static";
import Animated, { Easing, FadeOut, Keyframe } from "react-native-reanimated";
import {
  ActivityIndicator,
  AppAlert,
  ConfirmationModal,
  CustomMapMarkers,
  MachineSummary,
  Search,
  Text,
  NoLocationTrackingModal,
  LocationBottomSheet,
  Toast,
  useToast,
} from "../components";
import {
  fetchCurrentLocation,
  getFavoriteLocations,
  clearFilters,
  clearSearchBarText,
  login,
  updateBounds,
  updateMap,
  getLocationsByRegion,
  getMapMarkers,
  autoRefreshMapMarkers,
  triggerUpdateBounds,
  setSelectedMapLocation,
  reloadMapMarkers,
  setMachineFilter,
  setMachineFilterMulti,
  switchMachineVersionFilter,
  setOpdbIdFilter,
  selectedLocationTypeFilterMulti,
  selectedOperatorFilter,
  selectedManufacturerFilter,
  setMachineTypeFilter,
  setMachineYearFilter,
  setLocationIcFilter,
  updateNumMachinesSelected,
  setAllAgesFilter,
  setPaymentTypeFilter,
  setNotInLifeListFilterFromUrl,
} from "../actions";
import { fetchLifeListMachineIds } from "../actions/user_actions";
import {
  getSelectedMapLocation,
  getFilterSummaryText,
  getMachineSummaryParams,
  getVisibleMarkerCounts,
} from "../selectors";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { withoutVersion } from "../utils/machineSearch";
import { coordsToBounds } from "../utils/utilityFunctions";
import { registerGetBounds } from "../utils/mapCenterBridge";
import { parseFilterParamsFromUrl } from "../utils/deepLinkFilters";
import { useNavigation, useTheme } from "@react-navigation/native";

Mapbox.setAccessToken(process.env.EXPO_PUBLIC_MAPBOX_PUBLIC);

const AUTO_REFRESH_DEBOUNCE_MS = 400;
// Degrees each way from the center, about 17 miles
const FIND_NEARBY_DELTA = 0.25;
const FILTER_TOAST_MS = 3500;
// Keeps a long machine name in the filter button clear of the List button
const LIST_BUTTON_SPACE = 140;

// "Refresh this area" fades in with a slight overshoot so it gets noticed
const refreshButtonEntering = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.85 }] },
  60: {
    opacity: 1,
    transform: [{ scale: 1.08 }],
    easing: Easing.out(Easing.quad),
  },
  100: {
    opacity: 1,
    transform: [{ scale: 1 }],
    easing: Easing.inOut(Easing.quad),
  },
}).duration(350);

const Map = ({
  isFetchingMarkers,
  query,
  selectedLocation,
  numLocations,
  totalMachines,
  isLocationServicesEnabled,
  locationTrackingServicesEnabled,
  regions,
  machines,
  locationTypes,
  operators,
  filterSummary,
  machineSummaryParams,
  route,
}) => {
  const dispatch = useDispatch();
  const { toastMessage, showToast } = useToast();
  const findNearby = route.params?.findNearby;
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const navigation = useNavigation();
  const cameraRef = useRef(null);
  const _map = useRef(null);
  const theme = useTheme();
  const s = getStyles(theme);

  const [showUpdateSearch, setShowUpdateSearch] = useState(false);
  const [isFirstLoad, setIsFirstLoad] = useState(true);
  const [loadedTheme, setLoadedTheme] = useState(null);
  const [filterInfoVisible, setFilterInfoVisible] = useState(false);
  const toCurrentLocationRef = useRef(false);
  const themeRef = useRef(theme.theme);
  const mapInitializedRef = useRef(false);
  // Gestures only - programmatic camera moves fetch their own markers
  const userMovedMapRef = useRef(false);
  const autoRefreshTimerRef = useRef(null);
  const insets = useSafeAreaInsets();
  const topMargin = insets.top;

  const {
    swLat,
    swLon,
    neLat,
    neLon,
    triggerUpdateBounds: shouldTriggerUpdateBounds,
  } = query;
  // Query bounds already point at the destination before the camera moves
  const cameraMovePending = shouldTriggerUpdateBounds;
  const latitude = (swLat + neLat) / 2;
  const longitude = (swLon + neLon) / 2;
  // Derived from the same fragment logic that builds the human-readable
  // summary, so a filter that can't be described (e.g. a deep-linked
  // opdb_id that doesn't resolve to any known machine) isn't treated as
  // "applied" either - there's nothing valid being filtered on.
  const filterApplied = filterSummary !== null;
  const filterMachine = query.machines.length === 1 ? query.machines[0] : null;
  const filterLabel = !filterMachine
    ? "Filter"
    : query.machineGroupId
      ? withoutVersion(filterMachine.name)
      : filterMachine.name;

  useEffect(() => {
    themeRef.current = theme.theme;
  }, [theme.theme]);

  useEffect(() => {
    const run = async () => {
      await dispatch(fetchCurrentLocation(true));
      Linking.addEventListener("url", ({ url }) => navigateToScreen(url));
      Mapbox.setTelemetryEnabled(false);

      loadAuth().then(async (auth) => {
        if (auth) {
          const initialUrl = await Linking.getInitialURL();
          if (auth.id) {
            dispatch(login(auth));
            dispatch(getFavoriteLocations(auth.id));
          }
          // Without a deep link, stay put: navigating to MapTab here would pop
          // a stack restored on cold start (see utils/lastScreen)
          if (initialUrl) navigateToScreen(initialUrl);
        } else {
          navigation.navigate("SignupLogin");
        }
      });
    };
    run();
  }, []);

  const cancelPendingAutoRefresh = () => {
    userMovedMapRef.current = false;
    if (autoRefreshTimerRef.current) {
      clearTimeout(autoRefreshTimerRef.current);
      autoRefreshTimerRef.current = null;
    }
  };

  useEffect(() => cancelPendingAutoRefresh, []);

  useEffect(() => {
    const run = async () => {
      if (!isFirstLoad && shouldTriggerUpdateBounds) {
        cancelPendingAutoRefresh();
        setShowUpdateSearch(false);
        if (!toCurrentLocationRef.current) {
          await sleep(500);
        } else {
          toCurrentLocationRef.current = false;
        }

        cameraRef?.current?.setCamera({
          animationDuration: 0,
          bounds: {
            ne: [neLon, neLat],
            sw: [swLon, swLat],
          },
        });

        await sleep(50);
        const bounds = await getBounds();
        if (!bounds) return;
        dispatch(updateBounds(bounds));
        dispatch(getMapMarkers(bounds));
      }
    };
    run();
  }, [query]);

  useEffect(() => {
    registerGetBounds(getBounds);
  }, []);

  // Done here rather than in MachineDetails so it runs after LocationDetails
  // unmounts, which can recenter the map at its own tighter zoom
  useEffect(() => {
    if (!findNearby) return;
    navigation.setParams({ findNearby: undefined });
    dispatch(updateMap(findNearby.lat, findNearby.lon, FIND_NEARBY_DELTA));
    showToast(`Showing locations with ${filterSummary}`, FILTER_TOAST_MS);
  }, [findNearby]);

  // URL filter params replace whatever filter state happens to already be
  // active - a link tap is a fresh intent, not a merge with prior browsing.
  const applyFiltersFromUrl = (parsedFilters) => {
    dispatch(clearFilters(false));

    const { machineIds, allVersionsMachineIds } = parsedFilters;
    const resolvedMachines = [
      ...new Set([...machineIds, ...allVersionsMachineIds].map(Number)),
    ]
      .map((id) => machines.find((m) => m.id === id))
      .filter(Boolean);

    const opdbIds = parsedFilters.opdbIds;
    const resolvedOpdbMachines = opdbIds
      .map((id) => machines.find((m) => m.opdb_id === id))
      .filter(Boolean);
    const allOpdbIdsResolved =
      opdbIds.length > 0 && resolvedOpdbMachines.length === opdbIds.length;

    if (resolvedMachines.length === 1) {
      dispatch(
        switchMachineVersionFilter(
          resolvedMachines[0],
          allVersionsMachineIds.length > 0,
        ),
      );
    } else if (resolvedMachines.length > 1) {
      dispatch(setMachineFilterMulti(resolvedMachines));
    } else if (allOpdbIdsResolved) {
      if (resolvedOpdbMachines.length === 1) {
        dispatch(setMachineFilter(resolvedOpdbMachines[0]));
      } else {
        dispatch(setMachineFilterMulti(resolvedOpdbMachines));
      }
    } else if (opdbIds.length > 0) {
      dispatch(setOpdbIdFilter(opdbIds));
    }

    const validLocationTypeIds = parsedFilters.locationTypeIds
      .map(Number)
      .filter((id) => locationTypes.some((t) => t.id === id));
    if (validLocationTypeIds.length > 0) {
      dispatch(selectedLocationTypeFilterMulti(validLocationTypeIds));
    }

    const operatorId = Number(parsedFilters.operatorId);
    if (
      parsedFilters.operatorId &&
      operators.some((o) => o.id === operatorId)
    ) {
      dispatch(selectedOperatorFilter(operatorId));
    }

    const knownManufacturers = new Set(
      machines.map((m) => m.manufacturer).filter(Boolean),
    );
    const validManufacturers = parsedFilters.manufacturers.filter((m) =>
      knownManufacturers.has(m),
    );
    if (validManufacturers.length > 0) {
      dispatch(selectedManufacturerFilter(validManufacturers));
    }
    if (parsedFilters.machineTypeEm) {
      dispatch(setMachineTypeFilter("em"));
    }
    if (
      parsedFilters.machineYearGte !== null ||
      parsedFilters.machineYearLte !== null
    ) {
      dispatch(
        setMachineYearFilter(
          parsedFilters.machineYearGte,
          parsedFilters.machineYearLte,
        ),
      );
    }
    if (parsedFilters.locationIcActive) {
      dispatch(setLocationIcFilter(true));
    }
    if (parsedFilters.numMachines !== null) {
      dispatch(updateNumMachinesSelected(parsedFilters.numMachines));
    }
    if (parsedFilters.allAgesActive) {
      dispatch(setAllAgesFilter(true));
    }
    if (parsedFilters.paymentTypeActive) {
      dispatch(setPaymentTypeFilter(true));
    }
    if (parsedFilters.notInLifeListActive) {
      dispatch(setNotInLifeListFilterFromUrl());
    }

    dispatch(reloadMapMarkers());
  };

  const navigateToScreen = async (url) => {
    const { regions: allRegions = [] } = regions ?? {};
    const parsedFilters = parseFilterParamsFromUrl(url);
    if (parsedFilters) {
      applyFiltersFromUrl(parsedFilters);
    }
    if (url.indexOf("location_id=") > 0) {
      const idSegment = url.split("location_id=")[1];
      const id = idSegment.split("&")[0];
      navigation.navigate("LocationDetails", { id, refreshMap: true });
    } else if (url.indexOf("address=") > 0) {
      const decoded = decodeURIComponent(url);
      const address = decoded.split("address=")[1];
      const { location } = await getData(
        `/locations/closest_by_address.json?address=${address}&no_details=1`,
      );
      if (location) {
        const bounds = coordsToBounds({
          lat: parseFloat(location.lat),
          lon: parseFloat(location.lon),
        });
        dispatch(triggerUpdateBounds(bounds));
      }
      navigation.navigate("MapTab");
    } else if (url.indexOf("region=") > 0) {
      const regionSegment = url.split("region=")[1];
      const regionName = regionSegment.split("&")[0];
      const region = allRegions.find(
        ({ name }) => name.toLowerCase() === regionName.toLowerCase(),
      );

      const citySegment =
        url.indexOf("by_city_id=") > 0 ? url.split("by_city_id=")[1] : "";
      const cityName = citySegment.split("&")[0];
      let locations = [];
      if (cityName) {
        const byCity = await getData(
          `/region/${regionName}/locations.json?by_city_id=${cityName}`,
        );
        locations = byCity.locations || [];
        if (locations.length > 0) {
          const { lat, lon } = locations[0];
          const bounds = coordsToBounds({
            lat: parseFloat(lat),
            lon: parseFloat(lon),
          });
          dispatch(triggerUpdateBounds(bounds));
        }
      }
      // If something goes wrong trying to get the specific city (highly plausible as it requires exact case matching), still get locations for the region
      if (region && locations.length === 0) {
        dispatch(getLocationsByRegion(region));
      }
      navigation.navigate("MapTab");
    } else if (url.indexOf("about") > 0) {
      navigation.navigate("Contact");
    } else if (url.indexOf("events") > 0) {
      navigation.navigate("Events");
    } else if (url.indexOf("suggest") > 0) {
      navigation.navigate("SuggestLocation");
    } else if (url.indexOf("contact") > 0) {
      navigation.navigate("Contact");
    } else if (url.indexOf("addscore") > 0) {
      navigation.navigate("AddHighScore");
    } else if (url.indexOf("saved") > 0) {
      navigation.navigate("Saved");
    } else {
      const region = allRegions.find(({ name }) => url.includes(name));
      if (region) {
        dispatch(getLocationsByRegion(region));
      }
      navigation.navigate("MapTab");
    }
  };

  const getBounds = async () => {
    if (!_map.current) return null;
    const currentBounds = await _map.current.getVisibleBounds();
    return {
      swLat: currentBounds[1][1],
      swLon: currentBounds[1][0],
      neLat: currentBounds[0][1],
      neLon: currentBounds[0][0],
    };
  };

  const onCameraChanged = async ({ gestures }) => {
    if (gestures?.isGestureActive) {
      setIsFirstLoad(false);
      if (autoRefreshTimerRef.current) {
        clearTimeout(autoRefreshTimerRef.current);
        autoRefreshTimerRef.current = null;
      }
      userMovedMapRef.current = true;
    }
  };

  const autoRefresh = async () => {
    autoRefreshTimerRef.current = null;
    const bounds = await getBounds();
    if (!bounds || userMovedMapRef.current || autoRefreshTimerRef.current)
      return;
    setShowUpdateSearch(false);
    const fetched = dispatch(autoRefreshMapMarkers(bounds));
    if (fetched) dispatch(clearSearchBarText());
  };

  const onMapIdle = () => {
    if (!userMovedMapRef.current) return;
    userMovedMapRef.current = false;
    autoRefreshTimerRef.current = setTimeout(
      autoRefresh,
      AUTO_REFRESH_DEBOUNCE_MS,
    );
  };

  const onFinishedLoading = async () => {
    if (mapInitializedRef.current) return;
    mapInitializedRef.current = true;
    await sleep(50);
    const bounds = await getBounds();
    if (!bounds) {
      mapInitializedRef.current = false;
      setShowUpdateSearch(true);
      return;
    }
    dispatch(updateBounds(bounds));
    dispatch(getMapMarkers(bounds));
    setIsFirstLoad(false);
  };

  const setToCurrentBounds = async () => {
    setShowUpdateSearch(false);
    const bounds = await getBounds();
    if (!bounds) return null;
    dispatch(updateBounds(bounds));
    return bounds;
  };

  const onOpenSearch = () => {
    setShowUpdateSearch(false);
    dispatch(setSelectedMapLocation(null));
  };

  const onPressFilter = async () => {
    await setToCurrentBounds();
    navigation.navigate("FilterMap");
  };

  // Replaces any other filters, like "Find where else to play"
  const onSelectMachine = async (machine, name) => {
    cancelPendingAutoRefresh();
    dispatch(clearFilters(false));
    dispatch(switchMachineVersionFilter(machine, true));
    showToast(`Showing locations with ${name}`, FILTER_TOAST_MS);
    const bounds = await setToCurrentBounds();
    if (bounds) dispatch(getMapMarkers(bounds));
    else dispatch(reloadMapMarkers());
  };

  const refreshResults = async () => {
    dispatch(clearSearchBarText());
    const bounds = await setToCurrentBounds();
    if (bounds) dispatch(getMapMarkers(bounds));
  };

  // Clearing filters acts like "Refresh this area" - reload the visible extent
  // rather than the last-loaded one, which may differ if the user panned
  const onClearFilters = async () => {
    dispatch(clearFilters(false));
    const bounds = await setToCurrentBounds();
    if (bounds) dispatch(getMapMarkers(bounds));
    else dispatch(reloadMapMarkers());
  };

  const updateCurrentLocation = () => {
    cancelPendingAutoRefresh();
    dispatch(fetchCurrentLocation(false));
    setShowUpdateSearch(false);
    toCurrentLocationRef.current = true;
  };

  const openFilterInfo = () => {
    if (machineSummaryParams) dispatch(fetchLifeListMachineIds());
    setFilterInfoVisible(true);
  };

  const mapPress = () => {
    dispatch(setSelectedMapLocation(null));
  };

  if (!latitude) {
    return <ActivityIndicator />;
  }

  return (
    <SafeAreaView edges={["right", "left"]} style={{ flex: 1 }}>
      <AppAlert />
      <NoLocationTrackingModal />
      <View style={[{ top: topMargin }, s.search]}>
        <Search
          navigate={navigation.navigate}
          onOpenSearch={onOpenSearch}
          onPressFilter={onPressFilter}
          onSelectMachine={onSelectMachine}
        />
      </View>
      {isFetchingMarkers ? (
        <View style={[{ top: topMargin + 150 }, s.loading]}>
          <Text style={[s.loadingText, s.regular]}>Loading...</Text>
        </View>
      ) : null}
      {numLocations === 0 &&
        !isFetchingMarkers &&
        !isFirstLoad &&
        !cameraMovePending && (
          <View style={[{ top: topMargin + 150 }, s.loading]}>
            <Text style={[s.loadingText, s.noResultsText, s.semiBold]}>
              No results in this area.
            </Text>
            <Text style={[s.loadingText, s.noResultsText, s.regular]}>
              {filterApplied
                ? "Try zooming out or another filter."
                : "Try zooming out."}
            </Text>
          </View>
        )}
      <Mapbox.MapView
        ref={(c) => (_map.current = c)}
        onDidFinishLoadingMap={onFinishedLoading}
        style={s.map}
        projection="mercator"
        scaleBarEnabled={false}
        pitchEnabled={false}
        rotateEnabled={false}
        compassPosition={{ bottom: 35, left: 10 }}
        gestureSettings={{ rotateEnabled: false }}
        attributionPosition={{
          bottom: 35,
          left: Platform.OS === "android" ? 5 : -4,
        }}
        onCameraChanged={onCameraChanged}
        onMapIdle={onMapIdle}
        styleURL={
          theme.theme === "dark"
            ? "mapbox://styles/ryantg/clkj675k4004u01pxggjdcn7w"
            : Mapbox.StyleURL.Outdoors
        }
        onDidFinishLoadingStyle={() => setLoadedTheme(themeRef.current)}
        onPress={mapPress}
      >
        <Mapbox.Camera
          ref={cameraRef}
          defaultSettings={{
            zoomLevel: 11,
            centerCoordinate: [longitude, latitude],
          }}
          animationMode="none"
          animationDuration={0}
        />
        {isLocationServicesEnabled && (
          <Mapbox.LocationPuck
            visible
            renderMode={Platform.OS === "ios" ? "native" : "normal"}
          />
        )}
        {loadedTheme === theme.theme && (
          <CustomMapMarkers navigation={navigation} />
        )}
      </Mapbox.MapView>
      <Pressable
        onPress={() => navigation.navigate("LocationList")}
        style={({ pressed }) => [
          s.buttonStyle,
          s.shadow,
          { top: topMargin + 60 },
          s.listButtonContainer,
          pressed ? s.filterListPressed : undefined,
        ]}
      >
        <MaterialCommunityIcons
          name="format-list-bulleted"
          style={s.buttonIcon}
        />
        <Text style={[s.buttonTitle, s.semiBold]}>List</Text>
      </Pressable>
      <Pressable
        style={({ pressed }) => [
          {},
          s.shadow,
          s.myLocationContainer,
          pressed ? s.pressedMyLocation : s.notPressed,
        ]}
        onPress={updateCurrentLocation}
      >
        {Platform.OS === "ios" && locationTrackingServicesEnabled && (
          <FontAwesome6
            name={"location-arrow"}
            iconStyle="solid"
            color={theme.theme == "dark" ? theme.text : theme.purple}
            size={26}
            style={{ justifyContent: "center", alignSelf: "center" }}
          />
        )}
        {Platform.OS === "ios" && !locationTrackingServicesEnabled && (
          <MaterialIcons
            name={"location-off"}
            color={theme.theme == "dark" ? theme.text : theme.purple}
            size={26}
            style={{ justifyContent: "center", alignSelf: "center" }}
          />
        )}
        {Platform.OS !== "ios" && locationTrackingServicesEnabled && (
          <MaterialIcons
            name={"gps-fixed"}
            color={theme.theme == "dark" ? theme.purple2 : theme.purple}
            size={26}
            style={{ justifyContent: "center", alignSelf: "center" }}
          />
        )}
        {Platform.OS !== "ios" && !locationTrackingServicesEnabled && (
          <MaterialIcons
            name={"location-disabled"}
            color={theme.theme == "dark" ? theme.purple2 : theme.purple}
            size={26}
            style={{ justifyContent: "center", alignSelf: "center" }}
          />
        )}
      </Pressable>
      {filterApplied ? (
        <View
          style={[
            {
              top: topMargin + 60,
              maxWidth: windowWidth - LIST_BUTTON_SPACE,
            },
            s.filterRow,
          ]}
        >
          <Pressable
            onPress={openFilterInfo}
            hitSlop={8}
            style={({ pressed }) => [
              s.infoButton,
              pressed ? s.pressed : s.notPressed,
            ]}
          >
            <MaterialCommunityIcons
              name="information-slab-circle"
              style={s.infoIcon}
            />
          </Pressable>
          <Pressable
            onPress={onClearFilters}
            style={({ pressed }) => [
              s.buttonStyle,
              s.shadow,
              s.filterButton,
              pressed ? s.filterListPressed : undefined,
            ]}
          >
            <Ionicons name="close-circle" style={s.closeIcon} />
            <Text
              numberOfLines={1}
              style={[s.filterTitleStyle, s.filterButton, s.semiBold]}
            >
              {filterLabel}
            </Text>
          </Pressable>
        </View>
      ) : null}
      <ConfirmationModal
        visible={filterInfoVisible}
        closeModal={() => setFilterInfoVisible(false)}
        title="Map Filter Summary"
      >
        <ScrollView style={{ maxHeight: windowHeight * 0.7 }}>
          <Text style={[s.filterSummaryText, s.regular]}>
            Showing locations with {filterSummary}
          </Text>
          {!!machineSummaryParams && (
            <View style={s.machineSummary}>
              <MachineSummary
                machineId={machineSummaryParams.machineId}
                versionOnly={machineSummaryParams.versionOnly}
                onLeaveScreen={() => setFilterInfoVisible(false)}
                onFilterChange={() => dispatch(reloadMapMarkers())}
                onLocationPress={(id) =>
                  navigation.navigate("LocationDetails", { id })
                }
              />
            </View>
          )}
        </ScrollView>
      </ConfirmationModal>
      {!isFetchingMarkers &&
        !isFirstLoad &&
        !cameraMovePending &&
        numLocations > 0 && (
          <View style={s.statsContainer}>
            <Text style={[s.statsText, s.regular]} maxFontSizeMultiplier={1.5}>
              {numLocations.toLocaleString()}{" "}
              {numLocations === 1 ? "location" : "locations"} ·{" "}
              {totalMachines.toLocaleString()}{" "}
              {totalMachines === 1 ? "machine" : "machines"}
            </Text>
          </View>
        )}
      <View style={s.bottomContainer}>
        {showUpdateSearch ? (
          <Animated.View
            entering={refreshButtonEntering}
            exiting={FadeOut.duration(120)}
            style={s.updateAnimatedWrapper}
          >
            <Pressable
              style={({ pressed }) => [
                s.shadow,
                s.updateContainerStyle,
                { marginBottom: selectedLocation ? 8 : 40 },
                pressed ? s.pressed : s.notPressed,
              ]}
              onPress={refreshResults}
            >
              <Text style={[s.semiBold, s.updateTitleStyle]}>
                Refresh this area
              </Text>
            </Pressable>
          </Animated.View>
        ) : null}
        {!!selectedLocation && (
          <LocationBottomSheet
            navigation={navigation}
            location={selectedLocation}
          />
        )}
      </View>
      <Toast message={toastMessage} />
    </SafeAreaView>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    regular: {
      fontFamily: "Nunito",
      fontWeight: "400",
    },
    semiBold: {
      fontFamily: "Nunito",
      fontWeight: "600",
    },
    map: {
      flex: 1,
    },
    search: {
      position: "absolute",
      zIndex: 10,
      alignSelf: "center",
    },
    loading: {
      zIndex: 10,
      position: "absolute",
      alignSelf: "center",
      paddingVertical: 7,
      paddingHorizontal: 15,
      backgroundColor: `${theme.text3}D9`,
      borderRadius: 15,
    },
    loadingText: {
      color: theme.pink2,
      fontSize: 16,
    },
    noResultsText: {
      textAlign: "center",
      maxWidth: 260,
    },
    buttonIcon: {
      fontSize: 22,
      color: theme.theme === "dark" ? theme.text : theme.purple,
      paddingRight: 5,
    },
    buttonStyle: {
      borderRadius: 25,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.theme === "dark" ? theme.base2 : theme.pink2,
      paddingVertical: 8,
      paddingHorizontal: 15,
    },
    buttonTitle: {
      color: theme.theme === "dark" ? theme.text : theme.purple,
      fontSize: 18,
      lineHeight: 24,
    },
    filterListPressed: {
      backgroundColor: theme.theme == "dark" ? theme.base2 : theme.pink3,
    },
    shadow: {
      shadowColor:
        theme.theme == "dark" ? "rgb(0, 0, 0)" : "rgb(126, 126, 145)",
      shadowOffset: {
        width: 0,
        height: 2,
      },
      shadowOpacity: 0.5,
      shadowRadius: 3.84,
      elevation: 5,
      overflow: "visible",
    },
    listButtonContainer: {
      position: "absolute",
      left: 15,
      alignSelf: "center",
    },
    bottomContainer: {
      position: "absolute",
      bottom: 0,
      width: "100%",
      alignSelf: "center",
    },
    updateAnimatedWrapper: {
      alignSelf: "center",
    },
    updateContainerStyle: {
      position: "relative",
      alignSelf: "center",
      justifyContent: "center",
      borderRadius: 25,
      backgroundColor: "#e3fae5",
      paddingVertical: 8,
      paddingHorizontal: 15,
    },
    updateTitleStyle: {
      color: "#440152",
      fontSize: 16,
    },
    myLocationContainer: {
      position: "absolute",
      bottom: 10,
      right: 10,
      alignSelf: "center",
      justifyContent: "center",
      borderRadius: 27,
      height: 54,
      width: 54,
      backgroundColor: theme.theme == "dark" ? theme.base2 : theme.base1,
    },
    filterRow: {
      position: "absolute",
      alignSelf: "center",
      right: 15,
      flexDirection: "row",
      alignItems: "center",
    },
    infoButton: {
      height: 40,
      width: 32,
      alignItems: "center",
      justifyContent: "center",
    },
    infoIcon: {
      fontSize: 24,
      color: theme.theme == "dark" ? theme.pink3 : theme.pink1,
    },
    filterButton: {
      flexShrink: 1,
    },
    filterTitleStyle: {
      color: theme.theme == "dark" ? theme.pink3 : theme.pink1,
      fontSize: 18,
      lineHeight: 24,
    },
    closeIcon: {
      paddingRight: 5,
      fontSize: 20,
      color: theme.theme == "dark" ? theme.pink3 : theme.pink1,
    },
    pressed: {
      opacity: 0.7,
    },
    pressedMyLocation: {
      opacity: 0.9,
      backgroundColor: theme.pink2,
    },
    notPressed: {
      opacity: 1.0,
    },
    statsContainer: {
      position: "absolute",
      bottom: 10,
      alignSelf: "center",
      paddingVertical: 3,
      paddingHorizontal: 10,
      backgroundColor:
        theme.theme === "dark" ? "rgba(0,0,0,0.55)" : "rgba(255,255,255,0.7)",
      borderRadius: 12,
    },
    statsText: {
      fontSize: 11,
      color: theme.text,
    },
    filterSummaryText: {
      textAlign: "center",
      fontSize: 16,
      paddingHorizontal: 16,
    },
    machineSummary: {
      marginTop: 15,
    },
  });

const mapStateToProps = (state) => {
  const { locations, query, regions, user, machines, operators } = state;
  const selectedLocation = getSelectedMapLocation(state);
  const filterSummary = getFilterSummaryText(state);
  const machineSummaryParams = getMachineSummaryParams(state);
  const { numLocations, numMachines } = getVisibleMarkerCounts(state);
  const { locationTrackingServicesEnabled, isLocationServicesEnabled } = user;

  return {
    query,
    regions,
    isFetchingMarkers: locations.isFetchingMarkers,
    selectedLocation,
    filterSummary,
    machineSummaryParams,
    numLocations,
    totalMachines: numMachines,
    isLocationServicesEnabled,
    locationTrackingServicesEnabled,
    machines: machines.machines,
    locationTypes: locations.locationTypes,
    operators: operators.operators,
  };
};

export default connect(mapStateToProps)(Map);
