import React, { useContext, useState, useRef, useEffect, useMemo } from "react";
import PropTypes from "prop-types";
import { connect } from "react-redux";
import { FlatList, Linking, StyleSheet, View } from "react-native";
import { ThemeContext } from "../theme-context";
import {
  ActivityIndicator,
  LocationCard,
  MachineSummary,
  Pagination,
  ScrollToTop,
  SortOrderButton,
  SortOrderModal,
  Text,
} from "../components";
import { getDistanceWithUnit } from "../utils/utilityFunctions";
import { LOCATION_SORT_OPTIONS, resolveLocationSort } from "../utils/constants";
import {
  selectLocationListFilterBy,
  getListLocations,
  reloadMapMarkers,
} from "../actions/locations_actions";
import { fetchLifeListMachineIds } from "../actions/user_actions";
import { getFilterSummaryText, getMachineSummaryParams } from "../selectors";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const LocationList = ({
  locations,
  user,
  query,
  filterSummary,
  machineSummaryParams,
  selectLocationListFilterBy,
  getListLocations,
  reloadMapMarkers,
  fetchLifeListMachineIds,
}) => {
  const { theme } = useContext(ThemeContext);
  const s = getStyles(theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [page, setPage] = useState(1);
  const [sortModalVisible, setSortModalVisible] = useState(false);
  const [showScrollToTop, setShowScrollToTop] = useState(false);
  const flatListRef = useRef(null);
  const needsRefetchRef = useRef(true);
  const listNeedsRefetchRef = useRef(false);
  const fetchedSortKeyRef = useRef(null);

  const {
    listLocations,
    listPagy,
    isFetchingList,
    locationTypes,
    listNeedsRefetch,
  } = locations;
  const {
    id: userId,
    loggedIn,
    lat,
    lon,
    locationTrackingServicesEnabled,
    unitPreference,
    lifeListMachineIds,
  } = user;
  const { swLat, swLon, neLat, neLon } = query;
  const sortKey = resolveLocationSort(
    locations.selectedLocationListFilter,
    locationTrackingServicesEnabled,
  );
  const sortSummary = LOCATION_SORT_OPTIONS.find(
    (option) => option.key === sortKey,
  )?.summary;
  const bounds = { swLat, swLon, neLat, neLon };

  const fetchList = (newPage, key = sortKey) => {
    fetchedSortKeyRef.current = key;
    getListLocations(bounds, newPage, key);
  };
  const lifeListMachineIdSet = useMemo(
    () => new Set(lifeListMachineIds),
    [lifeListMachineIds],
  );

  useEffect(() => {
    listNeedsRefetchRef.current = listNeedsRefetch;
  }, [listNeedsRefetch]);

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <SortOrderButton onPress={() => setSortModalVisible(true)} />
      ),
    });
  }, [navigation]);

  // Keep the "not in list" counts fresh every time this screen is viewed,
  // since machines can be added/removed from the life list elsewhere (e.g.
  // MachineDetails) without this screen knowing.
  useEffect(() => {
    return navigation.addListener("focus", () => {
      if (loggedIn) fetchLifeListMachineIds();
    });
  }, [navigation, loggedIn]); // eslint-disable-line

  // Fetch on mount and when bounds change. Skip the fetch when merely returning
  // from a child screen (e.g. LocationDetails) so the user's page and scroll
  // position are preserved, unless machines were added/removed (listNeedsRefetch).
  // sortKey is intentionally excluded: sort changes are handled by the effect
  // below.
  useEffect(() => {
    needsRefetchRef.current = true;
    return navigation.addListener("focus", () => {
      if (!needsRefetchRef.current && !listNeedsRefetchRef.current) return;
      needsRefetchRef.current = false;
      setPage(1);
      fetchList(1);
    });
  }, [navigation, swLat, swLon, neLat, neLon]); // eslint-disable-line

  useEffect(() => {
    if (!fetchedSortKeyRef.current || fetchedSortKeyRef.current === sortKey)
      return;
    setPage(1);
    flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
    fetchList(1);
  }, [sortKey]); // eslint-disable-line

  const updateSort = (newSortKey) => {
    selectLocationListFilterBy(newSortKey);
  };

  const handleScroll = (event) => {
    const positionY = event.nativeEvent.contentOffset.y;
    setShowScrollToTop(positionY > 150);
  };

  const scrollToTop = () => {
    flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  const goToPage = (newPage) => {
    setPage(newPage);
    flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
    fetchList(newPage);
  };

  const onMachineFilterChange = () => {
    setPage(1);
    fetchList(1);
    reloadMapMarkers();
  };

  const displayLocations = listLocations;

  const showPagination = listPagy && listPagy.pages > 1;
  const showSortSummary = !!sortSummary && listLocations.length > 1;

  return (
    <View style={{ flex: 1, backgroundColor: theme.base1 }}>
      <SortOrderModal
        visible={sortModalVisible}
        closeModal={() => setSortModalVisible(false)}
        options={LOCATION_SORT_OPTIONS}
        selectedKey={sortKey}
        onSelect={updateSort}
      >
        {!locationTrackingServicesEnabled && (
          <View style={s.trackingNote}>
            <Text style={[s.confirmText, s.regular]}>
              Location tracking must be enabled to sort by Near.
            </Text>
            <Text
              style={[s.confirmText, s.regular, s.link, s.margin10]}
              onPress={() => Linking.openSettings()}
            >
              Go to phone settings to enable
            </Text>
          </View>
        )}
      </SortOrderModal>
      {isFetchingList ? (
        <ActivityIndicator />
      ) : (
        <FlatList
          ref={flatListRef}
          data={displayLocations}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          scrollsToTop={false}
          ListHeaderComponent={
            <>
              {(!!filterSummary || showSortSummary) && (
                <Text style={[s.filterSummaryText, s.regular]}>
                  {filterSummary
                    ? `Showing locations with ${filterSummary}`
                    : "Results"}
                  {showSortSummary && (
                    <>
                      {filterSummary ? ", sorted " : " sorted "}
                      <Text
                        style={[s.regular, s.link]}
                        onPress={() => setSortModalVisible(true)}
                      >
                        {sortSummary}
                      </Text>
                    </>
                  )}
                </Text>
              )}
              {!!machineSummaryParams && (
                <View style={s.machineSummary}>
                  <MachineSummary
                    machineId={machineSummaryParams.machineId}
                    versionOnly={machineSummaryParams.versionOnly}
                    onFilterChange={onMachineFilterChange}
                    onShowOnMap={navigation.goBack}
                    onLocationPress={(id) =>
                      navigation.navigate("LocationDetails", { id })
                    }
                  />
                </View>
              )}
            </>
          }
          contentContainerStyle={{
            paddingTop: 10,
            paddingBottom: insets.bottom,
          }}
          renderItem={({ item }) => (
            <LocationCard
              locationType={
                item.location_type_id
                  ? (locationTypes.find(
                      (location) => location.id === item.location_type_id,
                    ) ?? {})
                  : {}
              }
              name={item.name}
              distance={
                locationTrackingServicesEnabled
                  ? getDistanceWithUnit(
                      lat,
                      lon,
                      item.lat,
                      item.lon,
                      unitPreference,
                    )
                  : undefined
              }
              street={item.street}
              city={item.city}
              state={item.state}
              zip={item.zip}
              country={item.country}
              machines={item.machine_names_first}
              navigation={navigation}
              id={item.id}
              numMachines={item.machine_count}
              notInListCount={
                loggedIn && lifeListMachineIds.length > 0 && item.machine_ids
                  ? item.machine_ids.filter(
                      (machineId) => !lifeListMachineIdSet.has(machineId),
                    ).length
                  : undefined
              }
              userId={userId}
              allAges={item.all_ages}
              paymentType={item.payment_type}
              faveCount={item.fave_count}
            />
          )}
          keyExtractor={(item) => `list-item-${item.id}`}
          ListFooterComponent={
            showPagination ? (
              <Pagination
                page={page}
                pages={listPagy.pages}
                hasNext={!!listPagy.next}
                onPageChange={goToPage}
              />
            ) : null
          }
        />
      )}
      <ScrollToTop visible={showScrollToTop} onPress={scrollToTop} />
    </View>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    regular: {
      fontFamily: "Nunito",
      fontWeight: "400",
    },
    confirmText: {
      textAlign: "center",
      fontSize: 16,
      marginHorizontal: 10,
      paddingHorizontal: 30,
    },
    margin10: {
      marginTop: 10,
      marginBottom: 5,
    },
    trackingNote: {
      marginTop: 15,
    },
    link: {
      textDecorationLine: "underline",
      color: theme.blue4,
    },
    filterSummaryText: {
      textAlign: "center",
      fontSize: 15,
      paddingHorizontal: 20,
      marginBottom: 0,
    },
    machineSummary: {
      borderRadius: 15,
      marginHorizontal: 15,
      marginTop: 10,
      marginBottom: 20,
      paddingVertical: 15,
      backgroundColor: theme.theme == "dark" ? theme.base2 : theme.base3,
    },
  });

LocationList.propTypes = {
  locations: PropTypes.object,
  user: PropTypes.object,
  query: PropTypes.object,
  filterSummary: PropTypes.string,
  machineSummaryParams: PropTypes.object,
  selectLocationListFilterBy: PropTypes.func,
  getListLocations: PropTypes.func,
  reloadMapMarkers: PropTypes.func,
  fetchLifeListMachineIds: PropTypes.func,
};

const mapStateToProps = (state) => ({
  locations: state.locations,
  user: state.user,
  query: state.query,
  filterSummary: getFilterSummaryText(state),
  machineSummaryParams: getMachineSummaryParams(state),
});
const mapDispatchToProps = (dispatch) => ({
  selectLocationListFilterBy: (idx) =>
    dispatch(selectLocationListFilterBy(idx)),
  getListLocations: (bounds, page, filterIdx) =>
    dispatch(getListLocations(bounds, page, filterIdx)),
  reloadMapMarkers: () => dispatch(reloadMapMarkers()),
  fetchLifeListMachineIds: () => dispatch(fetchLifeListMachineIds()),
});
export default connect(mapStateToProps, mapDispatchToProps)(LocationList);
