import React, { useContext, useState } from "react";
import { connect } from "react-redux";
import PropTypes from "prop-types";
import { StyleSheet, TextInput, View } from "react-native";
import { ThemeContext } from "../theme-context";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import {
  ActivityIndicator,
  CharacterCounter,
  ConfirmationModal,
  PbmButton,
  Text,
} from "../components";
import { submitMessage, clearMessage } from "../actions";
import {
  MAX_CONTACT_MESSAGE,
  buildContactMessage,
  isTooLong,
  textLength,
} from "../utils/textLimits";

const Contact = ({ submitMessage, clearMessage, navigation, user, route }) => {
  const { theme } = useContext(ThemeContext);
  const s = getStyles(theme);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  const submit = () => {
    submitMessage({
      name,
      email,
      message,
      locationName: route.params?.locationName,
    });
  };

  const acknowledgeConfirmation = () => {
    clearMessage();
    navigation.goBack();
  };

  // The location name is sent as part of the message
  const messageLimit =
    MAX_CONTACT_MESSAGE -
    textLength(buildContactMessage("", route.params?.locationName));

  const _disabled = () => {
    if (isTooLong(message, messageLimit)) return true;

    if (user.loggedIn) {
      if (message) return false;
    } else {
      if (name && email && message) return false;
    }

    return true;
  };

  const {
    loggedIn,
    submittingMessage,
    confirmationMessage1,
    confirmationMessage2,
  } = user;

  return (
    <View style={{ flex: 1, paddingHorizontal: 0 }}>
      <ConfirmationModal
        visible={confirmationMessage1.length > 0}
        closeModal={acknowledgeConfirmation}
      >
        <Text style={[s.confirmText, s.font18]}>{confirmationMessage1}</Text>
        <Text style={[s.confirmText, s.notBold, s.regular, { marginTop: 5 }]}>
          {confirmationMessage2}
        </Text>
      </ConfirmationModal>
      {submittingMessage ? (
        <ActivityIndicator />
      ) : (
        <KeyboardAwareScrollView
          style={{ paddingHorizontal: 20 }}
          scrollIndicatorInsets={{ right: 1 }}
          keyboardShouldPersistTaps="handled"
          overScrollMode="always"
        >
          {route.params?.locationName ? (
            <Text style={[s.text, { marginTop: 8 }]}>
              {`You're contacting us about `}
              <Text
                style={[
                  s.text,
                  s.bold,
                  s.pinkText,
                  { textTransform: "uppercase" },
                ]}
              >
                {route.params.locationName}
              </Text>
              {`.`}
            </Text>
          ) : (
            <Text style={[s.text]}>
              {`This is a general contact form - `}
              <Text style={[s.text, s.bold]}>{`include details`}</Text>
              {` such as the `}
              <Text
                style={[s.text, s.bold, s.pinkText]}
              >{`location name`}</Text>
              {`.`}
            </Text>
          )}
          <Text style={[s.text]}>
            <Text style={[s.text, s.bold]}>{`No need`}</Text>
            {` to tell us that a `}
            <Text
              style={[s.text, s.bold, s.pinkText]}
            >{`location closed`}</Text>
            {` or `}
            <Text
              style={[s.text, s.bold, s.pinkText]}
            >{`all the machines are gone`}</Text>
            {`. Just `}
            <Text style={[s.bold]}>{`remove the machines`}</Text>
            {` and we'll auto-delete it within a week.`}
          </Text>
          <Text style={s.text}>
            {`If you want to be `}
            <Text style={[s.text, s.bold]}>{`added as an operator`}</Text>
            {`, please see this `}
            <Text
              onPress={() =>
                navigation.navigate("FAQ", { section: "operators" })
              }
              style={[s.textLink, s.regular]}
            >{`FAQ section`}</Text>
            {` and then answer the 5 questions.`}
          </Text>
          <Text style={s.text}>
            {`Submitting a new location? `}
            <Text
              onPress={() => navigation.navigate("SuggestLocation")}
              style={[s.textLink, s.bold]}
            >{`Go here`}</Text>
            {`.`}
          </Text>

          {!loggedIn ? (
            <View>
              <TextInput
                style={[s.textInput, s.regular]}
                underlineColorAndroid="transparent"
                onChangeText={(name) => setName(name)}
                defaultValue={name}
                returnKeyType="done"
                placeholder={"Your name..."}
                placeholderTextColor={theme.placeholder}
                autoCorrect={false}
              />
              <TextInput
                style={[s.textInput, s.regular]}
                underlineColorAndroid="transparent"
                onChangeText={(email) => setEmail(email)}
                defaultValue={email}
                returnKeyType="done"
                placeholder={"Your email..."}
                placeholderTextColor={theme.placeholder}
                keyboardType="email-address"
                autoCorrect={false}
              />
            </View>
          ) : null}
          <TextInput
            multiline={true}
            placeholder={
              route.params?.locationName
                ? "Your super detailed message..."
                : "Your super detailed message that includes the LOCATION NAME..."
            }
            placeholderTextColor={theme.placeholder}
            style={[{ padding: 5, height: 200 }, s.textInput, s.regular]}
            onChangeText={(message) => setMessage(message)}
            defaultValue={message}
            textAlignVertical="top"
            underlineColorAndroid="transparent"
          />
          <CharacterCounter text={message} limit={messageLimit} onlyNearLimit />
          <PbmButton title={"Submit"} disabled={_disabled()} onPress={submit} />
        </KeyboardAwareScrollView>
      )}
    </View>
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
    text: {
      fontSize: 15,
      marginVertical: 5,
      marginHorizontal: 5,
    },
    textInput: {
      backgroundColor: theme.white,
      borderColor: theme.theme == "dark" ? theme.base4 : theme.indigo4,
      color: theme.text,
      borderWidth: 1,
      marginTop: 10,
      marginBottom: 5,
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 8,
      textAlign: "left",
      fontSize: 16,
      includeFontPadding: false,
      textAlignVertical: "center",
    },
    pinkText: {
      color: theme.pink1,
    },
    textLink: {
      textDecorationLine: "underline",
      fontSize: 16,
      lineHeight: 22,
      marginVertical: 10,
      textAlign: "center",
    },
    confirmText: {
      textAlign: "center",
      marginLeft: 15,
      marginRight: 15,
      paddingHorizontal: 30,
    },
    notBold: {
      fontSize: 15,
      color: theme.text3,
    },
    font18: {
      fontSize: 18,
      color: theme.purpleLight,
    },
  });

Contact.propTypes = {
  navigation: PropTypes.object,
  user: PropTypes.object,
  submitMessage: PropTypes.func,
  clearMessage: PropTypes.func,
};

const mapStateToProps = ({ user }) => ({ user });
const mapDispatchToProps = (dispatch) => ({
  submitMessage: (state) => dispatch(submitMessage(state)),
  clearMessage: () => dispatch(clearMessage()),
});
export default connect(mapStateToProps, mapDispatchToProps)(Contact);
