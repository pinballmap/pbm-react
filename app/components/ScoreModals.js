import React, { useContext, useState } from "react";
import PropTypes from "prop-types";
import { useDispatch, useSelector } from "react-redux";
import {
  Modal,
  PixelRatio,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  formatInputNumWithCommas,
  formatNumWithCommas,
  removeCommasFromNum,
} from "../utils/utilityFunctions";
import { ThemeContext } from "../theme-context";
import { ConfirmationModal, WarningButton, PbmButton } from ".";
import { deleteScore, editScore } from "../actions";

// Mount with a key of the score's id and value so the input starts from that score
const ScoreModals = ({ scoreObj, mode, onClose, onScoreMutated }) => {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.user);
  const { theme } = useContext(ThemeContext);
  const s = getStyles(theme);
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);
  const { id: scoreId, score: initialScore } = scoreObj;
  const [score, setScore] = useState(formatNumWithCommas(initialScore));

  const onEditPress = async () => {
    setLoading(true);
    const done = await dispatch(
      editScore(scoreId, removeCommasFromNum(score), user),
    );
    setLoading(false);
    if (!done) return;
    onClose();
    onScoreMutated?.();
  };

  const onDeletePress = async () => {
    setLoading(true);
    const done = await dispatch(deleteScore(scoreId, user));
    setLoading(false);
    if (!done) return;
    onClose();
    onScoreMutated?.();
  };

  const cancelEditScore = () => {
    setScore(formatNumWithCommas(initialScore));
    onClose();
  };

  const topMargin =
    insets.top -
    (PixelRatio.getFontScale() - 1) * 10 +
    (Platform.OS === "android" ? 6 : 1);

  return (
    <>
      <ConfirmationModal
        loading={loading}
        visible={mode === "delete"}
        closeModal={() => !loading && onClose()}
      >
        <Text style={[s.modalTitle, s.bold]}>Delete your score?</Text>
        <Text style={[s.modalScore, s.regular]}>
          {formatNumWithCommas(initialScore)}
        </Text>
        <PbmButton title={"Delete Score"} onPress={onDeletePress} />
        <WarningButton title={"Cancel"} onPress={onClose} />
      </ConfirmationModal>
      <Modal
        animationType="slide"
        transparent={false}
        statusBarTranslucent={true}
        navigationBarTranslucent={true}
        visible={mode === "edit"}
        onRequestClose={() => {}}
      >
        <View style={{ flex: 1, backgroundColor: theme.base1 }}>
          <KeyboardAwareScrollView
            contentContainerStyle={{
              backgroundColor: theme.base1,
              paddingBottom: 30,
              paddingTop: topMargin + 50,
            }}
          >
            <Text style={[s.modalTitle, s.bold]}>Edit your score</Text>
            <TextInput
              style={[s.textInput, s.regular]}
              keyboardType="numeric"
              underlineColorAndroid="transparent"
              onChangeText={(input) =>
                setScore(formatInputNumWithCommas(input))
              }
              value={score}
              returnKeyType="done"
              placeholder={"123..."}
              placeholderTextColor={theme.placeholder}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <PbmButton
              title={loading ? "Saving..." : "Save"}
              onPress={onEditPress}
              disabled={loading || score.length === 0}
            />
            <WarningButton
              title={"Cancel"}
              onPress={cancelEditScore}
              disabled={loading}
            />
          </KeyboardAwareScrollView>
        </View>
      </Modal>
    </>
  );
};

ScoreModals.propTypes = {
  scoreObj: PropTypes.object.isRequired,
  mode: PropTypes.oneOf(["edit", "delete"]),
  onClose: PropTypes.func.isRequired,
  onScoreMutated: PropTypes.func,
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
    textInput: {
      textAlign: "center",
      backgroundColor: theme.white,
      borderColor: theme.theme == "dark" ? theme.base4 : theme.indigo4,
      borderRadius: 10,
      color: theme.text,
      borderWidth: 1,
      marginBottom: 10,
      marginHorizontal: 30,
      fontSize: 16,
      includeFontPadding: false,
      textAlignVertical: "center",
      paddingVertical: 8,
    },
    modalTitle: {
      textAlign: "center",
      marginBottom: 10,
      marginHorizontal: 40,
      fontSize: 18,
      color: theme.text,
    },
    modalScore: {
      textAlign: "center",
      marginBottom: 10,
      fontSize: 16,
      color: theme.text,
    },
  });

export default ScoreModals;
