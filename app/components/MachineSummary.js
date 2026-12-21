import React, { useContext, useEffect, useState } from "react";
import PropTypes from "prop-types";
import { useDispatch, useSelector } from "react-redux";
import { Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import * as WebBrowser from "expo-web-browser";
import { useNavigation } from "@react-navigation/native";
import { ThemeContext } from "../theme-context";
import { getData } from "../config/request";
import { switchMachineVersionFilter } from "../actions/query_actions";
import { triggerUpdateBounds } from "../actions/locations_actions";
import { foreignCountryName } from "../utils/utilityFunctions";
import { timeAgo } from "../utils/dateUtils";
import ActivityIndicator from "./ActivityIndicator";
import Text from "./PbmText";

const CACHE_TTL_MS = 10 * 60 * 1000;
const summaryCache = new Map();

const cacheKey = (machineId, versionOnly) =>
  `${machineId}-${versionOnly ? 1 : 0}`;

const getCachedSummary = (key) => {
  const entry = summaryCache.get(key);
  if (entry && Date.now() - entry.fetchedAt < CACHE_TTL_MS) return entry.data;
  return null;
};

const fetchSummary = async (machineId, versionOnly) => {
  const key = cacheKey(machineId, versionOnly);
  const cached = getCachedSummary(key);
  if (cached) return cached;

  const query = versionOnly ? "?version_only=1" : "";
  const { machine_summary } = await getData(
    `/machines/${machineId}/summary.json${query}`,
  );
  summaryCache.set(key, { data: machine_summary, fetchedAt: Date.now() });
  return machine_summary;
};

const IMAGE_WIDTH = 110;
const CITY_BOUNDS_PADDING = 0.15;

const matchplayImage = {
  dark: require("../assets/images/Resource_Matchplay_Dark.png"),
  light: require("../assets/images/Resource_Matchplay_Light.png"),
};

const MachineSummary = ({
  machineId,
  versionOnly,
  onLocationPress,
  onLeaveScreen,
  onFilterChange,
  onShowOnMap,
}) => {
  const { theme } = useContext(ThemeContext);
  const s = getStyles(theme);
  const dispatch = useDispatch();
  const machinesCatalog = useSelector(({ machines }) => machines.machines);
  const navigation = useNavigation();
  const {
    id: userId,
    loggedIn,
    lifeListMachineIds,
    viewerCountry,
  } = useSelector(({ user }) => user);
  const [summary, setSummary] = useState(() =>
    getCachedSummary(cacheKey(machineId, versionOnly)),
  );
  const [loading, setLoading] = useState(!summary);
  const [imageFailed, setImageFailed] = useState(false);
  const imageUrl = summary?.image?.url;

  useEffect(() => {
    setImageFailed(false);
  }, [imageUrl]);

  useEffect(() => {
    let cancelled = false;
    const cached = getCachedSummary(cacheKey(machineId, versionOnly));
    setSummary(cached);
    setLoading(!cached);
    if (cached) return;

    fetchSummary(machineId, versionOnly)
      .then((data) => !cancelled && setSummary(data))
      .catch(() => !cancelled && setSummary(null))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [machineId, versionOnly]);

  if (loading) return <ActivityIndicator />;
  if (!summary) return null;

  const {
    name,
    group_name,
    version_only,
    machine_id,
    canonical_id,
    machine_ids = [],
    image,
    opdb_id,
    details = [],
    versions = [],
    rank,
    top_cities = [],
    last_added,
    life_list_count = 0,
    score_count = 0,
  } = summary;

  const placeName = ({ city, state, country }) =>
    [city, state, foreignCountryName(country, viewerCountry)]
      .filter(Boolean)
      .join(", ");

  const counts = [];
  if (life_list_count > 0) {
    counts.push(
      life_list_count === 1
        ? "On 1 player's life list"
        : `On ${life_list_count.toLocaleString()} players' life lists`,
    );
  }
  if (score_count > 0) {
    counts.push(
      `${score_count.toLocaleString()} ${score_count === 1 ? "score" : "scores"} logged`,
    );
  }

  const inMyLifeList =
    loggedIn && machine_ids.some((id) => lifeListMachineIds.includes(id));

  const openMatchplay = () => {
    onLeaveScreen?.();
    WebBrowser.openBrowserAsync(
      `https://app.matchplay.events/opdb/entries/${opdb_id}`,
    );
  };

  const switchVersion = (id, allVersions) => {
    const machine = machinesCatalog.find((m) => m.id === id);
    if (!machine) return;
    dispatch(switchMachineVersionFilter(machine, allVersions));
    onFilterChange();
  };

  const versionLinks = [
    ...(version_only ? [{ label: "All", id: canonical_id, all: true }] : []),
    ...versions.map(({ label, machine_id: id }) => ({ label, id })),
  ];

  const showCityOnMap = ({ sw_lat, sw_lon, ne_lat, ne_lon }) => {
    const latPad = (ne_lat - sw_lat) * CITY_BOUNDS_PADDING;
    const lonPad = (ne_lon - sw_lon) * CITY_BOUNDS_PADDING;
    onLeaveScreen?.();
    onShowOnMap?.();
    dispatch(
      triggerUpdateBounds({
        swLat: sw_lat - latPad,
        swLon: sw_lon - lonPad,
        neLat: ne_lat + latPad,
        neLon: ne_lon + lonPad,
      }),
    );
  };

  const openLifeList = () => {
    onLeaveScreen?.();
    navigation.navigate("UserProfilePublic", {
      userId,
      scrollToMachineList: true,
    });
  };

  const openLastAdded = () => {
    onLeaveScreen?.();
    onLocationPress(last_added.location_id);
  };

  return (
    <View style={s.container}>
      <View style={s.top}>
        {!!image?.url && !imageFailed && (
          <Image
            source={{ uri: image.url }}
            onError={() => setImageFailed(true)}
            contentFit="cover"
            style={[
              s.image,
              {
                width: IMAGE_WIDTH,
                height: (IMAGE_WIDTH * image.height) / image.width,
              },
            ]}
          />
        )}
        <View style={s.topInfo}>
          <Text style={[s.name, s.bold]}>{name}</Text>
          {details.length > 0 && (
            <Text style={[s.details, s.regular]}>{details.join(" · ")}</Text>
          )}
        </View>
      </View>
      <Text style={[s.row, s.rank, s.regular]}>
        {rank ? (
          <>
            {version_only ? `${group_name} is the ` : ""}#
            {rank.toLocaleString()} most common machine on Pinball Map
          </>
        ) : (
          "Not currently at any locations"
        )}
      </Text>
      {versions.length > 0 && (
        <Text style={[s.row, s.regular]}>
          <Text style={s.bold}>Versions: </Text>
          {versionLinks.map(({ label, id, all }, i) => {
            const current = version_only && !all && id === machine_id;
            return (
              <Text key={`${label}-${id}`}>
                {i > 0 ? " · " : ""}
                {current ? (
                  <Text style={s.bold}>{label}</Text>
                ) : (
                  <Text
                    style={[s.link, s.regular]}
                    onPress={() => switchVersion(id, !!all)}
                  >
                    {label}
                  </Text>
                )}
              </Text>
            );
          })}
        </Text>
      )}
      {top_cities.length > 0 && (
        <Text style={[s.row, s.regular]}>
          <Text style={s.bold}>Most found in: </Text>
          {top_cities.map((city, i) => (
            <Text key={placeName(city)}>
              {i > 0 ? " · " : ""}
              {city.bounds ? (
                <Text
                  style={[s.link, s.regular]}
                  onPress={() => showCityOnMap(city.bounds)}
                >
                  {placeName(city)}
                </Text>
              ) : (
                placeName(city)
              )}{" "}
              ({city.location_count})
            </Text>
          ))}
        </Text>
      )}
      {!!last_added && (
        <Text style={[s.row, s.regular]}>
          <Text style={s.bold}>Last added: </Text>
          <Text style={[s.link, s.regular]} onPress={openLastAdded}>
            {last_added.name}
          </Text>{" "}
          ({placeName(last_added)}), {timeAgo(last_added.created_at)}
        </Text>
      )}
      {counts.length > 0 && (
        <Text style={[s.row, s.regular]}>{counts.join(" · ")}</Text>
      )}
      {inMyLifeList && (
        <Text style={[s.row, s.regular]}>
          You&apos;ve played this.{" "}
          <Text style={[s.link, s.regular]} onPress={openLifeList}>
            See your list
          </Text>
        </Text>
      )}
      {!!opdb_id && (
        <View style={s.externalLinkContainer}>
          <Text style={[s.externalLink, s.regular]}>
            Find machine tips, rules, & videos on
          </Text>
          <Pressable
            style={({ pressed }) => [
              s.matchplayButton,
              pressed && s.matchplayPressed,
            ]}
            onPress={openMatchplay}
          >
            <Image
              source={
                theme.theme === "dark"
                  ? matchplayImage.dark
                  : matchplayImage.light
              }
              contentFit="contain"
              style={s.matchplayImage}
            />
          </Pressable>
        </View>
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
    container: {
      paddingHorizontal: 15,
    },
    top: {
      flexDirection: "row",
      alignItems: "flex-start",
      marginBottom: 8,
    },
    image: {
      borderRadius: 8,
      marginRight: 12,
    },
    topInfo: {
      flex: 1,
    },
    name: {
      fontSize: 18,
      color: theme.purple2,
      marginBottom: 2,
    },
    details: {
      fontSize: 14,
      color: theme.text3,
      marginBottom: 2,
    },
    rank: {
      color: theme.theme === "dark" ? theme.purple : theme.pink1,
    },
    row: {
      fontSize: 14,
      marginBottom: 10,
    },
    link: {
      textDecorationLine: "underline",
      color: theme.theme === "dark" ? theme.pink1 : theme.purple,
    },
    externalLinkContainer: {
      alignItems: "center",
      marginTop: 6,
    },
    externalLink: {
      fontSize: 14,
      color: theme.text3,
    },
    matchplayButton: {
      marginTop: 5,
      height: 40,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 20,
      paddingHorizontal: 15,
      backgroundColor: theme.indigo4,
    },
    matchplayPressed: {
      backgroundColor: theme.pink2,
    },
    matchplayImage: {
      height: 20,
      width: 160,
    },
  });

MachineSummary.propTypes = {
  machineId: PropTypes.number.isRequired,
  versionOnly: PropTypes.bool,
  onLocationPress: PropTypes.func.isRequired,
  onLeaveScreen: PropTypes.func,
  onFilterChange: PropTypes.func.isRequired,
  onShowOnMap: PropTypes.func,
};

export default MachineSummary;
