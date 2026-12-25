import React, { useEffect, useRef, useState } from "react";
import { connect } from "react-redux";
import PropTypes from "prop-types";
import { Pressable, StyleSheet } from "react-native";
import { addFavoriteLocation, removeFavoriteLocation } from "../actions";
import LottieView from "lottie-react-native";
import LoginRequiredModal from "./LoginRequiredModal";

const FaveLocation = ({ onPress, style }) => {
  const removeAnimation = useRef(null);
  const pendingRemove = useRef(null);
  useEffect(() => {
    removeAnimation.current?.reset();
  }, []);
  const onRemovePress = () => {
    pendingRemove.current = onPress;
    removeAnimation?.current.play();
  };
  const onAnimationFinish = () => {
    pendingRemove.current?.();
    pendingRemove.current = null;
  };
  return (
    <Pressable style={style} onPress={onRemovePress}>
      <LottieView
        ref={removeAnimation}
        onAnimationFinish={onAnimationFinish}
        style={s.icon}
        loop={false}
        source={require("../assets/Heart-Break-Dark.json")}
      />
    </Pressable>
  );
};

const Location = ({ onPress, onAnimationFinish, style, loggedIn }) => {
  const addAnimation = useRef(null);
  const [loginModalVisible, setLoginModalVisible] = useState(false);
  useEffect(() => {
    addAnimation.current?.reset();
  }, []);
  const onAddPress = () => {
    if (loggedIn) {
      onPress().catch(() => addAnimation.current?.reset());
      return addAnimation?.current.play();
    }
    setLoginModalVisible(true);
  };
  return (
    <>
      <LoginRequiredModal
        visible={loginModalVisible}
        closeModal={() => setLoginModalVisible(false)}
      />
      <Pressable style={style} onPress={onAddPress}>
        <LottieView
          ref={addAnimation}
          onAnimationFinish={onAnimationFinish}
          style={s.icon}
          loop={false}
          source={require("../assets/Heart-Pop-Dark.json")}
        />
      </Pressable>
    </>
  );
};

const FavoriteLocationHeart = ({
  loggedIn,
  isUserFave,
  locationId,
  addFavoriteLocation,
  removeFavoriteLocation,
  style,
  removeFavorite,
}) => {
  const [addingId, setAddingId] = useState(null);
  const [failedRemovals, setFailedRemovals] = useState(0);

  useEffect(() => {
    setAddingId(null);
  }, [locationId]);

  if (loggedIn && isUserFave && addingId !== locationId) {
    return (
      <FaveLocation
        key={`${locationId}-${failedRemovals}`}
        onPress={() =>
          removeFavorite(async () => {
            const removed = await removeFavoriteLocation(locationId);
            // Remounts the heart to undo its break animation
            if (!removed) setFailedRemovals((n) => n + 1);
            return removed;
          })
        }
        style={style}
      />
    );
  }

  return (
    <Location
      key={locationId}
      onPress={() => {
        setAddingId(locationId);
        return addFavoriteLocation(locationId).catch((err) => {
          setAddingId(null);
          throw err;
        });
      }}
      onAnimationFinish={() => setAddingId(null)}
      style={style}
      loggedIn={loggedIn}
    />
  );
};

FavoriteLocationHeart.propTypes = {
  loggedIn: PropTypes.bool,
  isUserFave: PropTypes.bool,
  locationId: PropTypes.number,
  addFavoriteLocation: PropTypes.func,
  removeFavoriteLocation: PropTypes.func,
  style: PropTypes.object,
  removeFavorite: PropTypes.func,
};

const s = StyleSheet.create({
  icon: {
    height: 60,
    width: 60,
    justifyContent: "center",
    alignSelf: "center",
  },
});

const mapStateToProps = ({ user }, { locationId }) => {
  const { loggedIn, faveLocations = [] } = user ?? {};
  return {
    loggedIn,
    isUserFave: faveLocations.some((fave) => fave.location_id === locationId),
  };
};
const mapDispatchToProps = (dispatch) => ({
  removeFavoriteLocation: (id) => dispatch(removeFavoriteLocation(id)),
  addFavoriteLocation: (id) => dispatch(addFavoriteLocation(id)),
});
export default connect(
  mapStateToProps,
  mapDispatchToProps,
)(FavoriteLocationHeart);
