import React, { useState } from "react";
import PropTypes from "prop-types";
import { StyleSheet, View } from "react-native";
import { useTheme } from "@react-navigation/native";
import { Image } from "expo-image";

import { getOpdbThumbnail } from "../utils/utilityFunctions";

const fallbackImage = require("../assets/images/purple-machine.png");

const MachineThumbnail = ({ opdbImg, style }) => {
  const theme = useTheme();
  const s = getStyles(theme);
  const [failedUrl, setFailedUrl] = useState(null);

  const url = getOpdbThumbnail(opdbImg);
  const showFallback = !url || url === failedUrl;

  return (
    <View style={[s.container, style]}>
      {showFallback ? (
        <Image source={fallbackImage} style={s.fallback} contentFit="contain" />
      ) : (
        <Image
          source={{ uri: url }}
          style={s.image}
          contentFit="cover"
          cachePolicy="memory-disk"
          recyclingKey={url}
          onError={() => setFailedUrl(url)}
        />
      )}
    </View>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    container: {
      width: 64,
      height: 48,
      borderRadius: 8,
      overflow: "hidden",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.theme === "dark" ? theme.base4 : theme.base3,
    },
    image: {
      width: "100%",
      height: "100%",
    },
    fallback: {
      width: 28,
      height: 36,
      opacity: 0.5,
    },
  });

MachineThumbnail.propTypes = {
  opdbImg: PropTypes.string,
  style: PropTypes.oneOfType([PropTypes.object, PropTypes.array]),
};

export default MachineThumbnail;
