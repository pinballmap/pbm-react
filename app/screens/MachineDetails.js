import React from "react";
import { connect, useDispatch } from "react-redux";
import {
  Alert,
  Modal,
  PixelRatio,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { Image } from "expo-image";
import FontAwesome6 from "@react-native-vector-icons/fontawesome6/static";
import FontAwesome5 from "@react-native-vector-icons/fontawesome5/static";
import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons/static";
import MaterialIcons from "@react-native-vector-icons/material-icons/static";
import {
  addMachineCondition,
  addMachineScore,
  fetchLocationMetadata,
  fetchLmx,
  fetchUserHighScore,
  updateIcEnabled,
} from "../actions/location_actions";
import {
  addMachineToLifeList,
  clearFilters,
  clearSearchBarText,
  fetchMachineLifeListStatus,
  removeMachineFromLifeList,
  setSelectedMapLocation,
  switchMachineVersionFilter,
} from "../actions";
import {
  formatInputNumWithCommas,
  formatNumWithCommas,
  removeCommasFromNum,
} from "../utils/utilityFunctions";
import {
  ActivityIndicator,
  BackglassImage,
  CharacterCounter,
  ConfirmationModal,
  LoginRequiredModal,
  MachineComment,
  MachineScore,
  PbmButton,
  RemoveMachineModal,
  RemoveMachine,
  Text,
  WarningButton,
} from "../components";
import * as Clipboard from "expo-clipboard";
import * as WebBrowser from "expo-web-browser";
import {
  useIsFocused,
  useNavigation,
  useTheme,
} from "@react-navigation/native";
import { useHeaderHeight } from "@react-navigation/elements";
import { useEffect, useRef, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { formatDate } from "../utils/dateUtils";
import { fetchMachineGroupName } from "../utils/machineGroups";
import { MAX_MACHINE_COMMENT, isTooLong } from "../utils/textLimits";

const MachineDetails = ({
  location: locationProp,
  user,
  machineDetails,
  hasOtherVersions,
  addMachineCondition,
  addMachineScore,
  updateIcEnabled,
}) => {
  const dispatch = useDispatch();
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const theme = useTheme();
  const { width: deviceWidth } = useWindowDimensions();
  const s = getStyles(theme);
  const [showAddConditionModal, setShowAddConditionModal] = useState(false);
  const [conditionText, setConditionText] = useState("");
  const [showAddScoreModal, setShowAddScoreModal] = useState(false);
  const [score, setScore] = useState("");
  const [saving, setSaving] = useState(false);
  const [showRemoveMachineModal, setShowRemoveMachineModal] = useState(false);
  const [userAllTimeHighScore, setUserAllTimeHighScore] = useState(null);
  const [highScoreFetched, setHighScoreFetched] = useState(false);
  const [lifeListStatus, setLifeListStatus] = useState(null);
  const [lifeListError, setLifeListError] = useState(null);
  const [ictoggleModalVisible, setIctoggleModalVisible] = useState(false);
  const [loginModalVisible, setLoginModalVisible] = useState(false);
  const [showRemoveFromLifeListModal, setShowRemoveFromLifeListModal] =
    useState(false);
  const [versionModalVisible, setVersionModalVisible] = useState(false);
  const [groupName, setGroupName] = useState(null);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const copiedTimeoutRef = useRef(null);
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();

  const { curLmx, location, isFetchingLmx, lmxMutated } = locationProp;
  const lmxMutatedRef = useRef(lmxMutated);
  useEffect(() => {
    lmxMutatedRef.current = lmxMutated;
  }, [lmxMutated]);
  const { id: userId, loggedIn } = user;
  const requireLogin = (action) => () =>
    loggedIn ? action() : setLoginModalVisible(true);
  const {
    opdb_id,
    opdb_img,
    opdb_img_height,
    opdb_img_width,
    name: machineName,
    manufacturer,
    year,
    ic_eligible,
  } = machineDetails;
  const matchplayUrl =
    opdb_id && `https://app.matchplay.events/opdb/entries/${opdb_id}`;
  const opdb_resized = opdb_img_width - (deviceWidth - 32);
  const opdb_img_height_calc =
    (deviceWidth - 32) * (opdb_img_height / opdb_img_width);
  const opdbImgHeight =
    opdb_resized > 0 ? opdb_img_height_calc : opdb_img_height;
  const opdbImgWidth = opdb_resized > 0 ? deviceWidth - 32 : opdb_img_width;
  const machineNameMargin = headerHeight;
  const modalTopPadding =
    insets.top -
    (PixelRatio.getFontScale() - 1) * 10 +
    (Platform.OS === "android" ? 6 : 1);
  const matchplayImage = {
    dark: require("../assets/images/Resource_Matchplay_Dark.png"),
    light: require("../assets/images/Resource_Matchplay_Light.png"),
  };

  const operatorHasEmail = location.operator_has_email ?? false;

  const refreshHighScore = () => {
    if (loggedIn) {
      dispatch(fetchUserHighScore(userId))
        .then((data) => {
          setUserAllTimeHighScore(data.highest_scores[0]?.score ?? null);
          setHighScoreFetched(true);
        })
        .catch(() => {});
    }
  };

  const refreshLifeListStatus = () => {
    if (loggedIn && curLmx?.machine_id) {
      dispatch(fetchMachineLifeListStatus(curLmx.machine_id, userId))
        .then((info) => {
          setLifeListStatus(info);
          setLifeListError(null);
        })
        .catch(() => setLifeListError("Couldn't load your list status."));
    }
  };

  useEffect(() => {
    if (!isFocused || !curLmx) return;
    refreshHighScore();
    refreshLifeListStatus();
  }, [isFocused]);

  useEffect(() => {
    if (!hasOtherVersions) return;
    let cancelled = false;
    fetchMachineGroupName(machineDetails.machine_group_id).then(
      (name) => !cancelled && setGroupName(name),
    );
    return () => {
      cancelled = true;
    };
  }, [hasOtherVersions, machineDetails?.machine_group_id]);

  useEffect(() => {
    navigation.setOptions({
      headerRight: ({ navigation }) => (
        <RemoveMachine navigation={navigation} />
      ),
    });
  }, []);

  useEffect(() => {
    let mounted = true;
    const loadLmx = () =>
      dispatch(fetchLmx(curLmx.id, userId)).catch(() => {
        if (!mounted) return;
        Alert.alert(
          "Couldn't load this machine",
          "Check your connection and try again.",
          [
            { text: "Back", onPress: () => navigation.goBack() },
            { text: "Retry", onPress: loadLmx },
          ],
        );
      });
    if (curLmx) loadLmx();
    return () => {
      mounted = false;
      if (lmxMutatedRef.current) {
        dispatch(fetchLocationMetadata(location.id));
      }
    };
  }, []);

  useEffect(() => {
    // curLmx is a global redux field, not scoped to this screen instance — a
    // MachineDetails left mounted (but unfocused) underneath another screen
    // must not react to it clearing out from an unrelated removal elsewhere.
    if (isFocused && !locationProp.curLmx) {
      navigation.goBack();
    }
  }, [locationProp.curLmx, isFocused, navigation]);

  const copyToClipboard = async (value) => {
    await Clipboard.setStringAsync(value);
    clearTimeout(copiedTimeoutRef.current);
    setCopiedNotice(true);
    copiedTimeoutRef.current = setTimeout(() => setCopiedNotice(false), 2000);
  };

  const cancelAddCondition = () => {
    setShowAddConditionModal(false);
    setConditionText("");
  };

  const cancelAddScore = () => {
    setShowAddScoreModal(false);
    setScore("");
  };

  const addCondition = async (lmx) => {
    setSaving(true);
    const added = await addMachineCondition(conditionText, lmx);
    setSaving(false);
    if (!added) return;
    setShowAddConditionModal(false);
    setConditionText("");
  };

  const addScore = async (lmx) => {
    setSaving(true);
    const added = await addMachineScore(removeCommasFromNum(score), lmx);
    setSaving(false);
    if (!added) return;
    setShowAddScoreModal(false);
    setScore("");
    refreshHighScore();
    if (!lifeListStatus?.in_list) refreshLifeListStatus();
  };

  const onIctogglePress = () => {
    updateIcEnabled(curLmx.id);
  };

  const findOnMap = (allVersions) => {
    setVersionModalVisible(false);
    dispatch(clearFilters(false));
    dispatch(clearSearchBarText());
    dispatch(setSelectedMapLocation(null));
    dispatch(switchMachineVersionFilter(machineDetails, allVersions));
    navigation.navigate("MapTab", {
      findNearby: { lat: location.lat, lon: location.lon },
    });
  };

  const onFindElsewherePress = () =>
    hasOtherVersions ? setVersionModalVisible(true) : findOnMap(false);

  const handleAddToLifeList = async () => {
    setLifeListError(null);
    try {
      await dispatch(addMachineToLifeList(curLmx.machine_id));
      setLifeListStatus((prev) => ({ ...prev, in_list: true }));
    } catch (err) {
      setLifeListError(
        typeof err === "string" ? err : "Unable to add to life list",
      );
    }
  };

  const handleRemoveFromLifeList = async () => {
    setLifeListError(null);
    try {
      await dispatch(removeMachineFromLifeList(curLmx.machine_id));
      setLifeListStatus((prev) => ({ ...prev, in_list: false }));
    } catch (err) {
      setLifeListError(
        typeof err === "string" ? err : "Unable to remove from life list",
      );
    }
  };

  if (!curLmx || isFetchingLmx) {
    return <ActivityIndicator />;
  }

  const { ic_enabled } = curLmx;
  const mostRecentComments =
    curLmx.machine_conditions.length > 0
      ? curLmx.machine_conditions
      : undefined;
  // Both lists come back from the API sorted by score, capped at 10
  const userScores = curLmx.machine_score_xrefs_user || [];
  const allScores = curLmx.machine_score_xrefs_all || [];

  return (
    <View style={{ flex: 1, backgroundColor: theme.base1 }}>
      <ScrollView
        contentContainerStyle={{
          backgroundColor: theme.base1,
          paddingBottom: insets.bottom,
        }}
      >
        <LoginRequiredModal
          visible={loginModalVisible}
          closeModal={() => setLoginModalVisible(false)}
        />
        <ConfirmationModal
          visible={ictoggleModalVisible}
          closeModal={() => setIctoggleModalVisible(false)}
          title="Insider Connected"
        >
          <Text style={[s.modalTitle, s.regular]}>
            Is Stern Insider Connected
            <Text style={s.bold}>
              {ic_enabled === true ? ` not enabled ` : ` enabled `}
            </Text>
            on <Text style={[s.modalMachineName, s.bold]}>{machineName}</Text>{" "}
            <Text
              style={[s.modalMachineManYear, s.medium]}
            >{`(${manufacturer}, ${year})`}</Text>
            {"? If so, toggle below."}
          </Text>
          <PbmButton
            title={ic_enabled === true ? "Toggle Off" : "Toggle On"}
            onPress={onIctogglePress}
          />
        </ConfirmationModal>
        <ConfirmationModal
          visible={versionModalVisible}
          closeModal={() => setVersionModalVisible(false)}
          title="Find Where Else to Play"
        >
          <Text style={[s.modalTitle, s.regular]}>
            Show locations with <Text style={s.italic}>all versions</Text> of{" "}
            <Text style={[s.modalMachineName, s.bold]}>
              {groupName ?? machineName}
            </Text>
            , or only{" "}
            {groupName && groupName !== machineName ? (
              <Text style={[s.modalMachineName, s.bold]}>{machineName}</Text>
            ) : (
              "this version"
            )}
            ?
          </Text>
          <PbmButton title={"All Versions"} onPress={() => findOnMap(true)} />
          <PbmButton title={"This Version"} onPress={() => findOnMap(false)} />
        </ConfirmationModal>
        <ConfirmationModal
          visible={showRemoveFromLifeListModal}
          closeModal={() => setShowRemoveFromLifeListModal(false)}
        >
          <Text style={[s.modalTitle, s.regular]}>
            Remove{" "}
            <Text style={[s.modalMachineName, s.bold]}>{machineName}</Text>{" "}
            <Text
              style={[s.modalMachineManYear, s.medium]}
            >{`(${manufacturer}, ${year})`}</Text>{" "}
            from your life list?
          </Text>
          <PbmButton
            title={"Remove"}
            onPress={() => {
              setShowRemoveFromLifeListModal(false);
              handleRemoveFromLifeList();
            }}
          />
          <WarningButton
            title={"Cancel"}
            onPress={() => setShowRemoveFromLifeListModal(false)}
          />
        </ConfirmationModal>
        <Modal
          animationType="slide"
          transparent={false}
          statusBarTranslucent={true}
          navigationBarTranslucent={true}
          visible={showAddConditionModal}
          onRequestClose={() => {}}
        >
          <View style={{ flex: 1, backgroundColor: theme.base1 }}>
            {copiedNotice && (
              <View style={s.copiedNoticeWrapper}>
                <View style={s.copiedNoticeContainer}>
                  <Text style={[s.copiedNotice, s.semiBold]}>Copied</Text>
                </View>
              </View>
            )}
            <KeyboardAwareScrollView
              contentContainerStyle={{
                backgroundColor: theme.base1,
                paddingBottom: 30,
                paddingTop: modalTopPadding + 50,
              }}
            >
              <Text style={[s.modalTitle, s.regular]}>
                Comment on{" "}
                <Text style={[s.modalMachineName, s.bold]}>{machineName}</Text>{" "}
                <Text
                  style={[s.modalMachineManYear, s.medium]}
                >{`(${manufacturer}, ${year})`}</Text>{" "}
                at{" "}
                <Text style={[s.modalLocationName, s.semiBold]}>
                  {location.name}
                </Text>
              </Text>
              <TextInput
                multiline={true}
                underlineColorAndroid="transparent"
                onChangeText={(conditionText) =>
                  setConditionText(conditionText)
                }
                style={[
                  { padding: 5, height: 100 },
                  s.textInput,
                  s.regular,
                  s.radius10,
                ]}
                placeholder={
                  "(note: if this machine is gone, just remove it. no need to leave a comment saying it's gone)"
                }
                placeholderTextColor={theme.placeholder}
                textAlignVertical="top"
              />
              <CharacterCounter
                text={conditionText}
                limit={MAX_MACHINE_COMMENT}
                onlyNearLimit
              />
              {(!!location.operator_email_opt_in ||
                !!location.operator_phone_opt_in) && (
                <View style={[s.margin4, s.operatorContactContainer]}>
                  <Text style={[s.bold, { color: theme.purple2 }]}>
                    Contact operator directly:{" "}
                  </Text>
                  <View style={s.operatorContactRow}>
                    {!!location.operator_email_opt_in && (
                      <Pressable
                        style={s.operatorContactIcon}
                        onPress={() =>
                          copyToClipboard(location.operator_email_opt_in)
                        }
                      >
                        <MaterialCommunityIcons
                          name="email-outline"
                          size={18}
                          style={{ marginRight: 5 }}
                          color={
                            theme.theme == "dark" ? theme.pink1 : theme.purple
                          }
                        />
                        <Text
                          style={[s.operatorContactText, s.semiBold]}
                          numberOfLines={1}
                        >
                          Email
                        </Text>
                      </Pressable>
                    )}
                    {!!location.operator_phone_opt_in && (
                      <Pressable
                        style={s.operatorContactIcon}
                        onPress={() =>
                          copyToClipboard(location.operator_phone_opt_in)
                        }
                      >
                        <MaterialCommunityIcons
                          name="phone"
                          size={18}
                          style={{ marginRight: 5 }}
                          color={
                            theme.theme == "dark" ? theme.pink1 : theme.purple
                          }
                        />
                        <Text
                          style={[s.operatorContactText, s.semiBold]}
                          numberOfLines={1}
                        >
                          Call/Text
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              )}
              {!!location.operator_id && operatorHasEmail && (
                <Text style={[s.modalSubText, s.margin4, s.bold]}>
                  {`This operator is signed up to be notified about machine comments.`}
                </Text>
              )}
              <Text style={[s.modalSubText, s.medium, s.margin4]}>
                <Text style={[s.bold, s.purple]}>Everyone:</Text>{" "}
                {`it's often best to tell technicians about issues on-site rather than leaving them "on the record" here.`}
              </Text>
              <Text style={[s.modalSubText, s.medium, s.margin4]}>
                {`Please be descriptive about machine issues and considerate toward those fixing them.`}
              </Text>
              <Text style={[s.modalSubText, s.medium, s.margin4]}>
                <Text style={[s.bold, s.purple]}>Operators:</Text>{" "}
                {`if you've fixed an issue, please leave a comment saying so, so that everyone knows how great you are.`}
              </Text>
              <PbmButton
                title={saving ? "Saving..." : "Add Comment"}
                disabled={
                  saving ||
                  conditionText.length === 0 ||
                  isTooLong(conditionText, MAX_MACHINE_COMMENT)
                }
                onPress={() => addCondition(curLmx.id)}
              />
              <WarningButton
                title={"Cancel"}
                onPress={cancelAddCondition}
                disabled={saving}
              />
            </KeyboardAwareScrollView>
          </View>
        </Modal>
        <Modal
          animationType="slide"
          transparent={false}
          statusBarTranslucent={true}
          navigationBarTranslucent={true}
          visible={showAddScoreModal}
          onRequestClose={() => {}}
        >
          <View style={{ flex: 1, backgroundColor: theme.base1 }}>
            <KeyboardAwareScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{
                backgroundColor: theme.base1,
                paddingBottom: 30,
                paddingTop: modalTopPadding + 50,
              }}
            >
              <Text style={[s.modalTitle, s.regular]}>
                Add your high score to{" "}
                <Text style={[s.modalMachineName, s.bold]}>{machineName}</Text>{" "}
                <Text
                  style={[s.modalMachineManYear, s.medium]}
                >{`(${manufacturer}, ${year})`}</Text>{" "}
                at{" "}
                <Text style={[s.modalLocationName, s.semiBold]}>
                  {location.name}
                </Text>
              </Text>
              <TextInput
                style={[{ textAlign: "center" }, s.textInput, s.radius10]}
                keyboardType="numeric"
                underlineColorAndroid="transparent"
                onChangeText={(score) => setScore(score)}
                defaultValue={formatInputNumWithCommas(score)}
                returnKeyType="done"
                placeholder={"123..."}
                placeholderTextColor={theme.placeholder}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <PbmButton
                title={saving ? "Saving..." : "Add Score"}
                disabled={saving || score.length === 0}
                onPress={() => addScore(curLmx.id)}
              />
              <WarningButton
                title={"Cancel"}
                onPress={cancelAddScore}
                disabled={saving}
              />
            </KeyboardAwareScrollView>
          </View>
        </Modal>
        {showRemoveMachineModal && (
          <RemoveMachineModal
            closeModal={() => setShowRemoveMachineModal(false)}
          />
        )}
        <ScrollView>
          <View
            style={[{ marginTop: machineNameMargin }, s.machineNameContainer]}
          >
            <Text
              maxFontSizeMultiplier={1.3}
              style={[s.machineName, s.extraBold]}
            >
              {machineName}
            </Text>
            {year && manufacturer ? (
              <Text
                style={[s.machineManYear, s.medium]}
              >{`${manufacturer}, ${year}`}</Text>
            ) : null}
            <Text style={[s.locationName, s.semiBold]}>{location.name}</Text>
          </View>
          <View style={s.addedContainer}>
            <Text style={[s.addedText, s.italic]}>
              <Text style={{ color: theme.text3 }}>{`Added: `}</Text>
              {`${formatDate(curLmx.created_at)}`}
            </Text>
            {curLmx.created_at != curLmx.updated_at ? (
              <Text style={[s.addedText, s.italic]}>
                <Text style={{ color: theme.text3 }}>{`Last updated: `}</Text>
                {`${formatDate(curLmx.updated_at)}`}
              </Text>
            ) : (
              ""
            )}
          </View>
          {!!opdb_img && (
            <BackglassImage
              width={opdbImgWidth}
              height={opdbImgHeight}
              source={opdb_img}
            />
          )}
          {!!ic_eligible && (
            <View
              style={[
                s.containerStyle,
                s.infoBackground,
                {
                  padding: 10,
                  display: "flex",
                  flexDirection: "row",
                  justifyContent: "space-around",
                  alignItems: "center",
                },
              ]}
            >
              <View
                style={{
                  width: deviceWidth - 52,
                  flexDirection: "row",
                  alignItems: "center",
                }}
              >
                <View
                  style={{
                    marginRight: 10,
                    display: "flex",
                    flexDirection: "column",
                    width: deviceWidth - 232,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <TouchableOpacity
                    onPress={() =>
                      WebBrowser.openBrowserAsync(
                        "https://insider.sternpinball.com/",
                      )
                    }
                  >
                    <Image
                      source={require("../assets/images/Stern-Logo-sm.png")}
                      style={{
                        width: 70,
                        height: 45,
                      }}
                      contentFit="contain"
                    />
                  </TouchableOpacity>
                  <Text
                    maxFontSizeMultiplier={1.2}
                    style={{
                      textAlign: "center",
                      fontSize: 14,
                      color: theme.text3,
                    }}
                  >
                    {`${ic_enabled === null ? "Is " : ""}`}
                    <Text style={s.bold}>Insider Connected</Text>{" "}
                    {`${
                      ic_enabled === null
                        ? "enabled?"
                        : ic_enabled
                          ? "is enabled"
                          : "is disabled"
                    }`}
                  </Text>
                </View>
                <View style={{ width: 160 }}>
                  <Pressable
                    onPress={requireLogin(() => setIctoggleModalVisible(true))}
                    style={({ pressed }) => [
                      s.buttonIC,
                      pressed ? undefined : s.shadow,
                      ic_enabled === null
                        ? s.nullIC
                        : ic_enabled
                          ? s.yesIC
                          : s.noIC,
                    ]}
                  >
                    {ic_enabled === null ? (
                      <FontAwesome5
                        name="question-circle"
                        size={26}
                        color="#665b50"
                        style={{ width: 28 }}
                      />
                    ) : ic_enabled ? (
                      <FontAwesome6
                        name="check"
                        iconStyle="solid"
                        size={28}
                        color="green"
                        style={{ width: 28 }}
                      />
                    ) : (
                      <MaterialCommunityIcons
                        name="circle-off-outline"
                        size={28}
                        color="red"
                        style={{ width: 28 }}
                      />
                    )}
                    <Image
                      source={require("../assets/images/Insider_Connected_Light_Horizontal.png")}
                      style={{
                        width: 120,
                        height: 43,
                      }}
                      contentFit="contain"
                    />
                  </Pressable>
                  <Text
                    style={{
                      marginTop: 5,
                      fontSize: 12,
                      color: theme.text3,
                      textAlign: "center",
                    }}
                  >
                    (press to toggle)
                  </Text>
                </View>
              </View>
            </View>
          )}
          {!!matchplayUrl && (
            <View style={s.externalLinkContainer}>
              <Text style={[s.externalLink, s.regular]}>
                Find machine tips, rules, & videos on
              </Text>
              {!!matchplayUrl && (
                <Pressable
                  style={({ pressed }) => [
                    s.matchplayButton,
                    pressed ? s.matchplayPressed : s.shadow,
                  ]}
                  onPress={() => WebBrowser.openBrowserAsync(matchplayUrl)}
                >
                  <Image
                    source={
                      theme.theme === "dark"
                        ? matchplayImage.dark
                        : matchplayImage.light
                    }
                    contentFit="contain"
                    style={{
                      height: 20,
                      width: 160,
                    }}
                  />
                </Pressable>
              )}
            </View>
          )}
          <Pressable
            style={({ pressed }) => [
              s.findElsewhere,
              pressed && s.findElsewherePressed,
            ]}
            hitSlop={8}
            onPress={onFindElsewherePress}
          >
            <MaterialIcons name="map" style={s.findElsewhereIcon} />
            <Text style={[s.findElsewhereText, s.semiBold]}>
              Find where else to play
            </Text>
          </Pressable>
          <View style={[s.containerStyle, s.infoBackground]}>
            <View
              style={[
                s.noVertPadding,
                {
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                },
              ]}
            >
              <MaterialCommunityIcons
                name="clipboard-list-outline"
                style={[s.lifeListIcon]}
              />
              <Text style={[s.sectionTitle, s.extraBold]}>
                Your Machine List
              </Text>
            </View>
            {loggedIn ? (
              lifeListStatus === null ? (
                !lifeListError && <ActivityIndicator />
              ) : lifeListStatus.in_list ? (
                <>
                  <Text style={[s.lifeListText, s.regular]}>
                    {`You've played `}
                    <Text style={s.bold}>{`${machineName}`}</Text>
                    <Text style={s.medium}>
                      {" "}
                      {`(${manufacturer}, ${year})`}
                    </Text>
                  </Text>
                  <View style={s.lifeListLinksRow}>
                    <Text style={[s.lifeListText, s.regular]}>
                      <Text
                        style={[s.lifeListLink, s.semiBold]}
                        onPress={() =>
                          navigation.navigate("UserProfilePublic", {
                            userId,
                            scrollToMachineList: true,
                          })
                        }
                      >
                        See your list
                      </Text>
                    </Text>
                    {lifeListStatus.has_scores === false && (
                      <Text
                        style={[s.lifeListRemoveLink, s.semiBold]}
                        onPress={() => setShowRemoveFromLifeListModal(true)}
                      >
                        Remove from list?
                      </Text>
                    )}
                  </View>
                </>
              ) : (
                <>
                  <Text style={[s.lifeListText, s.regular]}>
                    {`Have you played `}
                    <Text style={s.bold}>{`${machineName}`}</Text>
                    <Text style={s.medium}>
                      {" "}
                      {`(${manufacturer}, ${year})`}
                    </Text>
                    {`?`}
                  </Text>
                  <Text
                    style={[
                      s.noneYet,
                      s.italic,
                      { fontSize: 13, marginBottom: 10 },
                    ]}
                  >
                    {`You can track every machine you've played and view the list `}
                    <Text
                      style={[s.lifeListLink, s.semiBold]}
                      onPress={() =>
                        navigation.navigate("UserProfilePublic", {
                          userId,
                          scrollToMachineList: true,
                        })
                      }
                    >
                      in your profile
                    </Text>
                  </Text>
                  <PbmButton
                    title={"Add to Your List"}
                    onPress={handleAddToLifeList}
                    margin={{ marginHorizontal: 30, marginBottom: 15 }}
                    leftIcon={
                      <MaterialCommunityIcons
                        name="clipboard-list-outline"
                        size={20}
                        color={theme.theme === "dark" ? "#ffffff" : theme.text}
                        style={{ marginRight: 8 }}
                      />
                    }
                  />
                </>
              )
            ) : (
              <Text style={[s.lifeListText, s.regular]}>
                {`Have you played `}
                <Text style={s.bold}>{`${machineName}`}</Text>
                <Text style={s.medium}> {`(${manufacturer}, ${year})`}</Text>
                {`? If you were logged in you could track every machine you've played.`}
              </Text>
            )}
            {!!lifeListError && (
              <Text style={[s.lifeListError, s.semiBold]}>{lifeListError}</Text>
            )}
          </View>
          <View style={[s.containerStyle, s.activityBackground]}>
            <View
              style={[
                s.noVertPadding,
                {
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                },
              ]}
            >
              <MaterialCommunityIcons
                name="comment-text"
                style={[s.lifeListIcon, { color: "#6cbffe" }]}
              />
              <Text style={[s.sectionTitle, s.extraBold]}>
                Machine Comments
              </Text>
            </View>
            {mostRecentComments && (
              <Text style={[s.currentConditions, s.italic]}>
                Machine comments may not reflect current conditions
              </Text>
            )}
            <PbmButton
              margin={{ marginHorizontal: 30, marginTop: 10, marginBottom: 15 }}
              title={"Add a New Comment"}
              onPress={requireLogin(() => setShowAddConditionModal(true))}
            />
            <View style={{ marginBottom: 10 }}>
              {mostRecentComments ? (
                mostRecentComments.map((commentObj, index) => (
                  <MachineComment
                    commentObj={commentObj}
                    key={commentObj.id}
                    isLast={index === mostRecentComments.length - 1}
                  />
                ))
              ) : (
                <Text style={[s.noneYet, s.regular]}>
                  No machine comments yet
                </Text>
              )}
            </View>
            {!!location.operator_id && operatorHasEmail && (
              <View style={[s.operatorEmail]}>
                <Text style={[s.operatorComments, s.bold]}>
                  This operator receives machine comments!
                </Text>
              </View>
            )}
            {!!location.operator_id && !operatorHasEmail && (
              <View style={[s.operatorEmail]}>
                <Text style={[s.operatorComments, s.bold]}>
                  This operator does NOT receive machine comments
                </Text>
              </View>
            )}
          </View>
          <View style={[s.containerStyle, s.activityBackground]}>
            <View
              style={[
                s.noVertPadding,
                {
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                },
              ]}
            >
              <MaterialCommunityIcons
                name="numeric"
                style={[s.lifeListIcon, { color: "#eb9633" }]}
              />
              <Text style={[s.sectionTitle, s.extraBold]}>High Scores</Text>
            </View>
            {(!loggedIn || highScoreFetched) && (
              <View>
                <Text style={s.userScoreTitle}>
                  {`Your highest score on `}
                  <Text style={s.bold}>{`${machineName}`}</Text>
                  <Text style={s.medium}> {`(${manufacturer}, ${year})`}</Text>
                </Text>
                {userAllTimeHighScore ? (
                  <Text style={[s.userHighScore, s.extraBold]}>
                    {formatNumWithCommas(userAllTimeHighScore)}
                  </Text>
                ) : (
                  <>
                    <Text style={[s.noneYet, s.regular]}>none yet</Text>
                    <Text
                      style={[
                        s.noneYet,
                        s.italic,
                        {
                          fontSize: 13,
                        },
                      ]}
                    >
                      track your scores and see them all in your profile!
                    </Text>
                  </>
                )}
              </View>
            )}
            <PbmButton
              title={"Add a High Score"}
              margin={{ marginHorizontal: 30, marginTop: 15, marginBottom: 25 }}
              onPress={requireLogin(() => setShowAddScoreModal(true))}
            />
            {userScores.length > 0 && (
              <View style={s.scoreList}>
                <Text style={[s.copyScores, s.bold, { color: "#eb9633" }]}>
                  Your high scores on this copy
                </Text>
                {userScores.map((scoreObj, index) => (
                  <MachineScore
                    scoreObj={scoreObj}
                    key={scoreObj.id}
                    rank={index + 1}
                    isLast={index === userScores.length - 1}
                    canEdit
                    onScoreMutated={() => {
                      refreshHighScore();
                      refreshLifeListStatus();
                    }}
                  />
                ))}
              </View>
            )}
            {!curLmx.machine_score_xrefs_all_only_user && (
              <View style={s.scoreList}>
                <Text style={[s.copyScores, s.bold, { color: "#dd7a6d" }]}>
                  {`Everyone's scores on this copy`}
                </Text>
                {allScores.length > 0 ? (
                  allScores.map((scoreObj, index) => (
                    <MachineScore
                      scoreObj={scoreObj}
                      key={scoreObj.id}
                      rank={index + 1}
                      isLast={index === allScores.length - 1}
                      showUser
                    />
                  ))
                ) : (
                  <Text style={[s.noneYet, s.regular]}>No scores yet</Text>
                )}
              </View>
            )}
          </View>
          <WarningButton
            title={"Remove Machine"}
            margin={s.removeButtonMargins}
            onPress={requireLogin(() => setShowRemoveMachineModal(true))}
            leftIcon={
              <FontAwesome6
                size={24}
                color="#ffffff"
                name="trash-can"
                style={s.removeButton}
              />
            }
          />
        </ScrollView>
      </ScrollView>
    </View>
  );
};

const getStyles = (theme) =>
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
    extraBold: {
      fontFamily: "Nunito",
      fontWeight: "800",
    },
    machineName: {
      textAlign: "center",
      fontSize: 24,
      color: theme.theme == "dark" ? theme.pink1 : theme.purple,
    },
    machineManYear: {
      textAlign: "center",
      fontSize: 16,
      color: theme.text3,
    },
    locationName: {
      marginTop: 10,
      textAlign: "center",
      fontSize: 20,
      color: theme.text2,
    },
    machineNameContainer: {
      marginHorizontal: 38,
      borderWidth: 0,
      paddingVertical: 5,
      textAlign: "center",
    },
    addedContainer: {
      marginTop: 5,
      marginBottom: 15,
    },
    addedText: {
      textAlign: "center",
      fontSize: 15,
      lineHeight: 20,
      color: theme.timestamp,
    },
    externalLink: {
      fontSize: 15,
      color: theme.text3,
      textAlign: "center",
    },
    externalLinkContainer: {
      flexDirection: "column",
      marginHorizontal: 15,
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 20,
      marginTop: -5,
    },
    findElsewhere: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "center",
      marginBottom: 20,
    },
    findElsewherePressed: {
      opacity: 0.6,
    },
    findElsewhereIcon: {
      fontSize: 20,
      marginRight: 6,
      color: theme.purpleLight,
    },
    findElsewhereText: {
      fontSize: 15,
      color: theme.purpleLight,
      textDecorationLine: "underline",
    },
    noneYet: {
      textAlign: "center",
      paddingHorizontal: 15,
      color: theme.text3,
      paddingVertical: 5,
      fontSize: 15,
    },
    textInput: {
      backgroundColor: theme.white,
      borderColor: theme.theme == "dark" ? theme.base4 : theme.indigo4,
      color: theme.text,
      borderWidth: 1,
      marginBottom: 10,
      marginHorizontal: 30,
      fontSize: 16,
      includeFontPadding: false,
      textAlignVertical: "center",
      paddingVertical: 8,
    },
    radius10: {
      borderRadius: 10,
    },
    userScoreTitle: {
      textAlign: "center",
      marginVertical: 5,
      marginHorizontal: 10,
      color: theme.text2,
      fontSize: 13,
      textTransform: "uppercase",
    },
    userHighScore: {
      textAlign: "center",
      fontSize: 24,
      color: theme.theme == "dark" ? theme.pink1 : theme.purple,
    },
    copyScores: {
      color: theme.text3,
      flex: 1,
      textAlign: "center",
      textTransform: "uppercase",
    },
    scoreList: {
      marginBottom: 10,
    },
    modalTitle: {
      textAlign: "center",
      marginBottom: 10,
      marginHorizontal: 40,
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
    modalMachineManYear: {
      color: theme.theme == "dark" ? theme.pink1 : theme.purple,
      fontSize: 18,
    },
    modalSubText: {
      marginHorizontal: 40,
      fontSize: 14,
    },
    purple: {
      color: theme.purple,
    },
    margin4: {
      marginVertical: 4,
    },
    containerStyle: {
      borderRadius: 15,
      marginBottom: 20,
      marginHorizontal: 16,
      borderWidth: 0,
    },
    infoBackground: {
      backgroundColor: theme.theme == "dark" ? theme.white : "#ededfc",
    },
    activityBackground: {
      backgroundColor: theme.theme == "dark" ? theme.base2 : "#efe9f0",
    },
    noVertPadding: {
      paddingVertical: 0,
    },
    sectionTitle: {
      fontSize: 20,
      textAlign: "center",
      marginVertical: 10,
      color: theme.purpleLight,
      opacity: 0.9,
    },
    operatorEmail: {
      borderBottomLeftRadius: 15,
      borderBottomRightRadius: 15,
      paddingVertical: 10,
      backgroundColor: theme.theme == "dark" ? theme.base3 : "#e2d8e4",
    },
    operatorComments: {
      textAlign: "center",
      color: theme.text2,
      paddingHorizontal: 10,
    },
    buttonIC: {
      height: 65,
      width: 160,
      borderRadius: 15,
      borderWidth: 2,
      borderColor: "white",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      overflow: "visible",
    },
    nullIC: {
      backgroundColor: "#cfc4c4",
    },
    yesIC: {
      backgroundColor: "#e3fae5",
    },
    noIC: {
      backgroundColor: "#f0d8d8",
    },
    removeButton: {
      marginRight: 10,
    },
    removeButtonMargins: {
      marginHorizontal: 30,
      marginTop: 0,
      marginBottom: 40,
    },
    operatorContactContainer: {
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
    },
    operatorContactRow: {
      display: "flex",
      flexDirection: "row",
      columnGap: 8,
      marginTop: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    operatorContactIcon: {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 10,
      backgroundColor: theme.theme === "dark" ? theme.base3 : theme.base3,
      paddingVertical: 5,
      paddingHorizontal: 8,
    },
    operatorContactText: {
      color: theme.theme == "dark" ? "#ededfc" : theme.text3,
      fontSize: 14,
    },
    copiedNoticeWrapper: {
      position: "absolute",
      top: 0,
      bottom: 0,
      left: 0,
      right: 0,
      alignItems: "center",
      justifyContent: "center",
      pointerEvents: "none",
      zIndex: 100,
    },
    copiedNoticeContainer: {
      backgroundColor: "rgba(0, 0, 0, 0.65)",
      borderRadius: 15,
      paddingHorizontal: 14,
      paddingVertical: 6,
    },
    copiedNotice: {
      color: "white",
      fontSize: 15,
    },
    lifeListContainer: {
      marginHorizontal: 15,
      marginTop: 15,
      marginBottom: 20,
    },
    lifeListText: {
      textAlign: "center",
      fontSize: 15,
      color: theme.text2,
      marginBottom: 10,
      marginHorizontal: 10,
    },
    lifeListLinksRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-around",
      marginHorizontal: 15,
    },
    lifeListLink: {
      color: theme.purpleLight,
      textDecorationLine: "underline",
    },
    lifeListRemoveLink: {
      textAlign: "center",
      fontSize: 15,
      color: theme.red2,
      textDecorationLine: "underline",
      marginBottom: 10,
    },
    lifeListError: {
      textAlign: "center",
      fontSize: 14,
      color: "#c0392b",
      marginHorizontal: 15,
      marginTop: 6,
    },
    lifeListIcon: {
      fontSize: 24,
      marginRight: 8,
      color: theme.theme === "dark" ? theme.pink1 : theme.pink3,
    },
    matchplayButton: {
      marginTop: 5,
      height: 40,
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 20,
      paddingHorizontal: 15,
      overflow: "visible",
      backgroundColor: theme.indigo4,
    },
    matchplayPressed: {
      backgroundColor: theme.pink2,
    },
    shadow: {
      shadowColor: theme.theme == "dark" ? theme.purple : "rgb(126, 126, 145)",
      shadowOffset: {
        width: 2,
        height: 2,
      },
      shadowOpacity: theme.theme == "dark" ? 0.4 : 0.6,
      shadowRadius: 3.84,
      elevation: 5,
    },
    currentConditions: {
      textAlign: "center",
      color: theme.red2,
      paddingBottom: 5,
      paddingHorizontal: 10,
    },
  });

const mapStateToProps = ({ location, user, machines }) => {
  const machineDetails = location.curLmx
    ? machines.machines.find((m) => m.id === location.curLmx.machine_id)
    : {};
  const groupId = machineDetails?.machine_group_id;
  const hasOtherVersions =
    !!groupId &&
    machines.machines.some(
      (m) => m.machine_group_id === groupId && m.id !== machineDetails.id,
    );
  return { location, user, machineDetails, hasOtherVersions };
};
const mapDispatchToProps = (dispatch) => ({
  addMachineCondition: (condition, lmx) =>
    dispatch(addMachineCondition(condition, lmx)),
  addMachineScore: (score, lmx) => dispatch(addMachineScore(score, lmx)),
  updateIcEnabled: (id) => dispatch(updateIcEnabled(id)),
});
export default connect(mapStateToProps, mapDispatchToProps)(MachineDetails);
