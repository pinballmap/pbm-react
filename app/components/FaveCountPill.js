import React, { useContext } from "react";
import PropTypes from "prop-types";
import { StyleSheet, View } from "react-native";
import { ThemeContext } from "../theme-context";
import FavoriteLocation from "./FavoriteLocation";
import Text from "./PbmText";

const FaveCountPill = ({ locationId, faveCount, removeFavorite, style }) => {
  const { theme } = useContext(ThemeContext);
  const s = getStyles(theme);

  const showCount = faveCount > 0;

  return (
    <View style={[s.container, showCount && s.pill, style]}>
      {showCount && (
        <Text style={[s.count, s.semiBold]} maxFontSizeMultiplier={1.3}>
          {faveCount}
        </Text>
      )}
      <View style={s.heart}>
        <FavoriteLocation
          locationId={locationId}
          removeFavorite={removeFavorite}
        />
      </View>
    </View>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    semiBold: {
      fontFamily: "Nunito",
      fontWeight: "600",
    },
    container: {
      flexDirection: "row",
      alignItems: "center",
      height: 34,
      paddingHorizontal: 4,
    },
    pill: {
      borderRadius: 17,
      backgroundColor: theme.theme == "dark" ? theme.base2 : theme.base3,
    },
    count: {
      fontSize: 15,
      color: theme.text3,
      marginLeft: 8,
    },
    heart: {
      justifyContent: "center",
      height: 34,
      width: 34,
    },
  });

FaveCountPill.propTypes = {
  locationId: PropTypes.number,
  faveCount: PropTypes.number,
  removeFavorite: PropTypes.func,
  style: PropTypes.object,
};

export default FaveCountPill;
