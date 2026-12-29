import React, { useContext } from "react";
import PropTypes from "prop-types";
import { StyleSheet } from "react-native";
import { ThemeContext } from "../theme-context";
import { textLength } from "../utils/textLimits";
import Text from "./PbmText";

// onlyNearLimit keeps it hidden until the text is close to a limit few people reach
const CharacterCounter = ({ text, limit, onlyNearLimit = false }) => {
  const { theme } = useContext(ThemeContext);
  const s = getStyles(theme);
  const length = textLength(text);
  const tooLong = length > limit;

  if (onlyNearLimit && length < limit * 0.9) return null;

  return (
    <Text style={[s.counter, tooLong ? [s.bold, s.tooLong] : s.regular]}>
      {`${length} / ${limit} characters${tooLong ? ". Please shorten it." : ""}`}
    </Text>
  );
};

CharacterCounter.propTypes = {
  text: PropTypes.string,
  limit: PropTypes.number.isRequired,
  onlyNearLimit: PropTypes.bool,
};

const getStyles = (theme) =>
  StyleSheet.create({
    regular: {
      fontFamily: "Nunito",
      fontWeight: "400",
    },
    bold: {
      fontFamily: "Nunito",
      fontWeight: "700",
    },
    counter: {
      textAlign: "center",
      fontSize: 13,
      marginVertical: 4,
      color: theme.text3,
    },
    tooLong: {
      color: theme.red2,
    },
  });

export default CharacterCounter;
