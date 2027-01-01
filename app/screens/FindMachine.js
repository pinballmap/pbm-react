import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import PropTypes from "prop-types";
import { connect, useDispatch } from "react-redux";
import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { ThemeContext } from "../theme-context";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  KeyboardAwareScrollView,
  useKeyboardState,
} from "react-native-keyboard-controller";
import { FlashList } from "@shopify/flash-list";
import MaterialIcons from "@react-native-vector-icons/material-icons/static";
import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons/static";
import {
  addMachineToLocation,
  addMachineToList,
  addMachineToLifeList,
  removeMachineFromList,
  setMachineFilter,
  getMapAreaMachineIds,
} from "../actions";
import { fetchLifeListMachineIds } from "../actions/user_actions";
import {
  ActivityIndicator,
  ALPHABET_INDEX_WIDTH,
  AlphabetIndex,
  BackglassImage,
  ButtonGroup,
  CharacterCounter,
  ListRow,
  ListRowSeparator,
  MachineThumbnail,
  PbmButton,
  ScrollToTop,
  SortOrderButton,
  SortOrderModal,
  Text,
  Toast,
  useToast,
  WarningButton,
} from "../components";
import Checkbox from "expo-checkbox";

import { alertWriteFailed } from "../utils/alertWriteFailed";
import {
  LIFE_LIST_SORT_OPTION,
  MACHINE_SORT_OPTIONS,
} from "../utils/constants";
import { MAX_MACHINE_COMMENT, isTooLong } from "../utils/textLimits";
import {
  alphaSortNameObj,
  compareMachinesForPicker,
  getMachineLetterIndexes,
  sortMachinesByLifeListMembership,
  sortMachinesByLmxCount,
  sortMachinesByManufacturer,
  sortMachinesByYear,
} from "../utils/utilityFunctions";

const MIN_MACHINES_FOR_INDEX = 50;

const IndexedRowSeparator = () => <ListRowSeparator marginRight={6} />;

const SIMPLE_SORT_OPTIONS = MACHINE_SORT_OPTIONS.filter(
  ({ key }) => key !== "lmx_count_asc" && key !== "lmx_count_desc",
);

const applySort = (array, sortOrder, lifeListIdsSet) => {
  const compare = compareMachinesForPicker;
  if (sortOrder === "year_desc")
    return sortMachinesByYear(array, "desc", compare);
  if (sortOrder === "year_asc")
    return sortMachinesByYear(array, "asc", compare);
  if (sortOrder === "manufacturer")
    return sortMachinesByManufacturer(array, compare);
  if (sortOrder === "lmx_count_asc")
    return sortMachinesByLmxCount(array, "asc", compare);
  if (sortOrder === "lmx_count_desc")
    return sortMachinesByLmxCount(array, "desc", compare);
  if (sortOrder === "not_in_life_list")
    return sortMachinesByLifeListMembership(array, lifeListIdsSet, compare);
  return alphaSortNameObj(array, compare);
};

const MachineRow = React.memo(
  ({
    machine,
    onPressItem,
    selected,
    disableSelection,
    inLifeList,
    onLifeListIconPress,
  }) => {
    const { theme } = useContext(ThemeContext);

    return (
      <ListRow
        title={machine.name}
        subtitle={[machine.manufacturer, machine.year]
          .filter(Boolean)
          .join(", ")}
        selected={selected}
        disabled={disableSelection}
        onPress={() => onPressItem(machine)}
        left={
          <MachineThumbnail
            opdbImg={machine.opdb_img}
            style={{
              width: 56,
              height: 42,
              marginRight: 12,
              opacity: disableSelection ? 0.5 : 1,
            }}
          />
        }
        right={
          inLifeList && (
            <Pressable
              hitSlop={10}
              onPress={onLifeListIconPress}
              style={{
                padding: 4,
                marginLeft: 6,
                marginRight: selected ? 0 : -8,
              }}
            >
              <MaterialCommunityIcons
                name="clipboard-list-outline"
                size={22}
                color={theme.theme === "dark" ? theme.pink1 : theme.pink3}
              />
            </Pressable>
          )
        }
      />
    );
  },
);

MachineRow.displayName = "MachineRow";

MachineRow.propTypes = {
  onPressItem: PropTypes.func,
  machine: PropTypes.object,
  selected: PropTypes.bool,
  disableSelection: PropTypes.bool,
  inLifeList: PropTypes.bool,
  onLifeListIconPress: PropTypes.func,
};

const FindMachine = ({
  navigation,
  route,
  machines: machinesProp,
  location,
  user,
  addMachineToLocation,
  addMachineToList,
  removeMachineFromList,
  setMachineFilter,
}) => {
  const { theme } = useContext(ThemeContext);
  const { width: deviceWidth } = useWindowDimensions();
  const s = getStyles(theme);
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const { toastMessage, showToast } = useToast();
  const { loggedIn, lifeListMachineIds } = user;

  const multiSelect = route.params?.multiSelect || false;
  const isFiltering = route.params?.machineFilter;
  const showFullSort =
    (multiSelect &&
      (isFiltering ||
        route.params?.activityMachineFilter ||
        route.params?.lifeListUserId)) ||
    !!route.params?.standaloneScore;
  const showSimpleSort = !!route.params?.simpleSort;
  const showSort = showFullSort || showSimpleSort;
  const showLifeListBadge = loggedIn && showFullSort;

  const sortOptions = useMemo(() => {
    if (showFullSort) {
      return loggedIn
        ? [...MACHINE_SORT_OPTIONS, LIFE_LIST_SORT_OPTION]
        : MACHINE_SORT_OPTIONS;
    }
    return SIMPLE_SORT_OPTIONS;
  }, [showFullSort, loggedIn]);

  const [sortOrder, setSortOrder] = useState("alpha");
  const [sortModalVisible, setSortModalVisible] = useState(false);
  const sortLabel = sortOptions.find(
    (option) => option.key === sortOrder,
  )?.shortLabel;

  const lifeListIdsSet = useMemo(
    () => new Set(lifeListMachineIds),
    [lifeListMachineIds],
  );

  useEffect(() => {
    return navigation.addListener("focus", () => {
      if (loggedIn) dispatch(fetchLifeListMachineIds());
    });
  }, [navigation, loggedIn]); // eslint-disable-line

  const allMachines = useMemo(() => {
    const sorted = applySort(
      [...machinesProp.machines],
      sortOrder,
      lifeListIdsSet,
    );
    const manufacturerFilter = route.params?.manufacturerFilter || [];
    const machineTypeFilter = route.params?.machineTypeFilter || "";
    const machineYearGte = route.params?.machineYearGte ?? null;
    const machineYearLte = route.params?.machineYearLte ?? null;
    let filtered = sorted;
    if (manufacturerFilter.length > 0) {
      filtered = filtered.filter((m) =>
        manufacturerFilter.includes(m.manufacturer),
      );
    }
    if (machineTypeFilter === "em") {
      filtered = filtered.filter(
        (m) => m.machine_type === "em" || m.machine_type === "me",
      );
    }
    if (machineYearGte !== null) {
      filtered = filtered.filter((m) => m.year >= machineYearGte);
    }
    if (machineYearLte !== null) {
      filtered = filtered.filter((m) => m.year <= machineYearLte);
    }
    return filtered;
  }, [sortOrder, lifeListIdsSet]); // eslint-disable-line

  const { machineList = [] } = location;
  const { mapAreaMachineIds } = machinesProp;
  const mapAreaMachineIdsRef = useRef(mapAreaMachineIds);
  useEffect(() => {
    mapAreaMachineIdsRef.current = mapAreaMachineIds;
  }, [mapAreaMachineIds]);

  const [machines, setMachines] = useState(allMachines);
  const [query, setQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [machine, setMachine] = useState({});
  const [condition, setCondition] = useState("");
  const [machinesInView, setMachinesInView] = useState(false);
  const [showScrollToTop, setShowScrollToTop] = useState(false);
  const [isFetchingMapArea, setIsFetchingMapArea] = useState(false);
  const [icEnabled, setIcEnabled] = useState(undefined);
  const [showLifeListConfirmModal, setShowLifeListConfirmModal] =
    useState(false);
  const [addingToLifeList, setAddingToLifeList] = useState(false);

  const pendingNavActionRef = useRef(null);
  const isConfirmingLifeListRef = useRef(false);
  const isFirstRender = useRef(true);

  useEffect(() => {
    const lifeListUserId = route.params?.lifeListUserId;
    navigation.setOptions({
      headerRight: () =>
        route.params?.showDone ? (
          <Pressable
            onPress={() => {
              if (lifeListUserId) {
                setShowLifeListConfirmModal(true);
              } else {
                navigation.goBack(null);
              }
            }}
          >
            <View>
              <MaterialCommunityIcons
                name="check-bold"
                size={32}
                color={"#68b0f3"}
              />
            </View>
          </Pressable>
        ) : null,
    });
  }, [route.params?.showDone]);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (navigation.isFocused()) {
      navigation.setParams({ showDone: machineList.length > 0 });
    }
  }, [machineList.length]);

  useEffect(() => {
    if (!route.params?.lifeListUserId) return;
    return navigation.addListener("beforeRemove", (e) => {
      if (machineList.length === 0 || isConfirmingLifeListRef.current) return;
      e.preventDefault();
      pendingNavActionRef.current = e.data.action;
      setShowLifeListConfirmModal(true);
    });
  }, [navigation, machineList.length, route.params?.lifeListUserId]);

  const handleSearch = (searchQuery, inView = machinesInView) => {
    const formattedQuery = searchQuery
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .replace(/[^\w\s]/g, "")
      .toLowerCase()
      .trim();

    const ids = mapAreaMachineIdsRef.current;
    const baseList =
      inView && ids.length > 0
        ? allMachines.filter((m) => ids.includes(m.id))
        : allMachines;

    setMachines(
      baseList.filter((m) =>
        m.name
          .normalize("NFD")
          .replace(/\p{Diacritic}/gu, "")
          .replace(/[^\w\s]/g, "")
          .toLowerCase()
          .trim()
          .includes(formattedQuery),
      ),
    );
    setQuery(searchQuery);
  };

  useEffect(() => {
    handleSearch(query, machinesInView);
  }, [sortOrder, lifeListIdsSet]); // eslint-disable-line

  const toggleViewMachinesInMapArea = (idx) => {
    const inView = idx === 1;
    if (inView === machinesInView) return;
    setShowScrollToTop(false);
    if (inView) {
      setIsFetchingMapArea(true);
      dispatch(getMapAreaMachineIds()).then(() => {
        setIsFetchingMapArea(false);
        handleSearch(query, true);
      });
    } else {
      handleSearch(query, false);
    }
    setMachinesInView(inView);
  };

  const setSelected = useCallback(
    (selectedMachine) => {
      if (route.params?.standaloneScore) {
        navigation.navigate("AddHighScore", { selectedMachine });
      } else if (route.params?.machineFilter) {
        setMachineFilter(selectedMachine);
        navigation.goBack();
      } else {
        setMachine(selectedMachine);
        setShowModal(true);
      }
    },
    [route.params?.machineFilter, route.params?.standaloneScore, navigation],
  );

  const addMachine = () => {
    addMachineToLocation(machine, condition, icEnabled);
    setShowModal(false);
    navigation.goBack();
  };

  const cancelAddMachine = () => {
    setShowModal(false);
    setMachine({});
    setCondition("");
  };

  const handleLifeListConfirm = async () => {
    setAddingToLifeList(true);
    try {
      await Promise.all(
        machineList.map((m) => dispatch(addMachineToLifeList(m.id))),
      );
      dispatch(fetchLifeListMachineIds());
    } catch (err) {
      alertWriteFailed("Couldn't add to life list", err);
    }
    setShowLifeListConfirmModal(false);
    setAddingToLifeList(false);
    machineList.forEach(removeMachineFromList);
    const action = pendingNavActionRef.current;
    pendingNavActionRef.current = null;
    if (action) {
      navigation.dispatch(action);
    } else {
      isConfirmingLifeListRef.current = true;
      navigation.goBack();
    }
  };

  const onIcEnabledPressed = (value) => {
    if ((!!icEnabled && !!value) || (icEnabled === false && value === false)) {
      setIcEnabled(undefined);
      return;
    }
    setIcEnabled(value);
  };

  const onPressMultiSelect = useCallback(
    (selectedMachine) => {
      const selected = !!machineList.find((m) => m.id === selectedMachine.id);
      if (selected) {
        removeMachineFromList(selectedMachine);
      } else {
        addMachineToList(selectedMachine);
      }
    },
    [machineList],
  );

  const renderRow = useCallback(
    ({ item }) => <MachineRow machine={item} onPressItem={setSelected} />,
    [setSelected],
  );

  const handleLifeListIconPress = useCallback(
    () => showToast("Machine in your Life List"),
    [showToast],
  );

  const renderMultiSelectRow = useCallback(
    ({ item }) => {
      const inLifeList = lifeListIdsSet.has(item.id);
      return (
        <MachineRow
          machine={item}
          onPressItem={multiSelect ? onPressMultiSelect : setSelected}
          selected={multiSelect && !!machineList.find((m) => m.id === item.id)}
          disableSelection={!!route.params?.lifeListUserId && inLifeList}
          inLifeList={showLifeListBadge && inLifeList}
          onLifeListIconPress={handleLifeListIconPress}
        />
      );
    },
    [
      multiSelect,
      machineList,
      onPressMultiSelect,
      setSelected,
      lifeListIdsSet,
      showLifeListBadge,
      route.params?.lifeListUserId,
      handleLifeListIconPress,
    ],
  );

  const keyExtractor = (m) => `${m.id}`;

  const listRef = useRef(null);
  const keyboardVisible = useKeyboardState((state) => state.isVisible);
  const hasIndex =
    sortOrder === "alpha" &&
    query.length === 0 &&
    machines.length >= MIN_MACHINES_FOR_INDEX;
  const showIndex = hasIndex && !keyboardVisible;
  const letterIndexes = useMemo(
    () => (hasIndex ? getMachineLetterIndexes(machines) : {}),
    [hasIndex, machines],
  );
  const letters = useMemo(
    () => Object.keys(letterIndexes).sort(),
    [letterIndexes],
  );

  const handleScroll = (event) => {
    setShowScrollToTop(event.nativeEvent.contentOffset.y > 150);
  };

  const scrollToTop = () => {
    setShowScrollToTop(false);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  };

  const scrollToLetter = (letter) => {
    const index = letterIndexes[letter];
    if (index === 0) {
      return listRef.current?.scrollToOffset({ offset: 0, animated: false });
    }
    return listRef.current?.scrollToIndex({ index, animated: false });
  };

  const selectedIdx = machinesInView ? 1 : 0;
  const keyboardDismissProp =
    Platform.OS === "ios"
      ? { keyboardDismissMode: "on-drag" }
      : { onScrollBeginDrag: Keyboard.dismiss };

  const { opdb_img, opdb_img_height, opdb_img_width } = machine;
  const opdb_resized = opdb_img_width - (deviceWidth - 32);
  const opdb_img_height_calc =
    (deviceWidth - 32) * (opdb_img_height / opdb_img_width);
  const opdbImgHeight =
    opdb_resized > 0 ? opdb_img_height_calc : opdb_img_height;
  const opdbImgWidth = opdb_resized > 0 ? deviceWidth - 32 : opdb_img_width;
  const machineManYear = [machine.manufacturer, machine.year]
    .filter(Boolean)
    .join(", ");
  const alreadyAtLocation = !!location.location.location_machine_xrefs?.some(
    (lmx) => lmx.machine_id === machine.id,
  );

  return (
    <>
      <Modal
        visible={showModal}
        onRequestClose={() => {}}
        transparent={false}
        statusBarTranslucent={true}
        navigationBarTranslucent={true}
      >
        <View style={{ flex: 1, backgroundColor: theme.base1 }}>
          <KeyboardAwareScrollView
            contentContainerStyle={{ backgroundColor: theme.base1 }}
            keyboardShouldPersistTaps="handled"
          >
            <View style={s.verticalAlign}>
              {alreadyAtLocation ? (
                <Text style={[s.modalTitle, s.regular]}>
                  <Text style={[s.modalMachineName, s.bold]}>
                    {machine.name}
                  </Text>
                  {!!machineManYear && (
                    <Text style={[s.modalMachineName, s.medium]}>
                      {` (${machineManYear})`}
                    </Text>
                  )}{" "}
                  is already listed at{" "}
                  <Text style={[s.modalLocationName, s.semiBold]}>
                    {location.location.name}
                  </Text>
                </Text>
              ) : (
                <Text style={[s.modalTitle, s.regular]}>
                  Add{" "}
                  <Text style={[s.modalMachineName, s.bold]}>
                    {machine.name}
                  </Text>
                  {!!machineManYear && (
                    <Text style={[s.modalMachineName, s.medium]}>
                      {` (${machineManYear})`}
                    </Text>
                  )}{" "}
                  to{" "}
                  <Text style={[s.modalLocationName, s.semiBold]}>
                    {location.location.name}
                  </Text>
                </Text>
              )}
              {!!opdb_img && (
                <BackglassImage
                  width={opdbImgWidth}
                  height={opdbImgHeight}
                  source={opdb_img}
                />
              )}
              {alreadyAtLocation ? (
                <WarningButton title={"Go Back"} onPress={cancelAddMachine} />
              ) : (
                <>
                  <TextInput
                    multiline={true}
                    placeholder={"You can also include a machine comment..."}
                    placeholderTextColor={theme.placeholder}
                    style={[{ padding: 5, height: 70 }, s.textInput, s.regular]}
                    onChangeText={setCondition}
                    textAlignVertical="top"
                    underlineColorAndroid="transparent"
                  />
                  <CharacterCounter
                    text={condition}
                    limit={MAX_MACHINE_COMMENT}
                    onlyNearLimit
                  />
                  {machine.ic_eligible && (
                    <View
                      style={{
                        justifyContent: "center",
                        alignItems: "center",
                        marginBottom: 10,
                      }}
                    >
                      <Text>
                        Does machine have Stern Insider Connected enabled?
                      </Text>
                      <View
                        style={{ flexDirection: "row", alignItems: "center" }}
                      >
                        <Checkbox
                          value={icEnabled}
                          onValueChange={() => onIcEnabledPressed(true)}
                          color={theme.purple}
                          style={s.checkStyle}
                        />
                        <Text
                          style={[s.checkText, s.bold, { marginRight: 20 }]}
                        >
                          Yes
                        </Text>
                        <Checkbox
                          value={icEnabled === false}
                          onValueChange={() => onIcEnabledPressed(false)}
                          color={theme.purple}
                          style={s.checkStyle}
                        />
                        <Text style={[s.checkText, s.bold]}>No</Text>
                      </View>
                    </View>
                  )}
                  <Text style={{ textAlign: "center" }}>
                    Tip: only add machines that are on the floor.
                  </Text>
                  <PbmButton
                    title={"Add"}
                    onPress={addMachine}
                    disabled={isTooLong(condition, MAX_MACHINE_COMMENT)}
                  />
                  <WarningButton title={"Go Back"} onPress={cancelAddMachine} />
                </>
              )}
            </View>
          </KeyboardAwareScrollView>
        </View>
      </Modal>
      <Modal
        visible={showLifeListConfirmModal}
        onRequestClose={() => setShowLifeListConfirmModal(false)}
        transparent={false}
        statusBarTranslucent={true}
        navigationBarTranslucent={true}
      >
        <View style={{ flex: 1, backgroundColor: theme.base1 }}>
          <View style={s.verticalAlign}>
            <Text style={s.modalTitle}>
              {"Add "}
              <Text style={[s.modalMachineName, s.bold]}>
                {machineList.length}
              </Text>
              {` machine${machineList.length > 1 ? "s" : ""} to your life list?`}
            </Text>
            <PbmButton
              title={"Add to Life List"}
              onPress={handleLifeListConfirm}
              disabled={addingToLifeList}
            />
            <WarningButton
              title={"Cancel"}
              onPress={() => setShowLifeListConfirmModal(false)}
              disabled={addingToLifeList}
            />
          </View>
        </View>
      </Modal>
      <SortOrderModal
        visible={sortModalVisible}
        closeModal={() => setSortModalVisible(false)}
        options={sortOptions}
        selectedKey={sortOrder}
        onSelect={setSortOrder}
      />
      <View
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          marginTop: 10,
          marginBottom: multiSelect || showSort ? 2 : 10,
        }}
      >
        <View style={s.inputContainer}>
          <MaterialIcons
            name="search"
            size={25}
            color={theme.indigo4}
            style={{ marginLeft: 10, marginRight: 0 }}
          />
          <TextInput
            placeholder="Filter machines..."
            placeholderTextColor={theme.placeholder}
            onChangeText={(q) => handleSearch(q, machinesInView)}
            value={query}
            style={[s.inputStyle, s.regular]}
            autoCorrect={false}
          />
        </View>
        {query.length > 0 && (
          <Pressable onPress={() => handleSearch("")} style={{ height: 20 }}>
            <MaterialCommunityIcons
              name="close-circle"
              size={20}
              color={theme.purple}
              style={{ position: "absolute", right: 26 }}
            />
          </Pressable>
        )}
      </View>
      {multiSelect || showSort ? (
        <View style={s.multiSelectRow}>
          <View style={s.multiSelectLeftGroup}>
            {multiSelect && (
              <Text style={{ color: theme.purple2 }}>
                {`${machineList.length} selected`}
              </Text>
            )}
            {multiSelect && machineList.length > 0 && (
              <Pressable
                onPress={() => machineList.forEach(removeMachineFromList)}
                style={{ marginLeft: 8 }}
              >
                <MaterialIcons name="cancel" size={18} color="#fd0091" />
              </Pressable>
            )}
          </View>
          {showSort && (
            <SortOrderButton
              label={sortLabel}
              onPress={() => setSortModalVisible(true)}
            />
          )}
        </View>
      ) : null}
      {isFetchingMapArea ? (
        <ActivityIndicator />
      ) : (
        <View style={{ flex: 1, backgroundColor: theme.base1 }}>
          <FlashList
            {...keyboardDismissProp}
            ref={listRef}
            onScroll={handleScroll}
            keyboardShouldPersistTaps="always"
            data={machines}
            ListHeaderComponent={
              isFiltering ? (
                <View
                  style={{
                    paddingTop: 5,
                    marginRight: hasIndex ? -ALPHABET_INDEX_WIDTH : 0,
                    backgroundColor: theme.base1,
                  }}
                >
                  <ButtonGroup
                    maxFontSizeMultiplier={1.3}
                    onPress={toggleViewMachinesInMapArea}
                    selectedIndex={selectedIdx}
                    buttons={["All Machines", "Only in Map Area"]}
                  />
                </View>
              ) : null
            }
            extraData={
              multiSelect || showLifeListBadge
                ? [machineList, lifeListIdsSet]
                : undefined
            }
            renderItem={
              multiSelect || showLifeListBadge
                ? renderMultiSelectRow
                : renderRow
            }
            ItemSeparatorComponent={
              hasIndex ? IndexedRowSeparator : ListRowSeparator
            }
            keyExtractor={keyExtractor}
            showsVerticalScrollIndicator={!showIndex}
            maintainVisibleContentPosition={{ disabled: true }}
            contentContainerStyle={{
              backgroundColor: theme.base1,
              paddingBottom: insets.bottom,
              paddingRight: hasIndex ? ALPHABET_INDEX_WIDTH : 0,
            }}
          />
          <ScrollToTop
            visible={showScrollToTop}
            onPress={scrollToTop}
            style={showIndex ? { right: ALPHABET_INDEX_WIDTH + 16 } : undefined}
          />
          {showIndex && (
            <AlphabetIndex
              letters={letters}
              onSelectLetter={scrollToLetter}
              bottomInset={insets.bottom}
            />
          )}
        </View>
      )}
      <Toast message={toastMessage} />
    </>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    regular: {
      fontFamily: "Nunito",
      fontWeight: "400",
    },
    medium: {
      fontFamily: "Nunito",
      fontWeight: "500",
    },
    semiBold: {
      fontFamily: "Nunito",
      fontWeight: "600",
    },
    bold: {
      fontFamily: "Nunito",
      fontWeight: "700",
    },
    inputContainer: {
      borderWidth: 1,
      backgroundColor: theme.white,
      borderRadius: 25,
      borderColor: theme.theme == "dark" ? theme.base4 : theme.indigo4,
      display: "flex",
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      paddingLeft: 0,
      marginHorizontal: 16,
    },
    inputStyle: {
      flex: 1,
      paddingLeft: 5,
      paddingRight: 40,
      color: theme.text,
      fontSize: 18,
      paddingVertical: 10,
      includeFontPadding: false,
      textAlignVertical: "center",
    },
    textInput: {
      backgroundColor: theme.white,
      borderColor: theme.theme == "dark" ? theme.base4 : theme.indigo4,
      borderWidth: 1,
      marginHorizontal: 30,
      marginTop: 5,
      marginBottom: 10,
      borderRadius: 10,
      fontSize: 16,
      color: theme.text,
    },
    verticalAlign: {
      flexDirection: "column",
      justifyContent: "top",
      marginTop: 80,
      marginBottom: 40,
    },
    multiSelectRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      minHeight: 32,
      paddingHorizontal: 20,
      backgroundColor: theme.theme == "dark" ? theme.base1 : theme.base2,
    },
    multiSelectLeftGroup: {
      flexDirection: "row",
      alignItems: "center",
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
    modalTitle: {
      textAlign: "center",
      marginHorizontal: 40,
      marginBottom: 15,
      fontSize: 18,
    },
    modalLocationName: {
      color: theme.text,
      fontSize: 18,
    },
    modalMachineName: {
      color: theme.theme == "dark" ? theme.pink1 : theme.purple,
      fontSize: 18,
    },
    checkText: {
      fontSize: 16,
      color: theme.text,
    },
    checkStyle: {
      backgroundColor: theme.base1,
      marginRight: 5,
    },
  });

FindMachine.propTypes = {
  machines: PropTypes.object,
  addMachineToLocation: PropTypes.func,
  addMachineToList: PropTypes.func,
  removeMachineFromList: PropTypes.func,
  navigation: PropTypes.object,
  location: PropTypes.object,
  user: PropTypes.object,
  setMachineFilter: PropTypes.func,
  route: PropTypes.object,
};

const mapStateToProps = ({ location, machines, user }) => ({
  location,
  machines,
  user,
});
const mapDispatchToProps = (dispatch) => ({
  addMachineToLocation: (machine, condition, ic_enabled) =>
    dispatch(addMachineToLocation(machine, condition, ic_enabled)),
  addMachineToList: (machine) => dispatch(addMachineToList(machine)),
  removeMachineFromList: (machine) => dispatch(removeMachineFromList(machine)),
  setMachineFilter: (machine) => dispatch(setMachineFilter(machine)),
});
export default connect(mapStateToProps, mapDispatchToProps)(FindMachine);
