import React, { useContext, useEffect, useState } from "react";
import PropTypes from "prop-types";
import { connect } from "react-redux";
import {
  FlatList,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { ThemeContext } from "../theme-context";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MaterialIcons from "@react-native-vector-icons/material-icons/static";
import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons/static";
import { CustomIcon, ListRow, ListRowSeparator, Text } from "../components";
import { invokeCallback } from "../utils/navigationCallbacks";

const FindLocationType = ({
  navigation,
  route,
  locations: { locationTypes = [] },
}) => {
  const { theme } = useContext(ThemeContext);
  const s = getStyles(theme);
  const insets = useSafeAreaInsets();
  const { onGoBackId } = route.params;
  const multiSelect = route.params?.multiSelect || false;

  const allLocationTypes = [
    ...(!multiSelect ? [{ name: "N/A (or unknown)", id: -1 }] : []),
    ...locationTypes,
  ];
  const [selectedLocationTypes, setLocationTypes] = useState(allLocationTypes);
  const [query, setQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState(
    route.params?.selectedIds || [],
  );
  const selectedIdsRef = React.useRef(route.params?.selectedIds || []);

  const updateSelectedIds = (ids) => {
    selectedIdsRef.current = ids;
    setSelectedIds(ids);
  };

  useEffect(() => {
    if (!multiSelect) return;
    return navigation.addListener("beforeRemove", () => {
      invokeCallback(onGoBackId, selectedIdsRef.current);
    });
  }, [multiSelect, navigation]);

  useEffect(() => {
    if (!multiSelect) return;
    navigation.setOptions({
      headerRight: () =>
        selectedIds.length > 0 ? (
          <Pressable onPress={() => navigation.goBack()}>
            <View>
              <MaterialCommunityIcons
                name="check-bold"
                size={32}
                color={"#68b0f3"}
              />
            </View>
          </Pressable>
        ) : null,
    });
  }, [multiSelect, selectedIds]);

  const handleSearch = (search = "") => {
    const formattedQuery = search
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .replace(/[^\w\s]/g, "")
      .toLowerCase()
      .trim();
    const selectedLocationTypes = allLocationTypes.filter((o) =>
      o.name
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .replace(/[^\w\s]/g, "")
        .toLowerCase()
        .trim()
        .includes(formattedQuery),
    );
    setQuery(search);
    setLocationTypes(selectedLocationTypes);
  };

  const _selectLocationType = (id) => {
    invokeCallback(onGoBackId, id);
    navigation.goBack();
  };

  const _toggleLocationType = (id) => {
    if (selectedIds.includes(id)) {
      updateSelectedIds(selectedIds.filter((i) => i !== id));
    } else {
      updateSelectedIds([...selectedIds, id]);
    }
  };

  const renderRow = ({ item }) => (
    <ListRow
      title={item.name}
      selected={multiSelect && selectedIds.includes(item.id)}
      onPress={() =>
        multiSelect
          ? _toggleLocationType(item.id)
          : _selectLocationType(item.id)
      }
      left={
        <View style={s.typeIcon}>
          <CustomIcon
            name={item.icon}
            type={item.library}
            size={24}
            color={theme.theme == "dark" ? theme.pink1 : theme.pink3}
          />
        </View>
      }
    />
  );

  const _keyExtractor = (locationType) => `${locationType.id}`;
  const keyboardDismissProp =
    Platform.OS === "ios"
      ? { keyboardDismissMode: "on-drag" }
      : { onScrollBeginDrag: Keyboard.dismiss };

  return (
    <>
      <View
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          marginTop: 10,
          marginBottom: multiSelect ? 2 : 10,
        }}
      >
        <View style={s.inputContainer}>
          <MaterialIcons
            name="search"
            size={25}
            color={theme.indigo4}
            style={{ marginLeft: 10, marginRight: 0 }}
          />
          <TextInput
            placeholder="Filter location types..."
            placeholderTextColor={theme.placeholder}
            onPress={() => handleSearch()}
            onChangeText={handleSearch}
            value={query}
            style={[s.inputStyle, s.regular]}
            autoCorrect={false}
          />
        </View>
        {query.length > 0 && (
          <Pressable onPress={() => handleSearch("")} style={{ height: 20 }}>
            <MaterialCommunityIcons
              name="close-circle"
              size={20}
              color={theme.purple}
              style={{ position: "absolute", right: 26 }}
            />
          </Pressable>
        )}
      </View>
      {multiSelect ? (
        <View
          style={[
            s.multiSelect,
            { flexDirection: "row", alignItems: "center" },
          ]}
        >
          <View style={{ flex: 1 }} />
          <View style={{ alignItems: "center" }}>
            {selectedIds.length === 0 ? (
              <Text style={{ color: theme.purple2 }}>0 types selected</Text>
            ) : (
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <Text
                  style={{ color: theme.purple2 }}
                >{`${selectedIds.length} type${selectedIds.length > 1 ? "s" : ""} selected`}</Text>
                <Pressable
                  onPress={() => updateSelectedIds([])}
                  style={{ marginLeft: 8 }}
                >
                  <MaterialIcons name="cancel" size={18} color="#fd0091" />
                </Pressable>
              </View>
            )}
          </View>
          <View style={{ flex: 1, alignItems: "flex-end", paddingRight: 15 }}>
            <Pressable
              onPress={() => updateSelectedIds(locationTypes.map((t) => t.id))}
            >
              <Text
                style={{
                  color: theme.purple2,
                  textDecorationLine: "underline",
                }}
              >
                Select all
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}
      <FlatList
        {...keyboardDismissProp}
        data={selectedLocationTypes}
        renderItem={renderRow}
        ItemSeparatorComponent={ListRowSeparator}
        keyExtractor={_keyExtractor}
        contentContainerStyle={{
          backgroundColor: theme.base1,
          paddingBottom: insets.bottom,
        }}
      />
    </>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    regular: {
      fontFamily: "Nunito",
      fontWeight: "400",
    },
    inputContainer: {
      borderWidth: 1,
      backgroundColor: theme.white,
      borderRadius: 25,
      borderColor: theme.theme == "dark" ? theme.base4 : theme.indigo4,
      display: "flex",
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      paddingLeft: 0,
      marginHorizontal: 16,
    },
    inputStyle: {
      flex: 1,
      paddingLeft: 5,
      paddingRight: 40,
      color: theme.text,
      fontSize: 18,
      paddingVertical: 10,
      includeFontPadding: false,
      textAlignVertical: "center",
    },
    typeIcon: {
      width: 32,
      alignItems: "center",
      marginRight: 12,
    },
    multiSelect: {
      alignItems: "center",
      minHeight: 32,
      backgroundColor: theme.theme == "dark" ? theme.base1 : theme.base2,
    },
  });

FindLocationType.propTypes = {
  locationTypes: PropTypes.object,
  locations: PropTypes.object,
  navigation: PropTypes.object,
  route: PropTypes.object,
};

const mapStateToProps = ({ locations }) => ({ locations });
export default connect(mapStateToProps, null)(FindLocationType);
