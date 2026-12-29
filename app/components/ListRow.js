import React, { useContext } from "react";
import PropTypes from "prop-types";
import { Pressable, StyleSheet, View } from "react-native";
import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons/static";
import { ThemeContext } from "../theme-context";
import Text from "./PbmText";

const ListRow = ({
  title,
  subtitle,
  left,
  right,
  selected,
  disabled,
  onPress,
}) => {
  const { theme } = useContext(ThemeContext);
  const s = getStyles(theme);

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        s.row,
        selected && s.rowSelected,
        pressed && s.rowPressed,
      ]}
    >
      {left}
      <View style={s.textContainer}>
        <Text
          style={[
            s.title,
            subtitle || selected ? s.bold : s.medium,
            selected && s.titleSelected,
            disabled && s.dimmed,
          ]}
        >
          {title}
        </Text>
        {!!subtitle && (
          <Text style={[s.subtitle, s.medium, disabled && s.dimmed]}>
            {subtitle}
          </Text>
        )}
      </View>
      {right}
      {selected && (
        <MaterialCommunityIcons
          name="check"
          size={22}
          color={theme.purple}
          style={s.check}
        />
      )}
    </Pressable>
  );
};

export const ListRowSeparator = ({ marginRight = 16 }) => {
  const { theme } = useContext(ThemeContext);
  const s = getStyles(theme);
  return <View style={[s.separator, { marginRight }]} />;
};

ListRowSeparator.propTypes = {
  marginRight: PropTypes.number,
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
    row: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 10,
      backgroundColor: theme.base1,
    },
    rowSelected: {
      backgroundColor: theme.theme == "dark" ? theme.base3 : theme.base4,
    },
    rowPressed: {
      backgroundColor: theme.base4,
      opacity: 0.8,
    },
    textContainer: {
      flex: 1,
    },
    title: {
      fontSize: 18,
      color: theme.text,
    },
    titleSelected: {
      color: theme.purple,
    },
    subtitle: {
      fontSize: 14,
      color: theme.text3,
    },
    dimmed: {
      color: "#9396ad",
    },
    check: {
      marginLeft: 6,
    },
    separator: {
      height: StyleSheet.hairlineWidth,
      marginLeft: 16,
      backgroundColor: theme.theme == "dark" ? theme.base3 : theme.indigo4,
    },
  });

ListRow.propTypes = {
  title: PropTypes.string,
  subtitle: PropTypes.string,
  left: PropTypes.node,
  right: PropTypes.node,
  selected: PropTypes.bool,
  disabled: PropTypes.bool,
  onPress: PropTypes.func,
};

export default ListRow;
