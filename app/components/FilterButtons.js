import React, { useContext } from "react";
import PropTypes from "prop-types";
import { Pressable, StyleSheet, View } from "react-native";
import { ThemeContext } from "../theme-context";
import PbmButton from "./PbmButton";
import Text from "./PbmText";

const FilterButtons = ({ onClear, onApply, clearDisabled }) => {
  const { theme } = useContext(ThemeContext);
  const s = getStyles(theme);

  return (
    <View style={s.container}>
      <Pressable
        disabled={clearDisabled}
        onPress={onClear}
        style={({ pressed }) => [
          s.clearButton,
          pressed && s.pressed,
          clearDisabled && s.disabled,
        ]}
      >
        <Text maxFontSizeMultiplier={1.5} style={[s.clearText, s.bold]}>
          Clear
        </Text>
      </Pressable>
      <PbmButton title="Apply" onPress={onApply} margin={s.applyButton} />
    </View>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    bold: {
      fontFamily: "Nunito",
      fontWeight: "700",
    },
    container: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 12,
      marginHorizontal: 15,
    },
    clearButton: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 10,
    },
    clearText: {
      fontSize: 16,
      color: theme.text,
      textDecorationLine: "underline",
    },
    applyButton: {
      flex: 1,
    },
    pressed: {
      opacity: 0.6,
    },
    disabled: {
      opacity: 0.4,
    },
  });

FilterButtons.propTypes = {
  onClear: PropTypes.func,
  onApply: PropTypes.func,
  clearDisabled: PropTypes.bool,
};

export default FilterButtons;
