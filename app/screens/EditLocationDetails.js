import React, { useContext, useEffect, useState } from "react";
import { connect, useDispatch } from "react-redux";
import {
  Modal,
  PixelRatio,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { ThemeContext } from "../theme-context";
import {
  KeyboardAwareScrollView,
  KeyboardToolbar,
} from "react-native-keyboard-controller";
import {
  ActivityIndicator,
  CharacterCounter,
  DropDownButton,
  OptionPickerButton,
  PbmButton,
  Text,
  WarningButton,
} from "../components";
import {
  clearSelectedState,
  setSelectedOperator,
  setSelectedLocationType,
  updateLocationDetails,
} from "../actions";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { registerCallback } from "../utils/navigationCallbacks";
import {
  ALL_AGES_NO,
  ALL_AGES_OPTIONS,
  PAYMENT_TYPE_NO,
  PAYMENT_TYPE_OPTIONS,
} from "../utils/constants";
import {
  MAX_LOCATION_DESCRIPTION,
  MAX_LOCATION_FIELD,
  isTooLong,
} from "../utils/textLimits";

function EditLocationDetails({ navigation, ...props }) {
  const dispatch = useDispatch();
  const confirmEditLocationDetails = () => {
    dispatch(
      updateLocationDetails(
        navigation.goBack,
        phone,
        website,
        description,
        allAges,
        paymentType,
      ),
    );
  };

  const [phone, setPhone] = useState(props.location.location.phone);
  const [website, setWebsite] = useState(props.location.location.website);
  const [description, setDescription] = useState(
    props.location.location.description,
  );
  const [allAges, setAllAges] = useState(
    props.location.location.all_ages || null,
  );
  const [paymentType, setPaymentType] = useState(
    props.location.location.payment_type || null,
  );

  const { locationType, operator, location, updatingLocationDetails } =
    props.location;
  const { name, location_type_id, operator_id } = location;
  // The server accepts an old description over the limit if it's unchanged
  const descriptionTooLong =
    description !== location.description &&
    isTooLong(description, MAX_LOCATION_DESCRIPTION);
  const websiteTooLong =
    website !== location.website && isTooLong(website, MAX_LOCATION_FIELD);

  const { locationTypes } = props.locations;
  const { operators } = props.operators;
  const { theme } = useContext(ThemeContext);
  const { width: deviceWidth } = useWindowDimensions();
  const s = getStyles(theme, deviceWidth);
  const insets = useSafeAreaInsets();
  const machineNameMargin =
    Platform.OS === "android"
      ? insets.top - (PixelRatio.getFontScale() - 1) * 10 + 6
      : insets.top - (PixelRatio.getFontScale() - 1) * 10 + 1;
  const locationTypeId = locationType ? locationType : location_type_id;
  const operatorId = operator ? operator : operator_id;

  const locationTypeObj =
    locationTypes.find((type) => type.id === locationTypeId) || {};
  const {
    name: locationTypeName = locationTypeId === -1
      ? "N/A"
      : "Select location type",
  } = locationTypeObj;

  const operatorObj = operators.find((op) => op.id === operatorId) || {};
  const { name: operatorName = operator === -1 ? "N/A" : "Select operator" } =
    operatorObj;

  const [showEditLocationDetailsModal, setShowEditLocationDetailsModal] =
    useState(false);

  useEffect(() => {
    navigation.setOptions({ title: name });
    return () => dispatch(clearSelectedState());
  }, []);

  const goToFindLocationType = () => {
    navigation.navigate("FindLocationType", {
      optionNA: true,
      onGoBackId: registerCallback((id) =>
        dispatch(setSelectedLocationType(id)),
      ),
    });
  };

  const goToFindOperator = () => {
    navigation.navigate("FindOperator", {
      optionNA: true,
      onGoBackId: registerCallback((id) => dispatch(setSelectedOperator(id))),
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.base1 }}>
      <KeyboardAwareScrollView
        contentContainerStyle={{
          flexGrow: 1,
          backgroundColor: theme.base1,
          paddingBottom: 30,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <Modal
          animationType="slide"
          transparent={false}
          statusBarTranslucent={true}
          navigationBarTranslucent={true}
          visible={showEditLocationDetailsModal}
          onRequestClose={() => {}}
        >
          <View style={{ flex: 1, backgroundColor: theme.base1 }}>
            <ScrollView
              contentContainerStyle={{
                backgroundColor: theme.base1,
                paddingBottom: 30,
                paddingTop: machineNameMargin,
              }}
              keyboardShouldPersistTaps="handled"
            >
              <View style={s.pageTitle}>
                <Text style={[s.pageTitleText, s.italic]}>
                  Please review your edits
                </Text>
              </View>
              <View style={s.previewContainer}>
                <Text style={[s.previewTitle, s.bold]}>Phone</Text>
                <Text style={[s.preview, s.regular]}>{phone}</Text>
              </View>
              <View style={s.previewContainer}>
                <Text style={[s.previewTitle, s.bold]}>Website</Text>
                <Text style={[s.preview, s.regular]}>{website}</Text>
              </View>
              <View style={s.previewContainer}>
                <Text style={[s.previewTitle, s.bold]}>Location Notes</Text>
                <Text style={[s.preview, s.regular]}>{description}</Text>
              </View>
              <View style={s.previewContainer}>
                <Text style={[s.previewTitle, s.bold]}>All Ages</Text>
                <Text style={[s.preview, s.regular]}>
                  {ALL_AGES_OPTIONS.find((option) => option.value === allAges)
                    ?.label || "None Selected"}
                </Text>
                {allAges === ALL_AGES_NO && (
                  <Text style={[s.preview, s.italic, s.noValueNote]}>
                    Note: this selection is used for data management, but will
                    not be displayed in the location details.
                  </Text>
                )}
              </View>
              <View style={s.previewContainer}>
                <Text style={[s.previewTitle, s.bold]}>Free Play</Text>
                <Text style={[s.preview, s.regular]}>
                  {PAYMENT_TYPE_OPTIONS.find(
                    (option) => option.value === paymentType,
                  )?.label || "None Selected"}
                </Text>
                {paymentType === PAYMENT_TYPE_NO && (
                  <Text style={[s.preview, s.italic, s.noValueNote]}>
                    Note: this selection is used for data management, but will
                    not be displayed in the location details.
                  </Text>
                )}
              </View>
              <View style={s.previewContainer}>
                <Text style={[s.previewTitle, s.bold]}>Location Type</Text>
                <Text style={[s.preview, s.regular]}>
                  {typeof locationTypeId === "number" && locationTypeId > -1
                    ? locationTypes
                        .filter((type) => type.id === locationTypeId)
                        .map((type) => type.name)
                    : "None Selected"}
                </Text>
              </View>
              <View style={s.previewContainer}>
                <Text style={[s.previewTitle, s.bold]}>Operator</Text>
                <Text style={[s.preview, s.regular]}>
                  {typeof operatorId === "number" && operatorId > -1
                    ? operators
                        .filter((op) => op.id === operatorId)
                        .map((operator) => operator.name)
                    : "None Selected"}
                </Text>
              </View>
              <PbmButton
                title={
                  updatingLocationDetails
                    ? "Saving..."
                    : "Confirm Location Details"
                }
                onPress={() => confirmEditLocationDetails()}
                disabled={updatingLocationDetails}
              />
              <WarningButton
                title={"Go Back"}
                onPress={() => setShowEditLocationDetailsModal(false)}
                disabled={updatingLocationDetails}
              />
            </ScrollView>
          </View>
        </Modal>
        {updatingLocationDetails ? (
          <ActivityIndicator />
        ) : (
          <View>
            <Text style={[s.subText, s.medium, s.margin8]}>
              Is this location{" "}
              <Text style={[s.pink, s.bold]}>
                closed or are all the machines gone
              </Text>
              ? Simply remove the machines.
            </Text>
            <Text style={[s.subText, s.medium, s.margin8]}>
              {`Does the location have a new name or address? `}
              <Text
                onPress={() =>
                  navigation.navigate("Contact", { locationName: name })
                }
                style={[s.textLink, s.bold]}
              >
                {"Contact us"}
              </Text>
              {` with the details.`}
            </Text>
            <Text style={[s.title, s.bold]}>Phone</Text>
            <TextInput
              style={[s.textInput, s.regular, s.radius10]}
              underlineColorAndroid="transparent"
              onChangeText={(phone) => setPhone(phone)}
              value={phone}
              returnKeyType="done"
              placeholder={"(503) xxx-xxxx"}
              placeholderTextColor={theme.placeholder}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={MAX_LOCATION_FIELD}
            />
            <Text style={[s.title, s.bold]}>Website</Text>
            <TextInput
              style={[s.textInput, s.regular, s.radius10]}
              underlineColorAndroid="transparent"
              onChangeText={(website) => setWebsite(website)}
              value={website}
              returnKeyType="done"
              placeholder={"https://..."}
              placeholderTextColor={theme.placeholder}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <CharacterCounter
              text={website}
              limit={MAX_LOCATION_FIELD}
              onlyNearLimit
            />
            <Text style={[s.title, s.bold]}>Location Notes</Text>
            <TextInput
              multiline={true}
              style={[{ minHeight: 120 }, s.textInput, s.regular, s.radius10]}
              onChangeText={(description) => setDescription(description)}
              value={description}
              underlineColorAndroid="transparent"
              placeholder={
                "Hours; what type of payment system(s) they use (door fee, cash, cards)"
              }
              placeholderTextColor={theme.placeholder}
              textAlignVertical="top"
            />
            <CharacterCounter
              text={description}
              limit={MAX_LOCATION_DESCRIPTION}
            />
            <Text style={[s.title, s.bold]}>All Ages?</Text>
            <OptionPickerButton
              title="All Ages?"
              description="Are kids allowed? If so, choose 'Yes'. Choose 'None Selected' if you're not sure. Note that 'None Selected' will count as no, not all ages."
              options={ALL_AGES_OPTIONS}
              selectedValue={allAges}
              onSelect={setAllAges}
            />
            <Text style={[s.title, s.bold]}>Free Play?</Text>
            <OptionPickerButton
              title="Free Play?"
              description={
                "Free Play means a place with or without an entrance fee and then the games are free to play. Choose 'None Selected' if you're not sure. Note that 'None Selected' will count as no, not free play.\n\nIf some times or some games are not free play, Free Play may still be the best choice (location description should contain details)."
              }
              options={PAYMENT_TYPE_OPTIONS}
              selectedValue={paymentType}
              onSelect={setPaymentType}
            />
            <Text style={[s.title, s.bold]}>Location Type</Text>
            <DropDownButton
              title={locationTypeName}
              onPress={() => goToFindLocationType()}
            />
            <Text style={[s.title, s.bold]}>Operator</Text>
            <DropDownButton
              title={operatorName}
              margin={{ marginBottom: 20, marginHorizontal: 20 }}
              onPress={() => goToFindOperator()}
            />
            <PbmButton
              title={
                websiteTooLong
                  ? "Website Too Long"
                  : descriptionTooLong
                    ? "Location Notes Too Long"
                    : "Review Location Details"
              }
              onPress={() => setShowEditLocationDetailsModal(true)}
              disabled={websiteTooLong || descriptionTooLong}
            />
          </View>
        )}
      </KeyboardAwareScrollView>
      <KeyboardToolbar />
    </View>
  );
}

const getStyles = (theme, deviceWidth) =>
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
    medium: {
      fontFamily: "Nunito",
      fontWeight: "500",
    },
    bold: {
      fontFamily: "Nunito",
      fontWeight: "700",
    },
    previewContainer: {
      flexDirection: "row",
      width: "100%",
      marginVertical: 10,
      alignItems: "center",
      flexWrap: "wrap",
    },
    previewTitle: {
      marginLeft: 25,
      textAlign: "left",
      fontSize: 16,
      width: 80,
      color: theme.purpleLight,
    },
    preview: {
      fontSize: 15,
      marginRight: 25,
      textAlign: "left",
      width: deviceWidth - 130,
    },
    noValueNote: {
      marginLeft: 105,
      fontSize: 13,
      color: theme.text3,
    },
    pageTitle: {
      paddingVertical: 10,
      backgroundColor: theme.base4,
    },
    pageTitleText: {
      textAlign: "center",
      fontSize: 18,
      color: theme.purpleLight,
    },
    title: {
      textAlign: "center",
      marginBottom: 5,
      marginTop: 10,
      fontSize: 16,
    },
    textInput: {
      backgroundColor: theme.white,
      borderColor: theme.theme == "dark" ? theme.base4 : theme.indigo4,
      color: theme.text,
      borderWidth: 1,
      marginHorizontal: 20,
      paddingHorizontal: 10,
      paddingVertical: 8,
      fontSize: 16,
      includeFontPadding: false,
      textAlignVertical: "center",
    },
    radius10: {
      borderRadius: 10,
    },
    subText: {
      marginHorizontal: 30,
      fontSize: 15,
    },
    pink: {
      color: theme.pink1,
    },
    margin8: {
      marginTop: 8,
    },
    textLink: {
      textDecorationLine: "underline",
      color: theme.purpleLight,
    },
  });

const mapStateToProps = ({ locations, location, operators }) => ({
  locations,
  location,
  operators,
});
export default connect(mapStateToProps)(EditLocationDetails);
