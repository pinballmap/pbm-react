import React, { useContext, useRef, useState } from "react";
import PropTypes from "prop-types";
import { connect } from "react-redux";
import {
  Keyboard,
  Platform,
  Pressable,
  SectionList,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import { ThemeContext } from "../theme-context";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MaterialIcons from "@react-native-vector-icons/material-icons/static";
import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons/static";
import {
  ConfirmationModal,
  ListRow,
  ListRowSeparator,
  PbmButton,
  ScrollToTop,
  Text,
} from "../components";
import { flagGroups } from "../utils/flags";
import flagImages, { getFlagWidth } from "../utils/flagImages";
import { alertWriteFailed } from "../utils/alertWriteFailed";
import { postData } from "../config/request";

const FindFlag = ({ navigation, route, user }) => {
  const { theme } = useContext(ThemeContext);
  const s = getStyles(theme);
  const insets = useSafeAreaInsets();
  const { userId } = route.params;

  const [query, setQuery] = useState("");
  const [pendingFlag, setPendingFlag] = useState(null);
  const [saving, setSaving] = useState(false);
  const [showScrollToTop, setShowScrollToTop] = useState(false);
  const listRef = useRef(null);

  const normalize = (str) =>
    str
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .replace(/[^\w\s]/g, "")
      .toLowerCase()
      .trim();

  const sections = flagGroups
    .map((group) => ({
      ...group,
      data: query
        ? group.data.filter((f) => normalize(f.name).includes(normalize(query)))
        : group.data,
    }))
    .filter((group) => group.data.length > 0);

  const handleSearch = (text) => setQuery(text);

  const handleScroll = (event) => {
    setShowScrollToTop(event.nativeEvent.contentOffset.y > 150);
  };

  const scrollToTop = () => {
    setShowScrollToTop(false);
    listRef.current?.getScrollResponder()?.scrollTo({ y: 0, animated: false });
  };

  const selectFlag = (flag) => {
    Keyboard.dismiss();
    setPendingFlag(flag);
  };

  const confirmFlag = async () => {
    setSaving(true);
    try {
      await postData(`/users/${userId}/update_user_flag.json`, {
        user_email: user.email,
        user_token: user.authentication_token,
        flag: pendingFlag.code,
      });
      navigation.goBack();
    } catch (err) {
      alertWriteFailed("Couldn't update flag", err);
      setSaving(false);
      setPendingFlag(null);
    }
  };

  const renderNoneRow = () => (
    <ListRow
      title="None"
      onPress={() => selectFlag({ name: "None", code: null })}
      left={<View style={[s.rowFlag, s.rowFlagPlaceholder]} />}
    />
  );

  const renderRow = ({ item }) => (
    <ListRow
      title={item.name}
      onPress={() => selectFlag(item)}
      left={
        <Image
          source={flagImages[item.code]}
          style={s.rowFlag}
          contentFit="cover"
        />
      }
    />
  );

  const renderSectionHeader = ({ section }) => (
    <View style={s.sectionHeader}>
      <Text style={[s.sectionHeaderText, s.bold]}>{section.title}</Text>
    </View>
  );

  const keyboardDismissProp =
    Platform.OS === "ios"
      ? { keyboardDismissMode: "on-drag" }
      : { onScrollBeginDrag: Keyboard.dismiss };

  return (
    <>
      <ConfirmationModal
        visible={!!pendingFlag}
        closeModal={() => setPendingFlag(null)}
        loading={saving}
        title="User Flag"
      >
        {pendingFlag && (
          <>
            {pendingFlag.code && (
              <Image
                source={flagImages[pendingFlag.code]}
                style={[
                  s.confirmFlag,
                  { width: getFlagWidth(pendingFlag.code, 40) },
                ]}
              />
            )}
            <Text style={[s.confirmName, s.bold]}>
              {pendingFlag.code ? pendingFlag.name : "No flag at this time"}
            </Text>
            <PbmButton
              title={pendingFlag.code ? "Select this flag" : "No flag"}
              onPress={confirmFlag}
            />
          </>
        )}
      </ConfirmationModal>
      <View style={s.searchRow}>
        <View style={s.inputContainer}>
          <MaterialIcons
            name="search"
            size={25}
            color={theme.indigo4}
            style={{ marginLeft: 10, marginRight: 0 }}
          />
          <TextInput
            placeholder="Filter flags..."
            placeholderTextColor={theme.placeholder}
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
      <SectionList
        {...keyboardDismissProp}
        ref={listRef}
        onScroll={handleScroll}
        sections={sections}
        renderItem={renderRow}
        ItemSeparatorComponent={ListRowSeparator}
        renderSectionHeader={renderSectionHeader}
        keyExtractor={(item) => item.code}
        ListHeaderComponent={query.length === 0 ? renderNoneRow : null}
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
    bold: {
      fontFamily: "Nunito",
      fontWeight: "700",
    },
    searchRow: {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      marginVertical: 10,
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
    sectionHeader: {
      backgroundColor: theme.base3,
      paddingVertical: 4,
      paddingHorizontal: 16,
    },
    sectionHeaderText: {
      fontSize: 12,
      color: theme.text3,
      textTransform: "uppercase",
    },
    rowFlag: {
      width: 30,
      height: 22,
      marginRight: 12,
      borderRadius: 3,
    },
    rowFlagPlaceholder: {
      backgroundColor: theme.base3,
    },
    confirmFlag: {
      height: 40,
      alignSelf: "center",
      borderRadius: 5,
      marginTop: 10,
      marginBottom: 8,
    },
    confirmName: {
      fontSize: 18,
      color: theme.text,
      textAlign: "center",
      marginBottom: 16,
      paddingHorizontal: 20,
    },
  });

FindFlag.propTypes = {
  navigation: PropTypes.object,
  route: PropTypes.object,
  user: PropTypes.object,
};

const mapStateToProps = ({ user }) => ({ user });
export default connect(mapStateToProps)(FindFlag);
