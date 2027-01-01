import React from "react";
import { Pressable, View, StyleSheet } from "react-native";
import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons/static";
import { useTheme } from "@react-navigation/native";
import { Text } from "./index";
import { Image } from "expo-image";

import MachineThumbnail from "./MachineThumbnail";
import { formatDate } from "../utils/dateUtils";

const insiderConnectedIcon = require("../assets/images/Insider_Connected_Icon.png");

const Title = ({ machine }) => {
  const theme = useTheme();
  const s = getStyles(theme);

  const details = [machine.manufacturer, machine.year]
    .filter(Boolean)
    .join(", ");

  return (
    <>
      <Text style={[s.machineName, s.extraBold]}>{machine.name}</Text>
      {!!details && <Text style={[s.manufacturer, s.medium]}>{details}</Text>}
    </>
  );
};

const MachineCard = ({
  pressed,
  machine,
  displayInsiderConnectedBadge,
  onLifeListIconPress,
  onInsiderConnectedIconPress,
}) => {
  const theme = useTheme();
  const s = getStyles(theme);

  return (
    <View style={[s.machineListContainer, pressed && s.pressed]}>
      <MachineThumbnail opdbImg={machine.opdb_img} style={s.thumbnail} />
      <View style={{ flex: 1 }}>
        <Title machine={machine} />
        <View style={s.metaRow}>
          <View style={s.updatedGroup}>
            <MaterialCommunityIcons
              name={
                machine.created_at !== machine.updated_at
                  ? "clock-time-four-outline"
                  : "clock-time-three-outline"
              }
              style={s.metaIcon}
            />
            <Text style={[s.updated, s.italic]}>
              {machine.created_at !== machine.updated_at
                ? `Updated: ${formatDate(machine.updated_at)}`
                : `Added: ${formatDate(machine.created_at)}`}
            </Text>
          </View>
          {(machine.in_life_list ||
            (displayInsiderConnectedBadge && machine.ic_enabled)) && (
            <View style={s.badges}>
              {machine.in_life_list && (
                <Pressable
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 5 }}
                  onPress={onLifeListIconPress}
                >
                  <MaterialCommunityIcons
                    name="clipboard-list-outline"
                    style={s.lifeListIcon}
                  />
                </Pressable>
              )}
              {displayInsiderConnectedBadge && machine.ic_enabled && (
                <Pressable
                  hitSlop={{ top: 10, bottom: 10, left: 5, right: 10 }}
                  onPress={onInsiderConnectedIconPress}
                >
                  <Image
                    source={insiderConnectedIcon}
                    style={s.insiderConnected}
                    contentFit="contain"
                  />
                </Pressable>
              )}
            </View>
          )}
        </View>
      </View>
    </View>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    italic: {
      fontFamily: "Nunito",
      fontWeight: "400",
      fontStyle: "italic",
    },
    medium: {
      fontFamily: "Nunito",
      fontWeight: "500",
    },
    extraBold: {
      fontFamily: "Nunito",
      fontWeight: "800",
    },
    machineName: {
      color: theme.theme == "dark" ? theme.text : theme.purple,
      fontSize: 20,
    },
    manufacturer: {
      marginTop: 2,
      fontSize: 16,
      color: theme.theme === "dark" ? theme.purpleLight : theme.text3,
    },
    updated: {
      fontSize: 14,
      color: theme.timestamp,
      flexShrink: 1,
    },
    metaRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      columnGap: 8,
      rowGap: 4,
      marginTop: 6,
    },
    updatedGroup: {
      flexDirection: "row",
      alignItems: "center",
      flexShrink: 1,
    },
    badges: {
      flexDirection: "row",
      alignItems: "center",
      columnGap: 10,
      marginLeft: "auto",
    },
    insiderConnected: {
      width: 20,
      height: 20,
      transform: [{ translateY: -1 }],
    },
    machineListContainer: {
      flexDirection: "row",
      borderRadius: 25,
      marginBottom: 20,
      marginHorizontal: 16,
      backgroundColor: theme.white,
      shadowColor:
        theme.theme == "dark" ? "rgb(0, 0, 0)" : "rgb(126, 126, 145)",
      shadowOffset: {
        width: 0,
        height: 2,
      },
      shadowOpacity: 0.25,
      shadowRadius: 3.84,
      elevation: 5,
      paddingVertical: 10,
      paddingHorizontal: 15,
    },
    pressed: {
      backgroundColor: theme.pink2,
    },
    thumbnail: {
      alignSelf: "center",
      width: 80,
      height: 60,
      marginRight: 12,
    },
    metaIcon: {
      paddingTop: 0,
      fontSize: 18,
      color: theme.timestamp,
      marginRight: 5,
      opacity: 0.6,
    },
    lifeListIcon: {
      fontSize: 20,
      color: theme.theme === "dark" ? theme.pink1 : theme.pink3,
    },
  });

export default MachineCard;
