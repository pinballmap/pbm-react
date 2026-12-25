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
import PbmButton from "./PbmButton";

const Search = ({
  navigate,
  regions: regionsProp,
  query,
  user,
  getLocationsByRegion,
  triggerUpdateBounds,
  setSearchBarText,
  clearSearchBarText,
  onOpenSearch,
  onPressFilter,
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
  const venueLabel = (l) => (l.city ? `${l.value} (${placeName(l)})` : l.label);

  const [q, setQ] = useState("");
  const [foundLocations, setFoundLocations] = useState([]);
  const [foundCities, setFoundCities] = useState([]);
  const [foundRegions, setFoundRegions] = useState([]);
  const [searchModalVisible, setSearchModalVisible] = useState(false);
  const [showSubmitButton, setShowSubmitButton] = useState(false);
  const [searching, setSearching] = useState(false);
  const [recentSearchHistory, setRecentSearchHistory] = useState([]);
  const [geocodeError, setGeocodeError] = useState("");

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
        setShowSubmitButton(true);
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
    setShowSubmitButton(false);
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
    <Pressable
      style={({ pressed }) => [{}, pressed ? s.pressed : s.notPressed]}
      key={region.id}
      onPress={() => handleRegionSelect(region)}
    >
      <View style={s.listContainerStyle}>
        <Text style={[s.listItemTitle, s.regular]}>{region.full_name}</Text>
        <Text style={[s.cityRegionRow, s.italic]}>Region</Text>
      </View>
    </Pressable>
  );

  const renderCityRow = (location, idx) => (
    <Pressable
      style={({ pressed }) => [{}, pressed ? s.pressed : s.notPressed]}
      key={`${location.value}-${location.country ?? ""}`}
      onPress={() => getLocationsByCity(location, idx)}
    >
      <View style={s.listContainerStyle}>
        <Text style={[s.listItemTitle, s.regular]}>{cityLabel(location)}</Text>
        <Text style={[s.cityRegionRow, s.italic]}>City</Text>
      </View>
    </Pressable>
  );

  const renderLocationRow = (location, idx) => (
    <Pressable
      style={({ pressed }) => [{}, pressed ? s.pressed : s.notPressed]}
      key={location.id}
      onPress={() => goToLocation(location, idx)}
    >
      <View style={s.listContainerStyle}>
        <Text style={[s.listItemTitle, s.regular]}>{venueLabel(location)}</Text>
      </View>
    </Pressable>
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
          style={s.clearButton}
          maxFontSizeMultiplier={1.3}
        >
          Clear All
        </Text>
      </View>
      {recentSearchHistory.map((search, idx) => {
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
        Looking for a particular machine? Use the{" "}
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
  const submitButton =
    foundLocations.length === 0 &&
    foundCities.length === 0 &&
    q !== "" &&
    showSubmitButton;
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
                    placeholder="City, Region, Venue..."
                    placeholderTextColor={theme.indigo4}
                    onChangeText={changeQuery}
                    value={q}
                    key={"search"}
                    returnKeyType={"search"}
                    onSubmitEditing={
                      submitButton
                        ? ({ nativeEvent }) => geocodeSearch(nativeEvent.text)
                        : () => {}
                    }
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
              {!!submitButton && (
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
                {!!foundRegions &&
                  foundRegions.map((region) => renderRegionRow(region))}
                {!!foundCities &&
                  foundCities.map((location) => renderCityRow(location))}
                {!!foundLocations &&
                  foundLocations.map((location) => renderLocationRow(location))}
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
            {searchBarText ? searchBarText : "City, Region, Venue..."}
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
      color: theme.text2,
    },
    inputPlaceholder: {
      color: theme.purpleLight,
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
    filterIcon: {
      paddingRight: 6,
      color: theme.purple2,
    },
    listContainerStyle: {
      paddingVertical: 15,
      paddingHorizontal: 15,
      display: "flex",
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      borderBottomColor: theme.indigo4,
      borderBottomWidth: 1,
      backgroundColor: "transparent",
    },
    listItemTitle: {
      color: theme.text2,
      marginBottom: -2,
      marginTop: -2,
      fontSize: 16,
    },
    recentSearchHistory: {
      display: "flex",
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-end",
      marginHorizontal: 15,
      marginVertical: 15,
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
};

const mapStateToProps = ({ regions, query, user }) => ({
  regions,
  query,
  user,
});
const mapDispatchToProps = (dispatch) => ({
  triggerUpdateBounds: (bounds) => dispatch(triggerUpdateBounds(bounds)),
  getLocationsByRegion: (region) => dispatch(getLocationsByRegion(region)),
  setSearchBarText: (searchBarText) =>
    dispatch(setSearchBarText(searchBarText)),
  clearSearchBarText: () => dispatch(clearSearchBarText()),
});
export default connect(mapStateToProps, mapDispatchToProps)(Search);
