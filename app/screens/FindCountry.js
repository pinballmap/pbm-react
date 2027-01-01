import React, { useContext, useRef, useState } from "react";
import PropTypes from "prop-types";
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
import { ListRow, ListRowSeparator, ScrollToTop } from "../components";
import countries from "../utils/countries";
import { invokeCallback } from "../utils/navigationCallbacks";

const FindCountry = ({ navigation, route }) => {
  const { theme } = useContext(ThemeContext);
  const s = getStyles(theme);
  const insets = useSafeAreaInsets();
  const { onGoBackId } = route.params;

  const [selectedCountries, setSelectedCountries] = useState(countries);
  const [query, setQuery] = useState("");
  const [showScrollToTop, setShowScrollToTop] = useState(false);
  const listRef = useRef(null);

  const handleSearch = (search = "") => {
    const formattedQuery = search
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .replace(/[^\w\s]/g, "")
      .toLowerCase()
      .trim();
    setQuery(search);
    setSelectedCountries(
      countries.filter((o) =>
        o.name
          .normalize("NFD")
          .replace(/\p{Diacritic}/gu, "")
          .replace(/[^\w\s]/g, "")
          .toLowerCase()
          .trim()
          .includes(formattedQuery),
      ),
    );
  };

  const _selectCountry = (countryName, countryCode) => {
    invokeCallback(onGoBackId, { countryName, countryCode });
    navigation.goBack();
  };

  const renderRow = ({ item }) => (
    <ListRow
      title={item.name}
      onPress={() => _selectCountry(item.name, item.code)}
    />
  );

  const handleScroll = (event) => {
    setShowScrollToTop(event.nativeEvent.contentOffset.y > 150);
  };

  const scrollToTop = () => {
    setShowScrollToTop(false);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  };

  const _keyExtractor = (country) => `${country.code}`;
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
          marginVertical: 10,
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
            placeholder="Filter countries..."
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
      <FlatList
        {...keyboardDismissProp}
        ref={listRef}
        onScroll={handleScroll}
        data={selectedCountries}
        renderItem={renderRow}
        ItemSeparatorComponent={ListRowSeparator}
        keyExtractor={_keyExtractor}
        contentContainerStyle={{
          backgroundColor: theme.base1,
          paddingBottom: insets.bottom,
        }}
      />
      <ScrollToTop visible={showScrollToTop} onPress={scrollToTop} />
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
  });

FindCountry.propTypes = {
  navigation: PropTypes.object,
  route: PropTypes.object,
};

export default FindCountry;
