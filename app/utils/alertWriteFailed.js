import { Alert } from "react-native";
import { NETWORK_MSG, TIMEOUT_MSG } from "../config/request";

// A write that lost its connection may still have reached the server, so don't
// claim it failed.
export const alertWriteFailed = (title, err) => {
  if (err === TIMEOUT_MSG || err === NETWORK_MSG) {
    Alert.alert(
      "Connection problem",
      `${err}\n\nYour change may still have gone through, so check before trying again.`,
    );
    return;
  }
  Alert.alert(title, String(err));
};
