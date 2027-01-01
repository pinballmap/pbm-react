import React, { useContext, useState } from "react";
import { connect } from "react-redux";
import { StyleSheet, Text, View } from "react-native";
import { formatNumWithCommas } from "../utils/utilityFunctions";
import { ThemeContext } from "../theme-context";
import ScoreModals from "./ScoreModals";
import UserBadges from "./UserBadges";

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
  const { theme } = useContext(ThemeContext);
  const s = getStyles(theme);
  const {
    score: initialScore,
    created_at,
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
  const [modalMode, setModalMode] = useState(null);

  return (
    <>
      {canEdit && (
        <ScoreModals
          key={`${scoreObj.id}-${scoreObj.score}`}
          scoreObj={scoreObj}
          mode={modalMode}
          onClose={() => setModalMode(null)}
          onScoreMutated={onScoreMutated}
        />
      )}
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
              {formatDate(created_at)}
            </Text>
            {canEdit && !!user?.id && (
              <>
                <Text
                  style={[s.editDelete, { marginHorizontal: 8 }]}
                  onPress={() => setModalMode("edit")}
                >
                  edit
                </Text>
                <Text
                  style={s.editDelete}
                  onPress={() => setModalMode("delete")}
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
  });

const mapStateToProps = ({ user, location }) => {
  return { user, location };
};
export default connect(mapStateToProps)(MachineScore);
