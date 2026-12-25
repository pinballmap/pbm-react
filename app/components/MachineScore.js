import React, { useContext, useState } from "react";
import { connect, useDispatch } from "react-redux";
import {
  Modal,
  PixelRatio,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  formatInputNumWithCommas,
  formatNumWithCommas,
  removeCommasFromNum,
} from "../utils/utilityFunctions";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { ThemeContext } from "../theme-context";
import { ConfirmationModal, WarningButton, PbmButton } from ".";
import UserBadges from "./UserBadges";
import { deleteScore, editScore } from "../actions";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { formatDate } from "../utils/dateUtils";

const MachineScore = ({
  scoreObj,
  user,
  location: loc,
  rank,
  showUser = false,
  canEdit = false,
  isLast = false,
  onScoreMutated,
}) => {
  const dispatch = useDispatch();
  const { theme } = useContext(ThemeContext);
  const s = getStyles(theme);
  const [loading, setIsLoading] = useState(false);
  const insets = useSafeAreaInsets();
  const {
    score: initialScore,
    created_at,
    updated_at,
    id: scoreId,
    username,
    user_id: scoreUserId,
    user_deleted,
    admin_title,
    contributor_rank,
    flag,
    operator_id: scoreOperatorId,
  } = scoreObj;
  const locationOperatorId = loc.location.operator_id;
  const isOperator =
    !!scoreOperatorId && scoreOperatorId === locationOperatorId;
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [score, setScore] = useState(initialScore);

  const handleScoreEdit = (inputScore) => {
    const formattedScore = formatInputNumWithCommas(inputScore);
    setScore(formattedScore);
  };

  const onEditPress = async () => {
    setIsLoading(true);
    const done =
      !score.length ||
      (await dispatch(editScore(scoreId, removeCommasFromNum(score), user)));
    setIsLoading(false);
    if (!done) return;
    setEditModalVisible(false);
    onScoreMutated?.();
  };

  const machineNameMargin =
    Platform.OS === "android"
      ? insets.top - (PixelRatio.getFontScale() - 1) * 10 + 6
      : insets.top - (PixelRatio.getFontScale() - 1) * 10 + 1;

  const onDeletePress = async () => {
    try {
      setIsLoading(true);
      await dispatch(deleteScore(scoreId, user));
    } finally {
      setIsLoading(false);
      setDeleteModalVisible(false);
      onScoreMutated?.();
    }
  };

  const cancelEditScore = () => {
    setEditModalVisible(false);
    setScore(initialScore);
  };

  return (
    <>
      <ConfirmationModal
        loading={loading}
        visible={deleteModalVisible}
        closeModal={() => setDeleteModalVisible(false)}
      >
        <Text style={[s.modalTitle, s.bold]}>Delete your score?</Text>
        <PbmButton title={"Delete Score"} onPress={onDeletePress} />
        <WarningButton
          title={"Cancel"}
          onPress={() => setDeleteModalVisible(false)}
        />
      </ConfirmationModal>
      <Modal
        animationType="slide"
        transparent={false}
        statusBarTranslucent={true}
        navigationBarTranslucent={true}
        loading={loading}
        visible={editModalVisible}
        onRequestClose={() => {}}
      >
        <View style={{ flex: 1, backgroundColor: theme.base1 }}>
          <KeyboardAwareScrollView
            contentContainerStyle={{
              backgroundColor: theme.base1,
              paddingBottom: 30,
              paddingTop: machineNameMargin + 50,
            }}
          >
            <Text style={[s.modalTitle, s.bold]}>Edit your score</Text>
            <TextInput
              style={[
                { textAlign: "center" },
                s.textInput,
                s.regular,
                s.radius10,
              ]}
              keyboardType="numeric"
              underlineColorAndroid="transparent"
              onChangeText={handleScoreEdit}
              value={score}
              defaultValue={formatNumWithCommas(initialScore)}
              returnKeyType="done"
              placeholder={"123..."}
              placeholderTextColor={theme.indigo4}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <PbmButton
              title={loading ? "Saving..." : "Save"}
              onPress={onEditPress}
              disabled={loading}
            />
            <WarningButton
              title={"Cancel"}
              onPress={cancelEditScore}
              disabled={loading}
            />
          </KeyboardAwareScrollView>
        </View>
      </Modal>
      <View
        style={[
          s.listContainerStyle,
          s.row,
          isLast && { borderBottomWidth: 0 },
        ]}
      >
        {rank != null && (
          <Text style={[s.rankText, s.bold]} maxFontSizeMultiplier={1.5}>
            {`#${rank}`}
          </Text>
        )}
        <View style={{ flex: 1 }}>
          <Text style={[s.scoreText, s.semiBold]}>
            {formatNumWithCommas(initialScore)}
          </Text>
          <View
            style={[
              s.subtitleStyle,
              s.semiBold,
              s.subtitleMargin,
              { flexDirection: "row", alignItems: "center", flexWrap: "wrap" },
            ]}
          >
            {showUser && (
              <View style={s.userBadges}>
                <UserBadges
                  username={username}
                  userId={scoreUserId}
                  userDeleted={user_deleted}
                  adminTitle={admin_title}
                  contributorRank={contributor_rank}
                  flag={flag}
                  isOperator={isOperator}
                />
              </View>
            )}
            <Text style={[s.italic, s.timestamp, s.date]}>
              {formatDate(updated_at)}
            </Text>
            {created_at !== updated_at && (
              <Text style={s.timestamp}>{`*`}</Text>
            )}
            {canEdit && !!user?.id && (
              <>
                <Text
                  style={[s.editDelete, { marginHorizontal: 8 }]}
                  onPress={() => setEditModalVisible(true)}
                >
                  edit
                </Text>
                <Text
                  style={s.editDelete}
                  onPress={() => setDeleteModalVisible(true)}
                >
                  delete
                </Text>
              </>
            )}
          </View>
        </View>
      </View>
    </>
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
    semiBold: {
      fontFamily: "Nunito",
      fontWeight: "600",
    },
    bold: {
      fontFamily: "Nunito",
      fontWeight: "700",
    },
    listContainerStyle: {
      backgroundColor: theme.theme == "dark" ? theme.base2 : theme.base3,
      marginHorizontal: 15,
      paddingVertical: 8,
      borderBottomWidth: 1,
      borderBottomColor: theme.indigo4,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
    },
    rankText: {
      color: theme.theme == "dark" ? theme.pink1 : theme.purple,
      fontSize: 16,
      minWidth: 36,
      marginLeft: 5,
      marginRight: 5,
    },
    userBadges: {
      marginLeft: 6,
      marginRight: 2,
    },
    scoreText: {
      color: theme.text2,
      fontSize: 18,
      marginHorizontal: 5,
    },
    subtitleStyle: {
      paddingTop: 5,
      fontSize: 14,
      color: theme.text3,
    },
    subtitleMargin: {
      marginHorizontal: 0,
      fontSize: 14,
    },
    timestamp: {
      color: theme.timestamp,
      fontSize: 14,
    },
    date: {
      marginLeft: 6,
    },
    editDelete: {
      textDecorationLine: "underline",
      color: theme.blue4,
      fontSize: 13,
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
    modalTitle: {
      textAlign: "center",
      marginBottom: 10,
      marginHorizontal: 40,
      fontSize: 18,
      color: theme.text,
    },
  });

const mapStateToProps = ({ user, location }) => {
  return { user, location };
};
export default connect(mapStateToProps)(MachineScore);
