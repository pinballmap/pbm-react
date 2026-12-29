import React, { useContext } from "react";
import PropTypes from "prop-types";
import { Pressable, StyleSheet } from "react-native";
import { ThemeContext } from "../theme-context";
import FontAwesome6 from "@react-native-vector-icons/fontawesome6/static";

const ScrollToTop = ({ visible, onPress, style }) => {
  const { theme } = useContext(ThemeContext);
  const s = getStyles(theme);

  if (!visible) return null;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        s.upButton,
        s.boxShadow,
        style,
        pressed && s.pressed,
      ]}
    >
      <FontAwesome6
        name="arrow-up"
        iconStyle="solid"
        size={22}
        color={theme.white}
      />
    </Pressable>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    upButton: {
      alignItems: "center",
      justifyContent: "center",
      position: "absolute",
      right: 25,
      bottom: 25,
      width: 44,
      height: 44,
      backgroundColor: theme.purple,
      borderRadius: 13,
    },
    pressed: {
      opacity: 0.6,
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
  });

ScrollToTop.propTypes = {
  visible: PropTypes.bool,
  onPress: PropTypes.func,
  style: PropTypes.object,
};

export default ScrollToTop;
