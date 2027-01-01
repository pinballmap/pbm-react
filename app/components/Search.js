import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { connect } from "react-redux";
import PropTypes from "prop-types";
import { debounce } from "throttle-debounce";
import {
  Alert,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import MaterialIcons from "@react-native-vector-icons/material-icons/static";
import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons/static";
import Entypo from "@react-native-vector-icons/entypo/static";
import { getData } from "../config/request";
import {
  getLocationsByRegion,
  triggerUpdateBounds,
  setSearchBarText,
  clearSearchBarText,
} from "../actions";
import { ThemeContext } from "../theme-context";
import { retrieveItem } from "../config/utils";
import { SafeAreaView, SafeAreaProvider } from "react-native-safe-area-context";
import ActivityIndicator from "./ActivityIndicator";
import { coordsToBounds, foreignCountryName } from "../utils/utilityFunctions";
import {
  buildMachineEntries,
  findExactMachine,
  searchMachineEntries,
} from "../utils/machineSearch";
import ListRow, { ListRowSeparator } from "./ListRow";
import MachineThumbnail from "./MachineThumbnail";
import PbmButton from "./PbmButton";

const MACHINE_RESULTS_LIMIT = 5;
// After "Show more machines"
const MAX_MACHINE_RESULTS = 50;
const SEARCH_PLACEHOLDER = "City, venue, or machine...";

const Search = ({
  navigate,
  regions: regionsProp,
  query,
  user,
  machines,
  getLocationsByRegion,
  triggerUpdateBounds,
  setSearchBarText,
  clearSearchBarText,
  onOpenSearch,
  onPressFilter,
  onSelectMachine,
}) => {
  const { theme } = useContext(ThemeContext);
  const { width: deviceWidth } = useWindowDimensions();
  const s = getStyles(theme, deviceWidth);
  const viewerCountry = user?.viewerCountry;

  const placeName = ({ city, state, country }) =>
    [city, state, foreignCountryName(country, viewerCountry)]
      .filter(Boolean)
      .join(", ");
  const cityLabel = (c) => (c.city ? placeName(c) : (c.label ?? c.value));

  const [q, setQ] = useState("");
  const [foundLocations, setFoundLocations] = useState([]);
  const [foundCities, setFoundCities] = useState([]);
  const [foundRegions, setFoundRegions] = useState([]);
  const [searchModalVisible, setSearchModalVisible] = useState(false);
  // True once the city and venue results belong to the current query
  const [resultsReady, setResultsReady] = useState(false);
  const [showAllMachines, setShowAllMachines] = useState(false);
  const [searching, setSearching] = useState(false);
  const [recentSearchHistory, setRecentSearchHistory] = useState([]);
  const [geocodeError, setGeocodeError] = useState("");

  const machineEntries = useMemo(
    () => buildMachineEntries(machines),
    [machines],
  );
  const { matches: foundMachines, startsWithQuery: machinesFirst } = useMemo(
    () => searchMachineEntries(machineEntries, q),
    [machineEntries, q],
  );

  const waitingForRef = useRef("");
  // Bumped on every query edit and geocode request so late responses are ignored
  const geocodeRequestRef = useRef(0);
  const textInputRef = useRef(null);
  const regionsPropRef = useRef(regionsProp);
  useEffect(() => {
    regionsPropRef.current = regionsProp;
  }, [regionsProp]);

  const _fetch = useCallback(async (query) => {
    waitingForRef.current = query;
    setSearching(true);
    const { regions = [] } = regionsPropRef.current ?? {};
    if (query === "") {
      setFoundLocations([]);
      setFoundCities([]);
      setFoundRegions([]);
      setSearching(false);
    } else {
      const foundRegions =
        query.toLowerCase() === "region"
          ? regions
          : regions.filter((r) =>
              r.full_name.toLowerCase().includes(query.toLowerCase()),
            );
      let foundLocations = [];
      let foundCities = [];
      let failed = false;
      try {
        foundLocations = await getData(
          `/locations/autocomplete?name=${encodeURIComponent(query.trim())}`,
        );
        foundCities = await getData(
          `/locations/autocomplete_city.json?name=${encodeURIComponent(
            query.trim(),
          )}`,
        );
      } catch {
        failed = true;
      }
      if (query === waitingForRef.current) {
        setFoundLocations(foundLocations);
        setFoundCities(foundCities);
        setFoundRegions(foundRegions);
        if (failed) setGeocodeError("Search failed. Please try again.");
        setResultsReady(true);
        setSearching(false);
      }
    }
  }, []);

  const autocompleteSearchDebounced = useMemo(
    () => debounce(500, _fetch),
    [_fetch],
  );

  const changeQuery = (newQ) => {
    geocodeRequestRef.current += 1;
    setQ(newQ);
    setResultsReady(false);
    setShowAllMachines(false);
    setGeocodeError("");
    if (newQ === "") {
      setFoundLocations([]);
      setFoundCities([]);
      setFoundRegions([]);
      setSearching(false);
    }
    autocompleteSearchDebounced(newQ);
  };

  // On failure the modal stays open with the query intact so it can be edited
  const geocodeSearch = (searchQuery) => {
    const requestId = ++geocodeRequestRef.current;
    const isCurrent = () => requestId === geocodeRequestRef.current;
    setGeocodeError("");
    setSearching(true);
    getData(
      `/locations/geocode_lat_lon.json?address=${encodeURIComponent(searchQuery)}`,
    )
      .then(
        (response) => {
          if (!isCurrent()) return;
          // No match returns "" and auth/other failures return { errors }
          const [lat, lon] = Array.isArray(response?.geocode_lat_lon)
            ? response.geocode_lat_lon
            : [];
          if (lat == null || lon == null) {
            setGeocodeError("Area not found.");
            return;
          }
          setSearchBarText(searchQuery);
          triggerUpdateBounds(coordsToBounds({ lat, lon }));
          changeQuery("");
          setSearchModalVisible(false);
        },
        () => {
          if (!isCurrent()) return;
          setGeocodeError("Search failed. Please try again.");
        },
      )
      // Skipped once stale: changeQuery (including the success path's
      // changeQuery("")) and the autocomplete fetch own the spinner then
      .finally(() => isCurrent() && setSearching(false));
  };

  const isDuplicate = (search) =>
    recentSearchHistory.findIndex((entry) => {
      // Machine and location ids overlap
      if (entry.type !== search.type) return false;
      if (entry.full_name) return search.full_name === entry.full_name;
      if (entry.id) return search.id === entry.id;
      if (entry.value)
        return (
          search.value === entry.value &&
          (!entry.country || entry.country === search.country)
        );
      return false;
    });

  const clearSearchState = (search) => {
    changeQuery("");
    // The Map's filter button shows the machine name instead
    if (search.type === "machine") clearSearchBarText();
    else
      setSearchBarText(
        search.full_name ?? (search.id ? search.value : cityLabel(search)),
      );
    setSearchModalVisible(false);
    if (search) {
      const duplicateIndex = isDuplicate(search);
      const dedupedHistory =
        duplicateIndex > -1
          ? recentSearchHistory.filter((_, i) => i !== duplicateIndex)
          : recentSearchHistory;
      const updatedSearchHistory = [search, ...dedupedHistory].slice(0, 10);
      setRecentSearchHistory(updatedSearchHistory);
      AsyncStorage.setItem(
        "searchHistory",
        JSON.stringify(updatedSearchHistory),
      );
    }
  };

  const getLocationsByCity = async (location, idx) => {
    const { value, country } = location;
    try {
      const [city, state] = location.city
        ? [location.city, location.state]
        : value.split(", ");
      const cityParam = state
        ? `by_city_id=${encodeURIComponent(city)}&by_state_id=${encodeURIComponent(state)}`
        : `by_city_no_state=${encodeURIComponent(city)}`;
      const countryParam = country ? `&by_country=${country}` : "";
      const { locations } = await getData(
        `/locations.json?${cityParam}${countryParam}&no_details=1`,
      );
      if (!Array.isArray(locations) || !locations.length) {
        throw new Error();
      }

      const bounds = locations.reduce((prev, cur) => {
        let { swLat, swLon, neLat, neLon } = prev;
        if (!neLat || cur.lat > neLat) neLat = parseFloat(cur.lat);
        if (!swLat || cur.lat < swLat) swLat = parseFloat(cur.lat);
        if (!neLon || cur.lon > neLon) neLon = parseFloat(cur.lon);
        if (!swLon || cur.lon < swLon) swLon = parseFloat(cur.lon);
        return { swLat, swLon, neLon, neLat };
      }, {});

      triggerUpdateBounds(bounds);
      clearSearchState(location);
    } catch (e) {
      Alert.alert("City no longer has machines.");
      clearSearchState("");
      removeItemFromSearchHistory(idx);
    }
  };

  const goToLocation = async (location, idx) => {
    if (idx !== undefined) {
      try {
        const data = await getData(
          `/locations/${location.id}.json?no_details=1`,
        );
        if (data.errors) throw new Error();
      } catch (e) {
        Alert.alert("That location is gone, friend.");
        removeItemFromSearchHistory(idx);
        return;
      }
    }
    navigate("LocationDetails", { id: location.id, refreshMap: true });
    clearSearchState(location);
  };

  const handleRegionSelect = (region) => {
    getLocationsByRegion(region);
    clearSearchState(region);
  };

  const selectMachine = ({ machine, name }) => {
    onSelectMachine(machine, name);
    clearSearchState({ type: "machine", id: machine.id });
  };

  const openSearch = () => {
    setSearchModalVisible(true);
    onOpenSearch();
    retrieveItem("searchHistory")
      .then((history) => setRecentSearchHistory(history ?? []))
      .catch(() => setRecentSearchHistory([]));
  };

  const clearSearchHistory = async () => {
    await AsyncStorage.removeItem("searchHistory");
    setRecentSearchHistory([]);
  };

  const removeItemFromSearchHistory = (idx) => {
    const updated =
      idx >= 0
        ? recentSearchHistory.filter((_, i) => i !== idx)
        : recentSearchHistory;
    setRecentSearchHistory(updated);
    AsyncStorage.setItem("searchHistory", JSON.stringify(updated));
  };

  const renderRegionRow = (region) => (
    <React.Fragment key={region.id}>
      <ListRow
        title={region.full_name}
        right={<Text style={[s.cityRegionRow, s.italic]}>Region</Text>}
        onPress={() => handleRegionSelect(region)}
      />
      <ListRowSeparator />
    </React.Fragment>
  );

  const renderCityRow = (location, idx) => (
    <React.Fragment key={`${location.value}-${location.country ?? ""}`}>
      <ListRow
        title={cityLabel(location)}
        right={<Text style={[s.cityRegionRow, s.italic]}>City</Text>}
        onPress={() => getLocationsByCity(location, idx)}
      />
      <ListRowSeparator />
    </React.Fragment>
  );

  const renderLocationRow = (location, idx) => (
    <React.Fragment key={location.id}>
      <ListRow
        title={location.city ? location.value : location.label}
        subtitle={location.city ? placeName(location) : undefined}
        onPress={() => goToLocation(location, idx)}
      />
      <ListRowSeparator />
    </React.Fragment>
  );

  const renderMachineRow = (entry) => (
    <React.Fragment key={entry.key}>
      <ListRow
        title={entry.name}
        subtitle={entry.details}
        left={
          <MachineThumbnail
            opdbImg={entry.opdbImg}
            style={s.machineThumbnail}
          />
        }
        right={<Text style={[s.cityRegionRow, s.italic]}>Machine</Text>}
        onPress={() => selectMachine(entry)}
      />
      <ListRowSeparator />
    </React.Fragment>
  );

  const renderMachineResults = () => (
    <>
      {foundMachines
        .slice(0, showAllMachines ? MAX_MACHINE_RESULTS : MACHINE_RESULTS_LIMIT)
        .map(renderMachineRow)}
      {!showAllMachines && foundMachines.length > MACHINE_RESULTS_LIMIT && (
        <Pressable
          style={({ pressed }) => [
            s.showMoreRow,
            pressed && s.showMoreRowPressed,
          ]}
          onPress={() => setShowAllMachines(true)}
        >
          <Text style={[s.showMoreText, s.bold]}>Show more machines</Text>
        </Pressable>
      )}
    </>
  );

  const renderRecentSearchHistory = () => (
    <View>
      <View style={s.recentSearchHistory}>
        <Text
          style={[s.searchHistoryTitle, s.bold]}
          maxFontSizeMultiplier={1.2}
        >
          {"Recent Search History"}
        </Text>
        <Text
          onPress={clearSearchHistory}
          style={[s.clearButton, s.regular]}
          maxFontSizeMultiplier={1.3}
        >
          Clear All
        </Text>
      </View>
      {recentSearchHistory.map((search, idx) => {
        if (search.type === "machine") {
          const entry = machineEntries.find(({ machineIds }) =>
            machineIds.includes(search.id),
          );
          return entry ? renderMachineRow(entry) : null;
        }
        if (search.motd) return renderRegionRow(search);
        if (search.id) return renderLocationRow(search, idx);
        if (search.value) return renderCityRow(search, idx);
      })}
    </View>
  );

  const renderGoToFilter = () => {
    const onPress = () => {
      setSearchModalVisible(false);
      navigate("FilterMap");
    };
    return (
      <Text style={[s.goToFilterText, s.italic]}>
        Looking for a specific machine version, or more options? Use the{" "}
        <Entypo
          name="sound-mix"
          size={14}
          style={s.smallFilterIcon}
          onPress={onPress}
        />{" "}
        <Text onPress={onPress} style={s.link}>
          Filter
        </Text>
      </Text>
    );
  };

  const { searchBarText } = query;
  const showPlaceSearch = q.trim() !== "" && resultsReady;
  const hasResults =
    foundMachines.length > 0 ||
    foundLocations.length > 0 ||
    foundCities.length > 0;

  const onSubmit = () => {
    if (!showPlaceSearch) return;
    const exactMachine = findExactMachine(foundMachines, q, [
      ...foundRegions.map((region) => region.full_name),
      ...foundCities.flatMap((c) => [c.city, c.value]),
      ...foundLocations.map((location) => location.value),
    ]);
    if (exactMachine) selectMachine(exactMachine);
    else if (!hasResults) geocodeSearch(q);
  };
  const keyboardDismissProp =
    Platform.OS === "ios"
      ? { keyboardDismissMode: "on-drag" }
      : { onScrollBeginDrag: Keyboard.dismiss };
  const showRecentSearches = q === "" && recentSearchHistory.length > 0;

  return (
    <View>
      <Modal
        statusBarTranslucent={true}
        navigationBarTranslucent={true}
        transparent={false}
        visible={searchModalVisible}
        onShow={() => {
          textInputRef.current?.focus();
        }}
        onRequestClose={() => {}}
      >
        <SafeAreaProvider>
          <SafeAreaView style={{ flex: 1, backgroundColor: theme.base1 }}>
            <View style={s.modalContainer}>
              <View
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  marginBottom: 10,
                }}
              >
                <MaterialIcons
                  onPress={() => {
                    setSearchModalVisible(false);
                    q === "" && clearSearchBarText();
                    changeQuery("");
                  }}
                  name="clear"
                  size={30}
                  style={s.clear}
                />
                <View style={s.inputContainer}>
                  <MaterialIcons
                    name="search"
                    size={25}
                    color={theme.indigo4}
                    style={{ marginLeft: 10, marginRight: 0 }}
                  />
                  <TextInput
                    placeholder={SEARCH_PLACEHOLDER}
                    placeholderTextColor={theme.placeholder}
                    onChangeText={changeQuery}
                    value={q}
                    key={"search"}
                    returnKeyType={"search"}
                    onSubmitEditing={onSubmit}
                    style={[s.inputStyle, s.regular]}
                    ref={textInputRef}
                    autoCorrect={false}
                  />
                </View>
                {q ? (
                  <MaterialCommunityIcons
                    name="close-circle"
                    size={20}
                    color={theme.purple}
                    style={{ position: "absolute", right: 30 }}
                    onPress={() => {
                      changeQuery("");
                      textInputRef.current?.focus();
                    }}
                  />
                ) : null}
              </View>
              {showPlaceSearch && !hasResults && (
                <View style={{ marginHorizontal: 50 }}>
                  <PbmButton
                    title={"Search"}
                    onPress={() => geocodeSearch(q)}
                  />
                </View>
              )}
              <ScrollView
                style={{ paddingTop: 3 }}
                keyboardShouldPersistTaps="handled"
                {...keyboardDismissProp}
              >
                {searching && <ActivityIndicator />}
                {!!geocodeError && (
                  <Text style={[s.errorText, s.bold]}>{geocodeError}</Text>
                )}
                {q === "" && renderGoToFilter()}
                {showRecentSearches && renderRecentSearchHistory()}
                {machinesFirst && renderMachineResults()}
                {!!foundRegions &&
                  foundRegions.map((region) => renderRegionRow(region))}
                {!!foundCities &&
                  foundCities.map((location) => renderCityRow(location))}
                {!!foundLocations &&
                  foundLocations.map((location) => renderLocationRow(location))}
                {!machinesFirst && resultsReady && renderMachineResults()}
                {showPlaceSearch && hasResults && (
                  <ListRow
                    title={`Search map for "${q.trim()}"`}
                    subtitle="Look up a city, address, or other place"
                    left={
                      <MaterialIcons
                        name="search"
                        size={25}
                        style={s.placeSearchIcon}
                      />
                    }
                    onPress={() => geocodeSearch(q)}
                  />
                )}
              </ScrollView>
            </View>
          </SafeAreaView>
        </SafeAreaProvider>
      </Modal>
      <View style={s.searchMapContainer}>
        <Pressable
          style={({ pressed }) => [
            {},
            s.searchMap,
            s.searchMapChild,
            pressed ? s.pressed : s.notPressed,
          ]}
          onPress={openSearch}
        >
          <MaterialIcons name="search" size={25} style={s.searchIcon} />
          <Text
            numberOfLines={1}
            style={[s.inputPlaceholder, s.regular]}
            maxFontSizeMultiplier={1.3}
          >
            {searchBarText ? searchBarText : SEARCH_PLACEHOLDER}
          </Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [
            {},
            s.buttonContainerStyle,
            s.searchMapChild,
            pressed ? s.filterPressed : s.filterNotPressed,
          ]}
          onPress={onPressFilter}
        >
          <Entypo name="sound-mix" size={24} style={s.filterIcon} />
        </Pressable>
      </View>
    </View>
  );
};

const getStyles = (theme, deviceWidth) =>
  StyleSheet.create({
    regular: {
      fontFamily: "Nunito",
      fontWeight: "400",
    },
    italic: {
      fontFamily: "Nunito",
      fontWeight: "400",
      fontStyle: "italic",
    },
    bold: {
      fontFamily: "Nunito",
      fontWeight: "700",
    },
    modalContainer: {
      flex: 1,
      marginTop: Platform.OS === "ios" ? 0 : 10,
    },
    searchMapContainer: {
      marginTop: 0,
      flex: 1,
      alignItems: "center",
      width: deviceWidth - 30,
      flexDirection: "row",
      height: 45,
    },
    searchMapChild: {
      flexDirection: "row",
      alignItems: "center",
      shadowColor:
        theme.theme == "dark" ? "rgb(0, 0, 0)" : "rgb(126, 126, 145)",
      shadowOffset: {
        width: 0,
        height: 2,
      },
      shadowOpacity: 0.25,
      shadowRadius: 3.84,
      elevation: 5,
      overflow: "visible",
      height: 45,
    },
    searchMap: {
      flex: 1,
      borderBottomLeftRadius: 25,
      borderTopLeftRadius: 25,
      paddingLeft: 10,
      borderWidth: theme.theme == "dark" ? 1 : 0,
      borderColor: theme.theme == "dark" ? theme.base1 : "transparent",
      borderRightWidth: 0,
    },
    buttonContainerStyle: {
      justifyContent: "center",
      width: 55,
      borderBottomRightRadius: 25,
      borderTopRightRadius: 25,
      backgroundColor: theme.pink2,
    },
    searchIcon: {
      paddingLeft: 5,
      color: theme.theme == "dark" ? theme.text : theme.purple,
    },
    inputPlaceholder: {
      color: theme.placeholder,
      paddingLeft: 5,
      fontSize: deviceWidth < 321 ? 14 : 18,
      flex: 1,
    },
    inputStyle: {
      paddingLeft: 5,
      paddingRight: 40,
      flex: 1,
      color: theme.text,
      fontSize: 18,
      includeFontPadding: false,
      textAlignVertical: "center",
      paddingVertical: 8,
    },
    inputContainer: {
      borderWidth: 1,
      backgroundColor: theme.white,
      borderRadius: 25,
      flex: 1,
      borderColor: theme.theme == "dark" ? theme.base4 : theme.indigo4,
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      paddingLeft: 0,
      marginRight: 15,
    },
    machineThumbnail: {
      width: 56,
      height: 42,
      marginRight: 12,
    },
    showMoreRow: {
      paddingHorizontal: 16,
      paddingVertical: 10,
      backgroundColor: theme.theme == "dark" ? theme.base2 : theme.base3,
    },
    showMoreRowPressed: {
      backgroundColor: theme.base4,
      opacity: 0.8,
    },
    showMoreText: {
      textAlign: "center",
      fontSize: 18,
      color: theme.blue4,
      textDecorationLine: "underline",
    },
    placeSearchIcon: {
      marginRight: 12,
      color: theme.theme == "dark" ? theme.text : theme.purple,
    },
    filterIcon: {
      paddingRight: 6,
      color: theme.theme == "dark" ? theme.text : theme.purple,
    },
    recentSearchHistory: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "baseline",
      marginTop: 15,
      paddingHorizontal: 16,
      paddingVertical: 8,
      backgroundColor: theme.theme == "dark" ? theme.base2 : theme.base3,
    },
    searchHistoryTitle: {
      color: theme.pink1,
      fontSize: 18,
    },
    clearButton: {
      color: theme.text,
      textTransform: "uppercase",
    },
    clear: {
      color: theme.text2,
      marginLeft: 5,
      marginRight: 5,
    },
    cityRegionRow: {
      marginLeft: 8,
      fontSize: 16,
      color: theme.pink1,
    },
    pressed: {
      backgroundColor: theme.base3,
    },
    notPressed: {
      backgroundColor: theme.theme == "dark" ? theme.white : theme.base2,
    },
    filterPressed: {
      backgroundColor: theme.white,
    },
    filterNotPressed: {
      backgroundColor: theme.theme == "dark" ? theme.base2 : theme.pink2,
      borderWidth: theme.theme == "dark" ? 1 : 0,
      borderColor: theme.theme == "dark" ? theme.base1 : "transparent",
      borderLeftWidth: 0,
    },
    errorText: {
      color: "red",
      textAlign: "center",
      fontSize: 16,
      paddingHorizontal: 10,
      marginTop: 15,
    },
    goToFilterText: {
      marginHorizontal: 30,
      color: theme.text3,
      textAlign: "center",
    },
    link: {
      textDecorationLine: "underline",
      color: theme.purple2,
    },
    smallFilterIcon: {
      color: theme.purple2,
    },
  });

Search.propTypes = {
  navigate: PropTypes.func,
  regions: PropTypes.object,
  query: PropTypes.object,
  user: PropTypes.object,
  getLocationsByRegion: PropTypes.func,
  setSearchBarText: PropTypes.func,
  clearSearchBarText: PropTypes.func,
  onOpenSearch: PropTypes.func,
  onPressFilter: PropTypes.func,
  onSelectMachine: PropTypes.func,
  machines: PropTypes.array,
};

const mapStateToProps = ({ regions, query, user, machines }) => ({
  regions,
  query,
  user,
  machines: machines.machines,
});
const mapDispatchToProps = (dispatch) => ({
  triggerUpdateBounds: (bounds) => dispatch(triggerUpdateBounds(bounds)),
  getLocationsByRegion: (region) => dispatch(getLocationsByRegion(region)),
  setSearchBarText: (searchBarText) =>
    dispatch(setSearchBarText(searchBarText)),
  clearSearchBarText: () => dispatch(clearSearchBarText()),
});
export default connect(mapStateToProps, mapDispatchToProps)(Search);
