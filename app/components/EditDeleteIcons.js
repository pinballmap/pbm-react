import React, { useContext } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons/static";
import { ThemeContext } from "../theme-context";

const EditDeleteIcons = ({ label, onEdit, onDelete, style }) => {
  const { theme } = useContext(ThemeContext);

  return (
    <View style={[s.row, style]}>
      <Pressable
        onPress={onEdit}
        accessibilityRole="button"
        accessibilityLabel={`Edit ${label}`}
        style={s.icon}
      >
        <MaterialCommunityIcons
          name="pencil"
          size={20}
          color={theme.timestamp}
        />
      </Pressable>
      <Pressable
        onPress={onDelete}
        accessibilityRole="button"
        accessibilityLabel={`Delete ${label}`}
        style={s.icon}
      >
        <MaterialCommunityIcons
          name="trash-can-outline"
          size={20}
          color={theme.timestamp}
        />
      </Pressable>
    </View>
  );
};

const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  icon: {
    padding: 4,
  },
});

export default EditDeleteIcons;
