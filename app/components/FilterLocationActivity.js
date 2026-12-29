import React, { useContext, useRef, useState } from "react";
import PropTypes from "prop-types";
import { connect } from "react-redux";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons/static";
import Entypo from "@react-native-vector-icons/entypo/static";
import FontAwesome6 from "@react-native-vector-icons/fontawesome6/static";
import ConfirmationModal from "./ConfirmationModal";
import {
  clearLocationActivityFilter,
  setSelectedLocationActivitiesFilter,
} from "../actions";
import { ThemeContext } from "../theme-context";
import FilterButtons from "./FilterButtons";

const FilterLocationActivity = ({
  clearLocationActivityFilter,
  setSelectedLocationActivitiesFilter,
  query,
  user,
}) => {
  const { theme } = useContext(ThemeContext);
  const { width: deviceWidth } = useWindowDimensions();
  const s = getStyles(theme, deviceWidth);
  const { loggedIn } = user;

  const [showModal, setShowModal] = useState(false);
  const [pendingActivities, setPendingActivities] = useState([]);
  const [clearPressed, setClearPressed] = useState(false);
  const scrollRef = useRef(null);

  const { selectedLocationActivities = [] } = query;

  const openModal = () => {
    setPendingActivities(selectedLocationActivities);
    setClearPressed(false);
    setShowModal(true);
  };

  const togglePendingActivity = (activity) => {
    const origLength = pendingActivities.length;
    const activities = pendingActivities.filter((a) => a !== activity);
    if (activities.length === origLength) {
      activities.push(activity);
    }
    setPendingActivities(activities);
  };

  const applyFilters = () => {
    setSelectedLocationActivitiesFilter(pendingActivities);
    setShowModal(false);
  };

  const hasAppliedFilters = selectedLocationActivities.length > 0;
  const hasPendingFilters = pendingActivities.length > 0;

  const clearFilters = () => {
    setPendingActivities([]);
    setClearPressed(true);
  };

  const closeModal = () => {
    if (hasAppliedFilters && (clearPressed || !hasPendingFilters)) {
      clearLocationActivityFilter();
    }
    setShowModal(false);
  };

  const renderCheck = (activity) =>
    pendingActivities.includes(activity) && (
      <MaterialCommunityIcons name="check" size={22} color={theme.purple} />
    );

  return (
    <View>
      <Pressable
        style={({ pressed }) => [pressed && s.filterIconPressed]}
        onPress={openModal}
        hitSlop={{ top: 20, bottom: 20, left: 50, right: 10 }}
      >
        <Entypo name="sound-mix" size={24} style={[s.filterIcon, s.shadow]} />
      </Pressable>
      {showModal && (
        <ConfirmationModal
          closeModal={closeModal}
          title="Filter Location Activity"
          scrollable
        >
          <ScrollView
            ref={scrollRef}
            alwaysBounceVertical={false}
            onContentSizeChange={() =>
              scrollRef.current?.flashScrollIndicators()
            }
          >
            <Pressable
              style={[
                s.container,
                pendingActivities.find((activity) => activity === "new_lmx")
                  ? s.containerSelected
                  : s.containerNotSelected,
              ]}
              onPress={() => togglePendingActivity("new_lmx")}
            >
              <MaterialCommunityIcons
                name="plus-box"
                size={32}
                color="#58a467"
                style={s.iconStyle}
              />
              <Text
                style={[
                  s.titleStyle,
                  s.bold,
                  pendingActivities.find((activity) => activity === "new_lmx")
                    ? s.activeTitleStyle
                    : s.inactiveTitleStyle,
                ]}
              >
                Added Machines
              </Text>
              {renderCheck("new_lmx")}
            </Pressable>
            <Pressable
              style={[
                s.container,
                pendingActivities.find(
                  (activity) => activity === "remove_machine",
                )
                  ? s.containerSelected
                  : s.containerNotSelected,
              ]}
              onPress={() => togglePendingActivity("remove_machine")}
            >
              <MaterialCommunityIcons
                name="minus-box"
                size={32}
                color="#f56f79"
                style={s.iconStyle}
              />
              <Text
                style={[
                  s.titleStyle,
                  s.bold,
                  pendingActivities.find(
                    (activity) => activity === "remove_machine",
                  )
                    ? s.activeTitleStyle
                    : s.inactiveTitleStyle,
                ]}
              >
                Removed Machines
              </Text>
              {renderCheck("remove_machine")}
            </Pressable>
            <Pressable
              style={[
                s.container,
                pendingActivities.find(
                  (activity) => activity === "new_condition",
                )
                  ? s.containerSelected
                  : s.containerNotSelected,
              ]}
              onPress={() => togglePendingActivity("new_condition")}
            >
              <MaterialCommunityIcons
                name="comment-text"
                size={32}
                color="#6cbffe"
                style={s.iconStyle}
              />
              <Text
                style={[
                  s.titleStyle,
                  s.bold,
                  pendingActivities.find(
                    (activity) => activity === "new_condition",
                  )
                    ? s.activeTitleStyle
                    : s.inactiveTitleStyle,
                ]}
              >
                Machine Comments
              </Text>
              {renderCheck("new_condition")}
            </Pressable>
            <Pressable
              style={[
                s.container,
                pendingActivities.find((activity) => activity === "new_msx")
                  ? s.containerSelected
                  : s.containerNotSelected,
              ]}
              onPress={() => togglePendingActivity("new_msx")}
            >
              <MaterialCommunityIcons
                name="numeric"
                size={32}
                color="#eb9633"
                style={s.iconStyle}
              />
              <Text
                style={[
                  s.titleStyle,
                  s.bold,
                  pendingActivities.find((activity) => activity === "new_msx")
                    ? s.activeTitleStyle
                    : s.inactiveTitleStyle,
                ]}
              >
                High Scores
              </Text>
              {renderCheck("new_msx")}
            </Pressable>
            <Pressable
              style={[
                s.container,
                pendingActivities.find(
                  (activity) => activity === "confirm_location",
                )
                  ? s.containerSelected
                  : s.containerNotSelected,
              ]}
              onPress={() => togglePendingActivity("confirm_location")}
            >
              <MaterialCommunityIcons
                name="clipboard-check"
                size={32}
                color="#d473df"
                style={s.iconStyle}
              />
              <Text
                style={[
                  s.titleStyle,
                  s.bold,
                  pendingActivities.find(
                    (activity) => activity === "confirm_location",
                  )
                    ? s.activeTitleStyle
                    : s.inactiveTitleStyle,
                ]}
              >
                Location Confirmations
              </Text>
              {renderCheck("confirm_location")}
            </Pressable>
            <Pressable
              style={[
                s.container,
                pendingActivities.find(
                  (activity) => activity === "add_location",
                )
                  ? s.containerSelected
                  : s.containerNotSelected,
              ]}
              onPress={() => togglePendingActivity("add_location")}
            >
              <MaterialCommunityIcons
                name="star-face"
                size={32}
                color="#ffe500"
                style={s.iconStyle}
              />
              <Text
                style={[
                  s.titleStyle,
                  s.bold,
                  pendingActivities.find(
                    (activity) => activity === "add_location",
                  )
                    ? s.activeTitleStyle
                    : s.inactiveTitleStyle,
                ]}
              >
                Location added
              </Text>
              {renderCheck("add_location")}
            </Pressable>
            {loggedIn && (
              <Pressable
                style={[
                  s.container,
                  pendingActivities.find(
                    (activity) => activity === "your_activity",
                  )
                    ? s.containerSelected
                    : s.containerNotSelected,
                ]}
                onPress={() => togglePendingActivity("your_activity")}
              >
                <FontAwesome6
                  name="face-grin-beam"
                  size={32}
                  color="#7b97e3"
                  style={s.iconStyle}
                />
                <Text
                  style={[
                    s.titleStyle,
                    s.bold,
                    pendingActivities.find(
                      (activity) => activity === "your_activity",
                    )
                      ? s.activeTitleStyle
                      : s.inactiveTitleStyle,
                  ]}
                >
                  Your Activity
                </Text>
                {renderCheck("your_activity")}
              </Pressable>
            )}
          </ScrollView>
          <FilterButtons
            onClear={clearFilters}
            onApply={applyFilters}
            clearDisabled={!hasPendingFilters}
          />
        </ConfirmationModal>
      )}
    </View>
  );
};

const getStyles = (theme, deviceWidth) =>
  StyleSheet.create({
    bold: {
      fontFamily: "Nunito",
      fontWeight: "700",
    },
    container: {
      flexDirection: "row",
      alignItems: "center",
      height: deviceWidth < 325 ? 45 : 48,
      paddingHorizontal: 15,
      marginHorizontal: 15,
      marginVertical: 4,
      borderWidth: 1,
      borderRadius: 10,
    },
    containerNotSelected: {
      borderColor: theme.theme == "dark" ? theme.base3 : theme.indigo4,
      backgroundColor: theme.theme == "dark" ? theme.white : theme.base2,
    },
    containerSelected: {
      borderColor: theme.theme == "dark" ? theme.base4 : theme.indigo4,
      backgroundColor: theme.theme == "dark" ? theme.base3 : theme.base4,
    },
    shadow: {
      textShadowColor:
        theme.theme == "dark"
          ? "rgba(0, 0, 0, 0.5)"
          : "rgba(126, 126, 145, 0.5)",
      textShadowOffset: {
        width: 0,
        height: 2,
      },
      textShadowRadius: 3.84,
    },
    titleStyle: {
      flex: 1,
      fontSize: 17,
    },
    inactiveTitleStyle: {
      color: theme.text3,
    },
    activeTitleStyle: {
      color: theme.purple,
    },
    filterIconPressed: {
      backgroundColor: theme.indigo4,
    },
    filterIcon: {
      color: theme.theme == "dark" ? theme.pink1 : theme.purple2,
      height: 24,
    },
    iconStyle: {
      marginRight: 10,
    },
  });

FilterLocationActivity.propTypes = {
  query: PropTypes.object,
  user: PropTypes.object,
  clearLocationActivityFilter: PropTypes.func,
  setSelectedLocationActivitiesFilter: PropTypes.func,
};

const mapStateToProps = ({ query, user }) => ({ query, user });
const mapDispatchToProps = (dispatch) => ({
  clearLocationActivityFilter: () => dispatch(clearLocationActivityFilter()),
  setSelectedLocationActivitiesFilter: (activity) =>
    dispatch(setSelectedLocationActivitiesFilter(activity)),
});
export default connect(
  mapStateToProps,
  mapDispatchToProps,
)(FilterLocationActivity);
