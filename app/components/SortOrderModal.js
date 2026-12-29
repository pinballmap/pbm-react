import React, { useContext } from "react";
import PropTypes from "prop-types";
import { Pressable, StyleSheet } from "react-native";
import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons/static";
import { ThemeContext } from "../theme-context";
import ConfirmationModal from "./ConfirmationModal";
import Text from "./PbmText";

const SortOrderModal = ({
  visible,
  closeModal,
  options,
  selectedKey,
  onSelect,
  children,
}) => {
  const { theme } = useContext(ThemeContext);
  const s = getStyles(theme);

  return (
    <ConfirmationModal
      visible={visible}
      closeModal={closeModal}
      title="Change Sort Order"
    >
      {options.map((option, index) => {
        const isSelected = option.key === selectedKey;
        return (
          <Pressable
            key={option.key}
            onPress={() => {
              closeModal();
              onSelect(option.key);
            }}
            style={({ pressed }) => [
              s.item,
              index === 0 && s.itemFirst,
              isSelected && s.itemSelected,
              pressed && s.itemPressed,
            ]}
          >
            <Text
              maxFontSizeMultiplier={1.3}
              style={[
                s.itemText,
                s.medium,
                isSelected && s.itemTextSelected,
                isSelected && s.bold,
              ]}
            >
              {option.label}
            </Text>
            {isSelected && (
              <MaterialCommunityIcons
                name="check"
                size={18}
                color={theme.text2}
              />
            )}
          </Pressable>
        );
      })}
      {children}
    </ConfirmationModal>
  );
};

export const SortOrderButton = ({ onPress }) => {
  const { theme } = useContext(ThemeContext);
  return (
    <Pressable
      hitSlop={10}
      onPress={onPress}
      style={({ pressed }) => pressed && { opacity: 0.5 }}
    >
      <MaterialCommunityIcons
        name="sort-variant"
        color={theme.theme == "dark" ? theme.purpleLight : theme.purple}
        size={24}
      />
    </Pressable>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    medium: {
      fontFamily: "Nunito",
      fontWeight: "500",
    },
    bold: {
      fontFamily: "Nunito",
      fontWeight: "700",
    },
    item: {
      height: 48,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 16,
      borderBottomWidth: 1,
      borderBottomColor: theme.theme == "dark" ? theme.base3 : theme.indigo4,
    },
    itemFirst: {
      borderTopWidth: 1,
      borderTopColor: theme.theme == "dark" ? theme.base3 : theme.indigo4,
    },
    itemSelected: {
      backgroundColor: theme.theme == "dark" ? theme.base3 : theme.base4,
    },
    itemPressed: {
      backgroundColor: theme.base3,
    },
    itemText: {
      fontSize: 16,
      color: theme.text,
    },
    itemTextSelected: {
      color: theme.text2,
    },
  });

SortOrderModal.propTypes = {
  visible: PropTypes.bool,
  closeModal: PropTypes.func,
  options: PropTypes.array,
  selectedKey: PropTypes.string,
  onSelect: PropTypes.func,
  children: PropTypes.node,
};

SortOrderButton.propTypes = {
  onPress: PropTypes.func,
};

export default SortOrderModal;
