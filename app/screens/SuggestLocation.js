import React, { useState, useEffect, useMemo, useRef, useContext } from "react";
import PropTypes from "prop-types";
import { connect, useDispatch } from "react-redux";
import {
  ActivityIndicator,
  Modal,
  PixelRatio,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import {
  KeyboardAwareScrollView,
  KeyboardToolbar,
} from "react-native-keyboard-controller";
import { ThemeContext } from "../theme-context";
import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons/static";
import {
  CharacterCounter,
  ConfirmationModal,
  DropDownButton,
  NotLoggedIn,
  OptionPickerButton,
  PbmButton,
  WarningButton,
  Text,
} from "../components";
import {
  clearSelectedState,
  removeMachineFromList,
  setSelectedLocationType,
  setSelectedOperator,
  suggestLocation,
  resetSuggestLocation,
} from "../actions";
import { getData } from "../config/request";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GooglePlacesAutocomplete } from "react-native-google-places-autocomplete";
import {
  cityFrom,
  movedFromPickedPlace,
  streetFrom,
} from "../utils/googleAddress";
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

// Google Places session token: groups autocomplete requests and the following
// details request into one billed session. Only needs to be unique, not secure.
const newPlacesSessionToken = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 12);

const PLACES_DETAILS_FIELDS = [
  "name",
  "place_id",
  "website",
  "address_components",
  "formatted_address",
  "formatted_phone_number",
  "international_phone_number",
].join(",");

function SuggestLocation({ navigation, location, ...props }) {
  const dispatch = useDispatch();
  const autoCompleteRef = useRef();
  const [locationName, setLocationName] = useState("");
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [zip, setZip] = useState("");
  const [pickedPlace, setPickedPlace] = useState(null);
  const placeId =
    pickedPlace && !movedFromPickedPlace(pickedPlace, street, city)
      ? pickedPlace.placeId
      : "";
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [description, setDescription] = useState("");
  const [allAges, setAllAges] = useState(null);
  const [paymentType, setPaymentType] = useState(null);
  const [showSuggestLocationModal, setShowSuggestLocationModal] =
    useState(false);
  const [showThanksModal, setShowThanksModal] = useState(false);
  const [countryName, setCountryName] = useState("United States");
  const [countryCode, setCountryCode] = useState("US");
  const [locationAlreadyExists, setLocationAlreadyExists] = useState(false);
  const [isCheckingLocation, setIsCheckingLocation] = useState(false);
  const { theme } = useContext(ThemeContext);
  const { width: deviceWidth } = useWindowDimensions();
  const s = getStyles(theme, deviceWidth);
  const insets = useSafeAreaInsets();
  const machineNameMargin =
    Platform.OS === "android"
      ? insets.top - (PixelRatio.getFontScale() - 1) * 10 + 6
      : insets.top - (PixelRatio.getFontScale() - 1) * 10 + 1;

  const confirmSuggestLocationDetails = () => {
    const locationDetails = {
      locationName,
      street,
      city,
      state,
      zip,
      country: countryCode,
      phone,
      website,
      description,
      placeId,
      allAges,
      paymentType,
    };
    dispatch(suggestLocation(locationDetails));
  };

  const getDisplayText = (machine) => (
    <Text style={{ fontSize: 16 }}>
      <Text style={s.bold}>{machine.name}</Text>
      <Text>{` (${machine.manufacturer}, ${machine.year})`}</Text>
    </Text>
  );

  const { navigate } = navigation;
  const { loggedIn, email, authentication_token } = props.user;
  const [placesSessionToken, setPlacesSessionToken] = useState(
    newPlacesSessionToken,
  );
  // Must be referentially stable: the library rebuilds its debounced request
  // function whenever `query` changes, which would defeat the debounce
  const placesQuery = useMemo(
    () => ({
      language: "en",
      sessiontoken: placesSessionToken,
    }),
    [placesSessionToken],
  );
  const { locationTypes } = props.locations;
  const { operators } = props.operators;

  const {
    isSuggestingLocation,
    locationSuggested,
    suggestLocationError,
    machineList = [],
    operator,
    locationType,
  } = location;

  const locationTypeObj =
    locationTypes.find((type) => type.id === locationType) || {};
  const { name: locationTypeName = "Select location type" } = locationTypeObj;

  const operatorObj = operators.find((op) => op.id === operator) || {};
  const { name: operatorName = "Select operator" } = operatorObj;

  useEffect(() => {
    dispatch(clearSelectedState());
    return () => dispatch(clearSelectedState());
  }, []);

  useEffect(() => {
    if (!locationSuggested) return;
    setShowSuggestLocationModal(false);
    if (Platform.OS !== "ios") setShowThanksModal(true);
  }, [locationSuggested]);

  const closeThanksModal = () => {
    setShowThanksModal(false);
    dispatch(resetSuggestLocation());
    navigation.navigate("MapTab");
  };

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

  const goToFindCountry = () => {
    navigation.navigate("FindCountry", {
      type: "search",
      onGoBackId: registerCallback(({ countryName, countryCode }) => {
        setCountryName(countryName);
        setCountryCode(countryCode);
      }),
    });
  };

  const setLocation = (details) => {
    setWebsite(details.website);
    setLocationName(details.name);
    autoCompleteRef.current.setAddressText(details.name);
    const countryList = [
      "AT",
      "BE",
      "DE",
      "EE",
      "GB",
      "FI",
      "FR",
      "HK",
      "HR",
      "HU",
      "NL",
      "NO",
      "PL",
      "PT",
      "NZ",
      "RO",
      "SI",
      "SE",
    ];
    const addressComponents = details.address_components;
    const componentsMapLong = {};
    const componentsMapShort = {};

    addressComponents.forEach((component) => {
      component.types.forEach((type) => {
        componentsMapLong[type] = component.long_name;
        componentsMapShort[type] = component.short_name;
      });
    });

    const streetNumber = componentsMapLong["street_number"];
    const newStreet = streetFrom(details.formatted_address, streetNumber);
    const newCity = cityFrom(componentsMapLong, componentsMapShort["country"]);
    setStreet(newStreet);
    setCity(newCity);
    setPickedPlace({
      placeId: details.place_id,
      street: newStreet,
      city: newCity,
      streetNumber,
    });
    setZip(componentsMapLong["postal_code"] || "");

    if (countryList.includes(componentsMapShort["country"])) {
      setState(null);
    } else {
      setState(componentsMapShort["administrative_area_level_1"] || "");
    }

    setCountryCode(componentsMapShort["country"]);
    setCountryName(componentsMapLong["country"]);

    if (
      componentsMapShort["country"] == "US" &&
      details.formatted_phone_number
    ) {
      setPhone(details.formatted_phone_number);
    } else if (
      componentsMapShort["country"] != "US" &&
      details.international_phone_number
    ) {
      setPhone(details.international_phone_number);
    }
  };

  const descriptionTooLong = isTooLong(description, MAX_LOCATION_DESCRIPTION);
  const websiteTooLong = isTooLong(website, MAX_LOCATION_FIELD);
  const missingRequired =
    machineList.length === 0 ||
    locationName?.length === 0 ||
    street.length === 0;
  const hasLocationType = typeof locationType === "number" && locationType > -1;
  const missingRecommended = !allAges || !paymentType || !hasLocationType;

  const reviewSubmission = async () => {
    dispatch(resetSuggestLocation());
    // Set location name in case the user has typed something that didn't
    // resolve to a location via autocomplete selection
    setLocationName(autoCompleteRef.current.getAddressText());
    if (placeId) {
      setIsCheckingLocation(true);
      try {
        const data = await getData(`/locations.json?place_id=${placeId}`, {
          timeout: 8000,
        });
        setLocationAlreadyExists(!!data?.locations);
      } catch {
        setLocationAlreadyExists(false);
      }
      setIsCheckingLocation(false);
    } else {
      setLocationAlreadyExists(false);
    }
    setShowSuggestLocationModal(true);
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.base1 }}>
      {!loggedIn ? (
        <NotLoggedIn
          text={"You must be logged in to submit a location. Thank you!"}
          onPress={() => navigation.navigate("Login")}
        />
      ) : (
        <>
          <Modal
            animationType="slide"
            transparent={true}
            statusBarTranslucent={true}
            navigationBarTranslucent={true}
            visible={showSuggestLocationModal}
            onRequestClose={() => {
              if (!isSuggestingLocation) setShowSuggestLocationModal(false);
            }}
            onDismiss={() => {
              if (locationSuggested) setShowThanksModal(true);
            }}
          >
            <View style={{ flex: 1, backgroundColor: theme.base1 }}>
              <ScrollView
                contentContainerStyle={{
                  backgroundColor: theme.base1,
                  paddingBottom: 30,
                  paddingTop: machineNameMargin,
                }}
              >
                <View
                  style={[
                    s.pageTitle,
                    !missingRequired &&
                      !missingRecommended &&
                      s.pageTitleNeutral,
                  ]}
                >
                  {missingRequired ? (
                    <Text style={[s.pageTitleText, s.italic, s.error]}>
                      Please fill in required fields
                    </Text>
                  ) : (
                    <Text style={[s.pageTitleText, s.italic, s.recommended]}>
                      {missingRecommended
                        ? "Please fill in missing fields, if known"
                        : "Please review your submission"}
                    </Text>
                  )}
                </View>
                {locationAlreadyExists && (
                  <View style={s.warningContainer}>
                    <Text style={s.warningText}>
                      {`This location seems to already be on the map. Did you search first? Are you sure you want to submit it?`}
                    </Text>
                  </View>
                )}
                <View style={s.previewContainer}>
                  <Text style={[s.previewTitle, s.bold]}>Location Name</Text>
                  {locationName?.length === 0 ? (
                    <Text style={[s.error, s.italic, s.preview]}>
                      Include a location name
                    </Text>
                  ) : (
                    <Text style={s.preview}>{locationName}</Text>
                  )}
                </View>
                <View style={s.previewContainer}>
                  <Text style={[s.previewTitle, s.bold]}>Street</Text>
                  {street?.length === 0 ? (
                    <Text style={[s.error, s.italic, s.preview]}>
                      {`We can't map a place without an address`}
                    </Text>
                  ) : (
                    <Text style={s.preview}>{street}</Text>
                  )}
                </View>
                <View style={s.previewContainer}>
                  <Text style={[s.previewTitle, s.bold]}>City</Text>
                  <Text style={s.preview}>{city}</Text>
                </View>
                <View style={s.previewContainer}>
                  <Text style={[s.previewTitle, s.bold]}>State</Text>
                  <Text style={s.preview}>{state}</Text>
                </View>
                <View style={s.previewContainer}>
                  <Text style={[s.previewTitle, s.bold]}>Zip</Text>
                  <Text style={s.preview}>{zip}</Text>
                </View>
                <View style={s.previewContainer}>
                  <Text style={[s.previewTitle, s.bold]}>Country</Text>
                  <Text style={s.preview}>{countryName}</Text>
                </View>
                <View style={s.previewContainer}>
                  <Text style={[s.previewTitle, s.bold]}>Phone</Text>
                  <Text style={s.preview}>{phone}</Text>
                </View>
                <View style={s.previewContainer}>
                  <Text style={[s.previewTitle, s.bold]}>Website</Text>
                  <Text style={s.preview}>{website}</Text>
                </View>
                <View style={s.previewContainer}>
                  <Text style={[s.previewTitle, s.bold]}>Location Notes</Text>
                  <Text style={s.preview}>{description}</Text>
                </View>
                <View style={s.previewContainer}>
                  <Text style={[s.previewTitle, s.bold]}>All Ages</Text>
                  {allAges ? (
                    <Text style={s.preview}>
                      {
                        ALL_AGES_OPTIONS.find(
                          (option) => option.value === allAges,
                        )?.label
                      }
                    </Text>
                  ) : (
                    <Text style={[s.recommended, s.italic, s.preview]}>
                      {`None selected. We'll assume this means NO. Please add if known, and to speed up approval.`}
                    </Text>
                  )}
                  {allAges === ALL_AGES_NO && (
                    <Text style={[s.preview, s.noValueNote, s.italic]}>
                      {`Note: this selection is used for data management, but will not be displayed in the location details.`}
                    </Text>
                  )}
                </View>
                <View style={s.previewContainer}>
                  <Text style={[s.previewTitle, s.bold]}>Free Play</Text>
                  {paymentType ? (
                    <Text style={s.preview}>
                      {
                        PAYMENT_TYPE_OPTIONS.find(
                          (option) => option.value === paymentType,
                        )?.label
                      }
                    </Text>
                  ) : (
                    <Text style={[s.recommended, s.italic, s.preview]}>
                      {`None selected. We'll assume this means NO. Please add if known, and to speed up approval.`}
                    </Text>
                  )}
                  {paymentType === PAYMENT_TYPE_NO && (
                    <Text style={[s.preview, s.noValueNote, s.italic]}>
                      {`Note: this selection is used for data management, but will not be displayed in the location details.`}
                    </Text>
                  )}
                </View>
                <View style={s.previewContainer}>
                  <Text style={[s.previewTitle, s.bold]}>Location Type</Text>
                  {hasLocationType ? (
                    <Text style={s.preview}>
                      {
                        locationTypes.find((type) => type.id === locationType)
                          ?.name
                      }
                    </Text>
                  ) : (
                    <Text style={[s.recommended, s.italic, s.preview]}>
                      {`None selected. Please add if known, and to speed up approval.`}
                    </Text>
                  )}
                </View>
                <View style={s.previewContainer}>
                  <Text style={[s.previewTitle, s.bold]}>Operator</Text>
                  <Text style={s.preview}>
                    {typeof operator === "number" && operator > -1
                      ? operators
                          .filter((op) => op.id === operator)
                          .map((op) => op.name)
                      : "None selected"}
                  </Text>
                </View>
                <View style={s.previewContainer}>
                  <Text style={[s.previewTitle, s.bold]}>Machine List</Text>
                  {machineList.length === 0 ? (
                    <Text style={[s.error, s.italic, s.preview]}>
                      Include at least one machine
                    </Text>
                  ) : (
                    <View style={s.preview}>
                      {machineList.map((m) => (
                        <Text style={s.previewMachine} key={m.name}>
                          {m.name} ({m.manufacturer}, {m.year})
                        </Text>
                      ))}
                    </View>
                  )}
                </View>
                <View style={s.machineVersionContainer}>
                  <Text
                    style={{
                      paddingHorizontal: 15,
                      paddingVertical: 10,
                      color: theme.purple2,
                    }}
                  >
                    {`Unsure what "model" the machine is (e.g., Pro, Premium, LE, etc.)? The safest assumption is Pro (the baseline model).`}
                  </Text>
                </View>
                {!!suggestLocationError && (
                  <View style={s.warningContainer}>
                    <Text style={s.warningText}>
                      {`Something went wrong submitting this location. Please try again.\n\n${suggestLocationError}`}
                    </Text>
                  </View>
                )}
                <PbmButton
                  title={
                    isSuggestingLocation
                      ? "Submitting..."
                      : "Submit New Location"
                  }
                  onPress={() => confirmSuggestLocationDetails()}
                  leftIcon={
                    isSuggestingLocation ? (
                      <ActivityIndicator
                        color={theme.pink1}
                        style={{ marginRight: 8 }}
                      />
                    ) : null
                  }
                  disabled={isSuggestingLocation || missingRequired}
                />
                <WarningButton
                  title={"Go Back"}
                  onPress={() => setShowSuggestLocationModal(false)}
                  disabled={isSuggestingLocation}
                />
              </ScrollView>
            </View>
          </Modal>
          <ConfirmationModal
            visible={showThanksModal}
            closeModal={closeThanksModal}
            title="Location Submitted"
          >
            <Text style={[s.thanksText, s.bold]}>
              {`Thanks for submitting that location!`}
            </Text>
            <Text style={[s.thanksText, s.thanksSubtext, s.regular]}>
              {`Review can take 0-7 days. Do not re-submit or remind us (unless it's opening day).`}
            </Text>
          </ConfirmationModal>
          <KeyboardAwareScrollView
            contentContainerStyle={{
              backgroundColor: theme.base1,
              paddingBottom: insets.bottom,
            }}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={[{ marginTop: 10 }, s.text]}>
              {`Only submit `}
              <Text
                style={[s.text, s.bold, s.pinkText]}
              >{`NEW locations`}</Text>
              {` (check first).`}
            </Text>
            <Text style={[{ marginTop: 10 }, s.text]}>
              <Text style={[s.text, s.bold]}>{`Do not`}</Text>
              {` submit your home (even short-term rentals).`}
            </Text>
            <Text style={[{ marginTop: 10 }, s.text]}>
              <Text style={[s.text, s.bold]}>{`Do not`}</Text>
              {` submit the same location `}
              <Text
                style={[s.text, s.bold, s.pinkText]}
              >{`multiple times`}</Text>
              {`. Review takes 0 - 7 days.`}
            </Text>
            <Text style={[{ marginTop: 10 }, s.text]}>
              {`New business that isn't open yet? We don't add until it's open - `}
              <Text
                style={[s.text, s.bold, { textTransform: "uppercase" }]}
              >{`tell us the opening date`}</Text>
              {`.`}
            </Text>
            <Text style={[s.title, s.bold]}>Location Name</Text>
            <GooglePlacesAutocomplete
              ref={autoCompleteRef}
              predefinedPlaces={[]}
              keyboardShouldPersistTaps="always"
              timeout={20000}
              keepResultsAfterBlur={true}
              minLength={2}
              placeholder="ex. Giovanni's Pizza"
              textInputProps={{
                maxLength: MAX_LOCATION_FIELD,
                placeholderTextColor: theme.placeholder,
                style: [
                  {
                    width: deviceWidth - 40,
                  },
                  s.regular,
                  s.textInput,
                  s.radius10,
                ],
              }}
              onPress={(data, details = null) => {
                setLocation(details);
                // The details request ends the session; start a fresh one
                setPlacesSessionToken(newPlacesSessionToken());
              }}
              fetchDetails
              debounce={300}
              requestUrl={{
                url: `${global.API_URL}/places`,
                useOnPlatform: "all",
                headers: {
                  "X-User-Email": email,
                  "X-User-Token": authentication_token,
                  "X-Api-Token": process.env.EXPO_PUBLIC_PBM_API_TOKEN,
                },
              }}
              query={placesQuery}
              GooglePlacesDetailsQuery={{
                sessiontoken: placesSessionToken,
                fields: PLACES_DETAILS_FIELDS,
              }}
              styles={{
                row: {
                  width: deviceWidth,
                  overflow: "hidden",
                },
                description: {
                  fontFamily: "Nunito",
                  fontWeight: "400",
                },
              }}
              disableScroll
            />
            <Text style={[s.title, s.bold]}>Street</Text>
            <TextInput
              style={[s.textInput, s.regular, s.radius10]}
              underlineColorAndroid="transparent"
              onChangeText={(street) => setStreet(street)}
              returnKeyType="done"
              placeholder={"ex. 1187 Coast Village Road"}
              placeholderTextColor={theme.placeholder}
              textContentType="streetAddressLine1"
              autoCapitalize="words"
              value={street}
              maxLength={MAX_LOCATION_FIELD}
            />
            <Text style={[s.title, s.bold]}>City</Text>
            <TextInput
              style={[s.textInput, s.regular, s.radius10]}
              underlineColorAndroid="transparent"
              onChangeText={(city) => setCity(city)}
              returnKeyType="done"
              placeholder={"ex. Montecito"}
              placeholderTextColor={theme.placeholder}
              textContentType="addressCity"
              autoCapitalize="words"
              value={city}
              maxLength={MAX_LOCATION_FIELD}
            />
            <Text style={[s.title, s.bold]}>State</Text>
            <TextInput
              style={[s.textInput, s.regular, s.radius10]}
              underlineColorAndroid="transparent"
              onChangeText={(state) => setState(state)}
              returnKeyType="done"
              placeholder={"ex. CA"}
              placeholderTextColor={theme.placeholder}
              textContentType="addressState"
              autoCapitalize="characters"
              value={state}
              maxLength={MAX_LOCATION_FIELD}
            />
            <Text style={[s.title, s.bold]}>Zip Code</Text>
            <TextInput
              style={[s.textInput, s.regular, s.radius10]}
              underlineColorAndroid="transparent"
              onChangeText={(zip) => setZip(zip)}
              returnKeyType="done"
              placeholder={"ex. 93108"}
              placeholderTextColor={theme.placeholder}
              textContentType="postalCode"
              value={zip}
              maxLength={MAX_LOCATION_FIELD}
            />
            <Text style={[s.title, s.bold]}>Country</Text>
            <DropDownButton
              title={countryName}
              onPress={() => goToFindCountry()}
            />
            <Text style={[s.title, s.bold]}>Phone</Text>
            <TextInput
              style={[s.textInput, s.regular, s.radius10]}
              underlineColorAndroid="transparent"
              onChangeText={(phone) => setPhone(phone)}
              returnKeyType="done"
              placeholder={"(805) xxx-xxxx"}
              placeholderTextColor={theme.placeholder}
              textContentType="telephoneNumber"
              autoCapitalize="none"
              value={phone}
              maxLength={MAX_LOCATION_FIELD}
            />
            <Text style={[s.title, s.bold]}>Website</Text>
            <TextInput
              style={[s.textInput, s.regular, s.radius10]}
              underlineColorAndroid="transparent"
              onChangeText={(website) => setWebsite(website)}
              returnKeyType="done"
              placeholder={"https://..."}
              placeholderTextColor={theme.placeholder}
              textContentType="URL"
              autoCapitalize="none"
              value={website}
            />
            <CharacterCounter
              text={website}
              limit={MAX_LOCATION_FIELD}
              onlyNearLimit
            />
            <Text style={[s.title, s.bold]}>Location Notes</Text>
            <TextInput
              multiline={true}
              style={[
                { padding: 5, minHeight: 120 },
                s.textInput,
                s.regular,
                s.radius10,
              ]}
              onChangeText={(description) => setDescription(description)}
              underlineColorAndroid="transparent"
              placeholder={
                "OPENING DATE; hours; what type of payment system(s) they use (door fee, cash, cards); accessibility issues"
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
              onPress={() => goToFindOperator()}
            />
            <Text style={[s.title, s.bold]}>Machines</Text>
            <DropDownButton
              title={"Select machines"}
              onPress={() =>
                navigate("FindMachine", {
                  multiSelect: true,
                  showDone: machineList.length > 0,
                  simpleSort: true,
                })
              }
              rightIcon={
                <MaterialCommunityIcons name="plus" style={s.plusButton} />
              }
            />
            {machineList.length > 0 ? (
              <View style={s.machineContainer}>
                {machineList.map((machine) => (
                  <View key={machine.id} style={s.listContainerStyle}>
                    <Pressable
                      style={{ paddingRight: 10 }}
                      onPress={() => dispatch(removeMachineFromList(machine))}
                    >
                      <MaterialCommunityIcons
                        name="close-circle"
                        color={theme.indigo4}
                        size={15}
                      />
                    </Pressable>
                    <Text>{getDisplayText(machine)}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            <PbmButton
              title={
                websiteTooLong
                  ? "Website Too Long"
                  : descriptionTooLong
                    ? "Location Notes Too Long"
                    : isCheckingLocation
                      ? "Checking..."
                      : "Review Submission"
              }
              onPress={reviewSubmission}
              leftIcon={
                isCheckingLocation ? (
                  <ActivityIndicator
                    color={theme.pink1}
                    style={{ marginRight: 8 }}
                  />
                ) : null
              }
              disabled={
                isCheckingLocation || websiteTooLong || descriptionTooLong
              }
              margin={{ marginVertical: 30, marginHorizontal: 30 }}
            />
          </KeyboardAwareScrollView>
        </>
      )}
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
    bold: {
      fontFamily: "Nunito",
      fontWeight: "700",
    },
    text: {
      fontSize: 15,
      marginVertical: 5,
      marginLeft: 15,
      marginRight: 15,
    },
    pinkText: {
      color: theme.pink1,
    },
    title: {
      textAlign: "center",
      marginBottom: 5,
      marginTop: 10,
      fontSize: 16,
      color: theme.text2,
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
      width: 80,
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
    previewMachine: {
      alignSelf: "stretch",
      textAlign: "left",
    },
    pageTitle: {
      paddingVertical: 10,
      backgroundColor: theme.pink2,
    },
    pageTitleText: {
      textAlign: "center",
      fontSize: 18,
    },
    pageTitleNeutral: {
      backgroundColor: theme.base3,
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
    thanksText: {
      textAlign: "center",
      fontSize: 18,
      paddingHorizontal: 20,
    },
    thanksSubtext: {
      fontSize: 15,
      marginTop: 10,
      color: theme.text3,
    },
    error: {
      color: theme.red2,
    },
    recommended: {
      color: theme.purple2,
    },
    plusButton: {
      color: theme.red2,
      fontSize: 24,
      marginLeft: 5,
    },
    listContainerStyle: {
      backgroundColor: "transparent",
      display: "flex",
      flexDirection: "row",
      width: "100%",
      marginVertical: 5,
      marginHorizontal: 10,
      alignItems: "center",
      paddingLeft: 5,
    },
    machineContainer: {
      paddingVertical: 5,
      marginTop: 20,
      marginHorizontal: 20,
      borderRadius: 25,
      backgroundColor: theme.white,
      borderColor: theme.theme == "dark" ? theme.base4 : theme.indigo4,
      borderWidth: 1,
    },
    machineVersionContainer: {
      marginHorizontal: 20,
      backgroundColor: theme.white,
      borderRadius: 15,
    },
    warningContainer: {
      marginHorizontal: 20,
      marginTop: 10,
      backgroundColor: theme.white,
      borderRadius: 15,
      borderColor: theme.red2,
      borderWidth: 1,
    },
    warningText: {
      paddingHorizontal: 15,
      paddingVertical: 10,
      color: theme.red2,
      textAlign: "center",
    },
  });

SuggestLocation.propTypes = {
  locations: PropTypes.object,
  operators: PropTypes.object,
  user: PropTypes.object,
  navigation: PropTypes.object,
  location: PropTypes.object,
  removeMachineFromList: PropTypes.func,
};

const mapStateToProps = ({ location, locations, operators, user }) => ({
  location,
  locations,
  operators,
  user,
});
export default connect(mapStateToProps)(SuggestLocation);
