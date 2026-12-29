import React, { useContext, useRef, useState } from "react";
import PropTypes from "prop-types";
import { StyleSheet, View } from "react-native";
import { ThemeContext } from "../theme-context";
import Text from "./PbmText";

export const ALPHABET_INDEX_WIDTH = 24;
const LETTER_HEIGHT = 20;

const AlphabetIndex = ({ letters, onSelectLetter, bottomInset = 0 }) => {
  const { theme } = useContext(ThemeContext);
  const s = getStyles(theme);
  const [activeLetter, setActiveLetter] = useState(null);
  const activeLetterRef = useRef(null);
  const columnTopRef = useRef(0);
  const columnHeightRef = useRef(0);
  const jumpingRef = useRef(false);
  const nextLetterRef = useRef(null);

  const jumpTo = async (letter) => {
    nextLetterRef.current = letter;
    if (jumpingRef.current) return;
    jumpingRef.current = true;
    while (nextLetterRef.current) {
      const next = nextLetterRef.current;
      nextLetterRef.current = null;
      try {
        await onSelectLetter(next);
      } catch (err) {
        console.log(err);
      }
    }
    jumpingRef.current = false;
  };

  const updateActiveLetter = (letter) => {
    activeLetterRef.current = letter;
    setActiveLetter(letter);
  };

  const handleTouch = (pageY) => {
    if (!columnHeightRef.current) return;
    const position = (pageY - columnTopRef.current) / columnHeightRef.current;
    const index = Math.min(
      letters.length - 1,
      Math.max(0, Math.floor(position * letters.length)),
    );
    const letter = letters[index];
    if (letter === activeLetterRef.current) return;
    updateActiveLetter(letter);
    jumpTo(letter);
  };

  return (
    <View
      pointerEvents="box-none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[s.container, { bottom: bottomInset }]}
    >
      {activeLetter && (
        <View pointerEvents="none" style={s.bubble}>
          <Text allowFontScaling={false} style={[s.bubbleText, s.bold]}>
            {activeLetter}
          </Text>
        </View>
      )}
      <View
        pointerEvents="box-only"
        style={[s.column, { height: letters.length * LETTER_HEIGHT }]}
        onLayout={({ nativeEvent }) => {
          columnHeightRef.current = nativeEvent.layout.height;
        }}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={({ nativeEvent }) => {
          columnTopRef.current = nativeEvent.pageY - nativeEvent.locationY;
          handleTouch(nativeEvent.pageY);
        }}
        onResponderMove={({ nativeEvent }) => handleTouch(nativeEvent.pageY)}
        onResponderRelease={() => updateActiveLetter(null)}
        onResponderTerminate={() => updateActiveLetter(null)}
      >
        {letters.map((letter) => (
          <View key={letter} style={s.letter}>
            <Text
              allowFontScaling={false}
              style={[
                s.letterText,
                s.bold,
                letter === activeLetter && s.letterTextActive,
              ]}
            >
              {letter}
            </Text>
          </View>
        ))}
      </View>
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
      position: "absolute",
      top: 0,
      right: 0,
      left: 0,
      alignItems: "flex-end",
      justifyContent: "center",
    },
    column: {
      width: ALPHABET_INDEX_WIDTH,
      maxHeight: "100%",
    },
    letter: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    letterText: {
      fontSize: 11,
      lineHeight: 13,
      color: theme.purple2,
    },
    letterTextActive: {
      color: theme.pink1,
    },
    bubble: {
      position: "absolute",
      right: ALPHABET_INDEX_WIDTH + 16,
      width: 60,
      height: 60,
      borderRadius: 30,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.theme == "dark" ? theme.base3 : theme.base4,
    },
    bubbleText: {
      fontSize: 30,
      color: theme.purple,
    },
  });

AlphabetIndex.propTypes = {
  letters: PropTypes.arrayOf(PropTypes.string).isRequired,
  onSelectLetter: PropTypes.func.isRequired,
  bottomInset: PropTypes.number,
};

export default AlphabetIndex;
