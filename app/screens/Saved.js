import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { connect } from "react-redux";
import { FlatList, Linking, StyleSheet, View } from "react-native";
import FontAwesome5 from "@react-native-vector-icons/fontawesome5/static";
import { ThemeContext } from "../theme-context";
import {
  LocationCard,
  NotLoggedIn,
  ScrollToTop,
  SortOrderButton,
  SortOrderModal,
  Text,
} from "../components";
import { getDistance, getDistanceWithUnit } from "../utils/utilityFunctions";
import {
  LOCATION_SORT_NEAR,
  LOCATION_SORT_OPTIONS,
  resolveLocationSort,
} from "../utils/constants";
import {
  selectFavoriteLocationFilterBy,
  fetchLifeListMachineIds,
} from "../actions/user_actions";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const RECENTLY_SAVED_SORT = {
  key: "recently_saved",
  label: "Recently Saved by You",
  summary: "by recently saved",
};
const SAVED_SORT_OPTIONS = [...LOCATION_SORT_OPTIONS, RECENTLY_SAVED_SORT];

const compareNames = (a, b) => {
  const locA = a.location.name.toUpperCase();
  const locB = b.location.name.toUpperCase();
  return locA < locB ? -1 : locA === locB ? 0 : 1;
};

const descendingThenName = (getValue) => (a, b) => {
  const valA = getValue(a.location) ?? "";
  const valB = getValue(b.location) ?? "";
  if (valA === valB) return compareNames(a, b);
  return valA < valB ? 1 : -1;
};

const sortLocations = (locations, sortKey, lat, lon) => {
  const locs = [...locations];
  switch (sortKey) {
    case LOCATION_SORT_NEAR:
      return locs.sort(
        (a, b) =>
          getDistance(lat, lon, a.location.lat, a.location.lon) -
          getDistance(lat, lon, b.location.lat, b.location.lon),
      );
    case "alpha":
      return locs.sort(compareNames);
    case "machine_count":
      return locs.sort(descendingThenName((l) => l.machines.length));
    case "updated":
      return locs.sort(descendingThenName((l) => l.date_last_updated));
    case "fave_count":
      return locs.sort(descendingThenName((l) => l.fave_count));
    case RECENTLY_SAVED_SORT.key:
      return locs.sort(
        (a, b) => new Date(b.created_at) - new Date(a.created_at),
      );
    default:
      return locs;
  }
};

export const Saved = ({
  locations,
  user,
  navigation,
  selectFavoriteLocationFilterBy,
  fetchLifeListMachineIds,
}) => {
  const { theme } = useContext(ThemeContext);
  const s = getStyles(theme);
  const insets = useSafeAreaInsets();
  const [showScrollToTop, setShowScrollToTop] = useState(false);
  const [sortModalVisible, setSortModalVisible] = useState(false);
  const flatListRef = useRef(null);
  const {
    id: userId,
    loggedIn,
    unitPreference,
    faveLocations,
    selectedFavoriteLocationFilter,
    lat,
    lon,
    lifeListMachineIds,
    locationTrackingServicesEnabled,
  } = user;
  const canSort = loggedIn && faveLocations.length > 1;
  const sortKey = resolveLocationSort(
    selectedFavoriteLocationFilter,
    locationTrackingServicesEnabled,
  );
  const sortSummary = SAVED_SORT_OPTIONS.find(
    (option) => option.key === sortKey,
  )?.summary;

  useEffect(() => {
    navigation.setOptions({
      headerRight: canSort
        ? () => <SortOrderButton onPress={() => setSortModalVisible(true)} />
        : undefined,
    });
  }, [navigation, canSort]);

  const updateSort = (sortKey) => {
    selectFavoriteLocationFilterBy(sortKey);
    flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
  };

  const sortedLocations = useMemo(
    () => sortLocations(faveLocations, sortKey, lat, lon),
    [faveLocations, sortKey],
  );
  const lifeListMachineIdSet = useMemo(
    () => new Set(lifeListMachineIds),
    [lifeListMachineIds],
  );

  // Keep the "not in list" counts fresh every time this screen is viewed,
  // since machines can be added/removed from the life list elsewhere (e.g.
  // MachineDetails) without this screen knowing.
  useEffect(() => {
    return navigation.addListener("focus", () => {
      if (loggedIn) fetchLifeListMachineIds();
    });
  }, [navigation, loggedIn]); // eslint-disable-line

  const handleScroll = (event) => {
    const positionY = event.nativeEvent.contentOffset.y;
    setShowScrollToTop(positionY > 150);
  };

  const scrollToTop = () => {
    flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  return (
    <View style={s.background}>
      <SortOrderModal
        visible={sortModalVisible}
        closeModal={() => setSortModalVisible(false)}
        options={SAVED_SORT_OPTIONS}
        selectedKey={sortKey}
        onSelect={updateSort}
      >
        {!locationTrackingServicesEnabled && (
          <View style={s.trackingNote}>
            <Text style={[s.trackingNoteText, s.regular]}>
              Location tracking must be enabled to sort by Near.
            </Text>
            <Text
              style={[s.trackingNoteText, s.regular, s.link]}
              onPress={() => Linking.openSettings()}
            >
              Go to phone settings to enable
            </Text>
          </View>
        )}
      </SortOrderModal>
      {!loggedIn ? (
        <NotLoggedIn
          text={`Please log in to start saving your favorite locations.`}
          onPress={() => navigation.navigate("Login")}
        />
      ) : (
        <View style={{ flex: 1 }}>
          {sortedLocations.length > 0 ? (
            <View style={{ flex: 1 }}>
              <FlatList
                ref={flatListRef}
                data={sortedLocations}
                keyExtractor={(item) => `saved-${item.location.id}`}
                onScroll={handleScroll}
                scrollEventThrottle={16}
                scrollsToTop={false}
                ListHeaderComponent={
                  canSort && !!sortSummary ? (
                    <Text style={[s.sortSummaryText, s.regular]}>
                      {"Results sorted "}
                      <Text
                        style={[s.regular, s.link]}
                        onPress={() => setSortModalVisible(true)}
                      >
                        {sortSummary}
                      </Text>
                    </Text>
                  ) : null
                }
                contentContainerStyle={{
                  paddingTop: 10,
                  paddingBottom: insets.bottom,
                }}
                renderItem={({ item }) => (
                  <LocationCard
                    locationType={
                      item.location.location_type_id
                        ? (locations.locationTypes.find(
                            (l) => l.id === item.location.location_type_id,
                          ) ?? {})
                        : {}
                    }
                    name={item.location.name}
                    distance={getDistanceWithUnit(
                      lat,
                      lon,
                      item.location.lat,
                      item.location.lon,
                      unitPreference,
                    )}
                    numMachines={item.location.machines.length}
                    street={item.location.street}
                    city={item.location.city}
                    state={item.location.state}
                    zip={item.location.zip}
                    country={item.location.country}
                    machines={item.location.machines}
                    navigation={navigation}
                    id={item.location.id}
                    saved
                    notInListCount={
                      loggedIn && lifeListMachineIds.length > 0
                        ? item.location.machines.filter(
                            (machine) => !lifeListMachineIdSet.has(machine.id),
                          ).length
                        : undefined
                    }
                    userId={userId}
                    allAges={item.location.all_ages}
                    paymentType={item.location.payment_type}
                    faveCount={item.location.fave_count}
                  />
                )}
              />
              <ScrollToTop visible={showScrollToTop} onPress={scrollToTop} />
            </View>
          ) : (
            <View style={{ margin: 15 }}>
              <Text style={s.noSaved}>{`You have no saved locations.`}</Text>
              <FontAwesome5 name="heart" style={s.savedIcon} />
              <Text
                style={{ fontSize: 18, textAlign: "center" }}
              >{`To save your favorite locations, lookup a location then click the heart icon.`}</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    background: {
      flex: 1,
      backgroundColor: theme.base1,
    },
    savedIcon: {
      fontSize: 50,
      marginTop: 15,
      marginBottom: 15,
      textAlign: "center",
      color: theme.red2,
    },
    noSaved: {
      fontSize: 18,
      textAlign: "center",
      color: theme.text2,
    },
    regular: {
      fontFamily: "Nunito",
      fontWeight: "400",
    },
    trackingNote: {
      marginTop: 15,
      paddingHorizontal: 30,
    },
    trackingNoteText: {
      textAlign: "center",
      fontSize: 16,
      marginBottom: 10,
    },
    link: {
      textDecorationLine: "underline",
      color: theme.blue4,
    },
    sortSummaryText: {
      textAlign: "center",
      fontSize: 15,
      paddingHorizontal: 20,
      marginBottom: 10,
    },
  });

Saved.propTypes = {
  locations: PropTypes.object,
  user: PropTypes.object,
  navigation: PropTypes.object,
  selectFavoriteLocationFilterBy: PropTypes.func,
  fetchLifeListMachineIds: PropTypes.func,
};

const mapStateToProps = ({ locations, user }) => ({ locations, user });
const mapDispatchToProps = (dispatch) => ({
  selectFavoriteLocationFilterBy: (idx) =>
    dispatch(selectFavoriteLocationFilterBy(idx)),
  fetchLifeListMachineIds: () => dispatch(fetchLifeListMachineIds()),
});
export default connect(mapStateToProps, mapDispatchToProps)(Saved);
