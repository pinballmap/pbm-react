import React, { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Image } from "expo-image";

const BackglassImage = ({ width, height, source }) => {
  const [isLoading, setIsLoading] = useState(true);
  const s = getStyles();

  return (
    <View style={{ alignItems: "center" }}>
      <View style={[s.imageContainer, { width: width + 8 }]}>
        <Image
          style={{
            width,
            height,
            borderRadius: 10,
          }}
          contentFit="cover"
          source={{ uri: source }}
          onLoad={() => setIsLoading(false)}
          onError={() => setIsLoading(false)}
        />
        {isLoading && (
          <View style={s.loadingOverlay}>
            <ActivityIndicator color="#fe46b0" />
          </View>
        )}
      </View>
    </View>
  );
};

const getStyles = () =>
  StyleSheet.create({
    imageContainer: {
      marginBottom: 20,
      marginHorizontal: 20,
      borderWidth: 4,
      borderColor: "#e7b9f1",
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    loadingOverlay: {
      position: "absolute",
      top: 0,
      bottom: 0,
      left: 0,
      right: 0,
      alignItems: "center",
      justifyContent: "center",
    },
  });

export default BackglassImage;
