import React, { useContext, useEffect, useRef, useState } from "react";
import { connect, useDispatch } from "react-redux";
import { FlatList, Modal, Pressable, StyleSheet, View } from "react-native";
import { ThemeContext } from "../theme-context";
import { ButtonGroup, DropDownButton, Screen, Text } from "../components";
import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons/static";
import {
  updateNumMachinesSelected,
  updateViewFavoriteLocations,
  selectedLocationTypeFilterMulti,
  selectedOperatorFilter,
  clearFilters,
  setMachineFilterMulti,
  setMachineVersionFilter,
  setIcFilter,
  selectedManufacturerFilter,
  setMachineTypeFilter,
  setMachineYearFilter,
  setLocationIcFilter,
  setAllAgesFilter,
  setPaymentTypeFilter,
  setNotInLifeListFilter,
  reloadMapMarkers,
  clearSelectedState,
  addMachineToList,
} from "../actions";
import { fetchLifeListMachineIds } from "../actions/user_actions";
import {
  getLocationTypeName,
  getOperatorName,
  filterSelected,
} from "../selectors";
import { registerCallback } from "../utils/navigationCallbacks";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

const FilterMap = ({
  locationTypeName,
  operatorName,
  hasFilterSelected,
  query,
  user,
  machineList,
  minMachineYear,
  maxMachineYear,
  navigation,
}) => {
  const { theme } = useContext(ThemeContext);
  const s = getStyles(theme);
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();

  const {
    machines = [],
    locationTypeIds = [],
    numMachines,
    viewByFavoriteLocations,
    machineGroupId,
    icFilter,
    manufacturerFilter = [],
    machineTypeFilter = "",
    machineYearGte = null,
    machineYearLte = null,
    locationIcFilter = false,
    allAgesFilter = false,
    paymentTypeFilter = false,
    notInLifeListFilter = false,
  } = query;
  const { loggedIn, id: userId, lifeListFetched, lifeListMachineIds } = user;
  const lifeListEmpty = lifeListFetched && lifeListMachineIds.length === 0;
  const { navigate } = navigation;

  const allYears = Array.from(
    { length: maxMachineYear - minMachineYear + 1 },
    (_, i) => minMachineYear + i,
  );

  const [yearModalTarget, setYearModalTarget] = useState(null); // 'gte' | 'lte'

  const updateYearGte = (val) =>
    dispatch(setMachineYearFilter(val, machineYearLte));
  const updateYearLte = (val) =>
    dispatch(setMachineYearFilter(machineYearGte, val));

  const navigatingToFindMachine = useRef(false);
  const machineListRef = useRef(machineList);
  useEffect(() => {
    machineListRef.current = machineList;
  }, [machineList]);

  const initialQueryRef = useRef(query);
  const queryRef = useRef(query);
  useEffect(() => {
    queryRef.current = query;
  }, [query]);

  useEffect(() => {
    const unsubscribeBeforeRemove = navigation.addListener(
      "beforeRemove",
      () => {
        if (queryRef.current !== initialQueryRef.current) {
          dispatch(reloadMapMarkers());
        }
      },
    );
    const unsubscribeFocus = navigation.addListener("focus", () => {
      if (navigatingToFindMachine.current) {
        navigatingToFindMachine.current = false;
        dispatch(setMachineFilterMulti(machineListRef.current));
      }
    });
    return () => {
      unsubscribeBeforeRemove();
      unsubscribeFocus();
    };
  }, [navigation]);

  useEffect(() => {
    return navigation.addListener("focus", () => {
      if (loggedIn) dispatch(fetchLifeListMachineIds());
    });
  }, [navigation, loggedIn]);

  const getIdx = (value) => {
    switch (value) {
      case "2":
        return 1;
      case "5":
        return 2;
      case "10":
        return 3;
      case "20":
        return 4;
      default:
        return 0;
    }
  };

  const getNumMachines = (idx) => {
    switch (idx) {
      case 1:
        return "2";
      case 2:
        return "5";
      case 3:
        return "10";
      case 4:
        return "20";
      default:
        return 0;
    }
  };

  const setNumMachinesSelected = (idx) => {
    dispatch(updateNumMachinesSelected(getNumMachines(idx)));
  };

  const updateViewFavorites = (idx) => {
    dispatch(updateViewFavoriteLocations(idx));
  };

  const setFilterByMachineVersion = (idx, machine_group_id) => {
    dispatch(setMachineVersionFilter(idx === 0 ? machine_group_id : undefined));
  };

  const goToFindLocationType = () => {
    navigation.navigate("FindLocationType", {
      multiSelect: true,
      selectedIds: locationTypeIds,
      onGoBackId: registerCallback((ids) => {
        dispatch(selectedLocationTypeFilterMulti(ids));
      }),
    });
  };

  const goToFindOperator = () => {
    navigation.navigate("FindOperator", {
      selectedOperatorId: query.selectedOperator,
      onGoBackId: registerCallback((id) => {
        dispatch(selectedOperatorFilter(id));
      }),
    });
  };

  const goToMap = () => {
    if (queryRef.current !== initialQueryRef.current) {
      dispatch(reloadMapMarkers());
    }
    navigation.navigate("MapTab");
  };

  return (
    <SafeAreaView edges={[]} style={{ flex: 1 }}>
      <Screen contentContainerStyle={{ paddingBottom: insets.bottom }}>
        <View style={{ marginHorizontal: 10, marginBottom: 10 }}>
          <View style={s.filterSection}>
            <Text style={[s.filterSectionTitle, s.extraBold]}>
              Machine Filters
            </Text>
            <Text style={[s.filterTitle, s.bold, s.paddingFirst]}>Machine</Text>
            <DropDownButton
              title={
                machines.length > 1
                  ? "Multiple machines"
                  : machines.length === 1
                    ? machines[0].name
                    : "All"
              }
              onPress={() => {
                dispatch(clearSelectedState());
                machines.forEach((m) => dispatch(addMachineToList(m)));
                navigatingToFindMachine.current = true;
                navigate("FindMachine", {
                  machineFilter: true,
                  multiSelect: true,
                  showDone: machines.length > 0,
                  manufacturerFilter,
                  machineTypeFilter,
                  machineYearGte,
                  machineYearLte,
                });
              }}
              margin={s.dropdownMargin}
            />
            {machines.length === 1 && machines[0].machine_group_id && (
              <>
                <MaterialCommunityIcons
                  name="arrow-down"
                  size={18}
                  style={[{ textAlign: "center" }, s.pink]}
                />
                <Text style={[s.filterTitle, s.bold, s.paddingRL10, s.pink]}>
                  ...This machine version, or all?
                </Text>
                <ButtonGroup
                  onPress={(idx) =>
                    setFilterByMachineVersion(idx, machines[0].machine_group_id)
                  }
                  selectedIndex={machineGroupId ? 0 : 1}
                  buttons={["All Versions", "Selected Version"]}
                />
              </>
            )}
            {machines.length === 1 && machines[0].ic_eligible && (
              <>
                <MaterialCommunityIcons
                  name="arrow-down"
                  size={18}
                  style={[{ textAlign: "center" }, s.pink]}
                />
                <Text style={[s.filterTitle, s.bold, s.paddingRL10, s.pink]}>
                  ...Has Stern Insider Connected?
                </Text>
                <ButtonGroup
                  onPress={(idx) => dispatch(setIcFilter(idx === 1))}
                  selectedIndex={icFilter ? 1 : 0}
                  buttons={["Doesn't matter", "Has IC"]}
                />
              </>
            )}
            <Text style={[s.filterTitle, s.bold, s.marginTop15, s.paddingRL10]}>
              Manufacturer
            </Text>
            <DropDownButton
              title={
                manufacturerFilter.length > 1
                  ? "Multiple manufacturers"
                  : manufacturerFilter.length === 1
                    ? manufacturerFilter[0]
                    : "All"
              }
              onPress={() =>
                navigation.navigate("FindManufacturer", {
                  selectedManufacturers: manufacturerFilter,
                  onGoBackId: registerCallback((manufacturers) => {
                    dispatch(selectedManufacturerFilter(manufacturers));
                  }),
                })
              }
              margin={s.dropdownMargin}
            />
            <Text style={[s.filterTitle, s.bold, s.marginTop15, s.paddingRL10]}>
              Machine type
            </Text>
            <ButtonGroup
              onPress={(idx) =>
                dispatch(setMachineTypeFilter(idx === 1 ? "em" : ""))
              }
              selectedIndex={machineTypeFilter === "em" ? 1 : 0}
              buttons={["All", "EM"]}
            />
            <Text style={[s.filterTitle, s.bold, s.marginTop15, s.paddingRL10]}>
              Machine year
            </Text>
            <View style={s.yearRangeContainer}>
              {[
                { label: "From", value: machineYearGte, target: "gte" },
                { label: "To", value: machineYearLte, target: "lte" },
              ].map(({ label, value, target }) => {
                const isGte = target === "gte";
                const update = isGte ? updateYearGte : updateYearLte;
                const minVal = isGte
                  ? minMachineYear
                  : (machineYearGte ?? minMachineYear);
                const maxVal = isGte
                  ? (machineYearLte ?? maxMachineYear)
                  : maxMachineYear;
                return (
                  <View key={target} style={s.yearStepper}>
                    <Text style={[s.yearLabel, s.bold]}>{label}</Text>
                    <View style={s.yearControls}>
                      <Pressable
                        onPress={() => {
                          if (value === null) return;
                          const next = value - 1;
                          update(next < minVal ? null : next);
                        }}
                        style={({ pressed }) => [
                          s.yearButton,
                          pressed && s.yearButtonPressed,
                        ]}
                      >
                        <Text style={[s.yearButtonText, s.bold]}>−</Text>
                      </Pressable>
                      <Pressable onPress={() => setYearModalTarget(target)}>
                        <Text style={[s.yearValue, s.bold]}>
                          {value ?? "--"}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          if (value === null) {
                            update(isGte ? minVal : maxVal);
                          } else {
                            const next = value + 1;
                            update(next > maxVal ? null : next);
                          }
                        }}
                        style={({ pressed }) => [
                          s.yearButton,
                          pressed && s.yearButtonPressed,
                        ]}
                      >
                        <Text style={[s.yearButtonText, s.bold]}>+</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
            <Modal
              visible={yearModalTarget !== null}
              transparent
              animationType="fade"
              onRequestClose={() => setYearModalTarget(null)}
            >
              <Pressable
                style={s.yearModalOverlay}
                onPress={() => setYearModalTarget(null)}
              >
                <View style={[s.yearModalContent, s.boxShadow]}>
                  <FlatList
                    data={
                      yearModalTarget === "lte"
                        ? [...allYears].reverse()
                        : allYears
                    }
                    keyExtractor={(item) => String(item)}
                    initialScrollIndex={0}
                    getItemLayout={(_, index) => ({
                      length: 44,
                      offset: 44 * index,
                      index,
                    })}
                    renderItem={({ item }) => {
                      const currentVal =
                        yearModalTarget === "gte"
                          ? machineYearGte
                          : machineYearLte;
                      const isSelected = item === currentVal;
                      return (
                        <Pressable
                          onPress={() => {
                            if (yearModalTarget === "gte") updateYearGte(item);
                            else updateYearLte(item);
                            setYearModalTarget(null);
                          }}
                          style={({ pressed }) => [
                            s.yearModalItem,
                            isSelected && s.yearModalItemSelected,
                            pressed && s.yearButtonPressed,
                          ]}
                        >
                          <Text
                            style={[
                              s.yearModalItemText,
                              s.medium,
                              isSelected && s.yearModalItemTextSelected,
                              isSelected && s.bold,
                            ]}
                          >
                            {item}
                          </Text>
                        </Pressable>
                      );
                    }}
                  />
                </View>
              </Pressable>
            </Modal>
          </View>
          <View style={s.filterSection}>
            <Text style={[s.filterSectionTitle, s.extraBold]}>
              Location Filters
            </Text>
            <Text
              style={[s.filterTitle, s.bold, s.paddingFirst, s.paddingRL10]}
            >
              Limit by number of machines
            </Text>
            <ButtonGroup
              onPress={setNumMachinesSelected}
              selectedIndex={getIdx(numMachines)}
              buttons={["All", "2+", "5+", "10+", "20+"]}
            />
            <Text style={[s.filterTitle, s.bold, s.marginTop15, s.paddingRL10]}>
              All Ages?
            </Text>
            <ButtonGroup
              onPress={(idx) => dispatch(setAllAgesFilter(idx === 1))}
              selectedIndex={allAgesFilter ? 1 : 0}
              buttons={["All", "All Ages"]}
            />
            <Text style={[s.filterTitle, s.bold, s.marginTop15, s.paddingRL10]}>
              Free Play?
            </Text>
            <ButtonGroup
              onPress={(idx) => dispatch(setPaymentTypeFilter(idx === 1))}
              selectedIndex={paymentTypeFilter ? 1 : 0}
              buttons={["Any", "Free Play"]}
            />
            <Text style={[s.filterTitle, s.bold, s.marginTop15, s.paddingRL10]}>
              Location type
            </Text>
            <DropDownButton
              title={
                locationTypeIds.length > 1 ? "Multiple types" : locationTypeName
              }
              onPress={() => goToFindLocationType()}
              margin={s.dropdownMargin}
            />
            <Text style={[s.filterTitle, s.bold, s.marginTop15, s.paddingRL10]}>
              Location has at least 1 Stern Insider Connected machine?
            </Text>
            <ButtonGroup
              onPress={(idx) => dispatch(setLocationIcFilter(idx === 1))}
              selectedIndex={locationIcFilter ? 1 : 0}
              buttons={["All", "Has IC"]}
            />
            <Text style={[s.filterTitle, s.bold, s.marginTop15, s.paddingRL10]}>
              Operator
            </Text>
            <DropDownButton
              title={operatorName}
              onPress={() => goToFindOperator()}
              margin={s.dropdownMargin}
            />
            <Text style={[s.filterTitle, s.bold, s.marginTop15, s.paddingRL10]}>
              Saved locations or all
            </Text>
            <ButtonGroup
              onPress={updateViewFavorites}
              selectedIndex={viewByFavoriteLocations ? 1 : 0}
              buttons={["All", "My Saved"]}
            />
            {loggedIn && (
              <>
                <Text
                  style={[s.filterTitle, s.bold, s.marginTop15, s.paddingRL10]}
                >
                  Has a machine not in your life list?
                </Text>
                <View
                  style={lifeListEmpty && !notInLifeListFilter && s.disabled}
                  pointerEvents={
                    lifeListEmpty && !notInLifeListFilter ? "none" : "auto"
                  }
                >
                  <ButtonGroup
                    onPress={(idx) =>
                      dispatch(setNotInLifeListFilter(idx === 1))
                    }
                    selectedIndex={notInLifeListFilter ? 1 : 0}
                    buttons={["All", "Not in List"]}
                  />
                </View>
                {lifeListEmpty && (
                  <Text style={[s.lifeListHint, s.medium, s.paddingRL10]}>
                    Your life list is empty.{" "}
                    <Text
                      style={[s.lifeListLink, s.bold]}
                      onPress={() =>
                        navigate("UserProfilePublic", {
                          userId,
                          scrollToMachineList: true,
                        })
                      }
                    >
                      Add machines
                    </Text>{" "}
                    to use this filter.
                  </Text>
                )}
              </>
            )}
          </View>
        </View>
      </Screen>
      {hasFilterSelected ? (
        <View style={[s.bottomTab, s.boxShadow, s.bottomTabBoxShadow]}>
          <View style={s.bottomTabInner}>
            <Text
              maxFontSizeMultiplier={1.5}
              style={[s.bottomTabClear, s.bold]}
              onPress={() => dispatch(clearFilters())}
            >
              Clear Filters
            </Text>
            <View style={[s.bottomTabApplyButton, s.boxShadow]}>
              <Text
                maxFontSizeMultiplier={1.5}
                style={[s.bottomTabApply, s.bold]}
                onPress={() => goToMap()}
              >
                Apply Filters
              </Text>
            </View>
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    medium: {
      fontFamily: "Nunito",
      fontWeight: "500",
    },
    bold: {
      fontFamily: "Nunito",
      fontWeight: "700",
    },
    extraBold: {
      fontFamily: "Nunito",
      fontWeight: "800",
    },
    filterTitle: {
      textAlign: "center",
      fontSize: 16,
      color: theme.text2,
      marginBottom: 5,
    },
    filterSection: {
      marginTop: 15,
      marginHorizontal: 5,
      paddingVertical: 12,
      paddingHorizontal: 6,
      borderRadius: 15,
      backgroundColor: theme.base2,
      borderWidth: 4,
      borderColor: theme.theme == "dark" ? theme.base4 : "#ebebf2",
    },
    filterSectionTitle: {
      fontSize: 20,
      color: theme.theme == "dark" ? theme.pink1 : theme.purple,
      textAlign: "center",
    },
    pink: {
      color: theme.pink1,
    },
    marginTop15: {
      marginTop: 15,
    },
    paddingRL10: {
      paddingHorizontal: 10,
    },
    paddingFirst: {
      paddingTop: 10,
      paddingHorizontal: 10,
    },
    dropdownMargin: {
      marginHorizontal: 10,
      marginTop: 0,
      marginBottom: 5,
    },
    disabled: {
      opacity: 0.5,
    },
    lifeListHint: {
      textAlign: "center",
      fontSize: 14,
      color: theme.text2,
      marginTop: 5,
    },
    lifeListLink: {
      textDecorationLine: "underline",
    },
    bottomTab: {
      position: "fixed",
      bottom: 0,
      backgroundColor: theme.white,
      width: "100%",
      height: 100,
      paddingTop: 10,
    },
    bottomTabInner: {
      flexDirection: "row",
      justifyContent: "space-around",
      alignItems: "center",
      height: 50,
    },
    bottomTabClear: {
      textDecorationLine: "underline",
      fontSize: 16,
      color: theme.text,
    },
    bottomTabApplyButton: {
      borderRadius: 30,
      backgroundColor: theme.purple,
    },
    bottomTabApply: {
      paddingVertical: 10,
      paddingHorizontal: 15,
      fontSize: 15,
      color: theme.white,
    },
    yearRangeContainer: {
      flexDirection: "row",
      justifyContent: "space-around",
      marginHorizontal: 10,
      marginTop: 5,
    },
    yearStepper: {
      alignItems: "center",
    },
    yearLabel: {
      fontSize: 13,
      color: theme.text2,
      marginBottom: 4,
    },
    yearControls: {
      flexDirection: "row",
      alignItems: "center",
    },
    yearButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.theme == "dark" ? theme.base3 : theme.base4,
      alignItems: "center",
      justifyContent: "center",
    },
    yearButtonPressed: {
      opacity: 0.6,
    },
    yearButtonText: {
      fontSize: 20,
      color: theme.text2,
      lineHeight: 24,
    },
    yearValue: {
      width: 52,
      textAlign: "center",
      fontSize: 18,
      color: theme.text,
    },
    yearModalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.4)",
      justifyContent: "center",
      alignItems: "center",
    },
    yearModalContent: {
      backgroundColor: theme.white,
      borderRadius: 12,
      width: 160,
      maxHeight: 300,
      overflow: "hidden",
    },
    yearModalItem: {
      height: 44,
      justifyContent: "center",
      alignItems: "center",
    },
    yearModalItemSelected: {
      backgroundColor: theme.theme == "dark" ? theme.base3 : theme.base4,
    },
    yearModalItemText: {
      fontSize: 16,
      color: theme.text,
    },
    yearModalItemTextSelected: {
      color: theme.text2,
    },
    boxShadow: {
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
    },
    bottomTabBoxShadow: {
      shadowOffset: {
        width: 0,
        height: -2,
      },
    },
  });

const mapStateToProps = (state) => {
  const { query, user } = state;
  const locationTypeName = getLocationTypeName(state);
  const operatorName = getOperatorName(state);
  const hasFilterSelected = filterSelected(state);
  const machineList = state.location.machineList;
  const allMachineYears = state.machines.machines
    .map((m) => m.year)
    .filter(Boolean);
  const minMachineYear = Math.min(...allMachineYears);
  const maxMachineYear = Math.max(...allMachineYears);

  return {
    locationTypeName,
    query,
    user,
    operatorName,
    hasFilterSelected,
    machineList,
    minMachineYear,
    maxMachineYear,
  };
};

export default connect(mapStateToProps)(FilterMap);
