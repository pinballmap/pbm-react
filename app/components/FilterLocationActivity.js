import React, { useContext, useState } from "react";
import PropTypes from "prop-types";
import { connect } from "react-redux";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons/static";
import Entypo from "@react-native-vector-icons/entypo/static";
import FontAwesome6 from "@react-native-vector-icons/fontawesome6/static";
import ConfirmationModal from "./ConfirmationModal";
import { setSelectedLocationActivitiesFilter } from "../actions";
import { ThemeContext } from "../theme-context";
import PbmButton from "./PbmButton";

const FilterLocationActivity = ({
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

  const { selectedLocationActivities = [] } = query;

  const openModal = () => {
    setPendingActivities(selectedLocationActivities);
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
          closeModal={() => setShowModal(false)}
          title="Filter Location Activity"
        >
          <View>
            <Pressable
              style={[
                s.container,
                s.containerFirst,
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
              </Pressable>
            )}
            <PbmButton title="Apply Filters" onPress={applyFilters} />
          </View>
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
      height: deviceWidth < 325 ? 45 : 55,
      paddingHorizontal: 15,
      borderBottomWidth: 1,
      borderBottomColor: theme.indigo4,
    },
    containerFirst: {
      borderTopWidth: 1,
      borderTopColor: theme.indigo4,
    },
    containerNotSelected: {
      backgroundColor: theme.theme == "dark" ? theme.white : theme.base2,
    },
    containerSelected: {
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
  setSelectedLocationActivitiesFilter: PropTypes.func,
};

const mapStateToProps = ({ query, user }) => ({ query, user });
const mapDispatchToProps = (dispatch) => ({
  setSelectedLocationActivitiesFilter: (activity) =>
    dispatch(setSelectedLocationActivitiesFilter(activity)),
});
export default connect(
  mapStateToProps,
  mapDispatchToProps,
)(FilterLocationActivity);
