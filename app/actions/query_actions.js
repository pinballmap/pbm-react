import {
  CLEAR_FILTERS,
  CLEAR_SEARCH_BAR_TEXT,
  SET_SEARCH_BAR_TEXT,
  SET_SELECTED_ACTIVITY_FILTER,
  SET_SELECTED_LOCATION_ACTIVITY_FILTER,
  CLEAR_ACTIVITY_FILTER,
  CLEAR_LOCATION_ACTIVITY_FILTER,
  SET_MACHINE_FILTER,
  SET_NUM_MACHINES_FILTER,
  SET_VIEW_FAVORITE_LOCATIONS_FILTER,
  SET_LOCATION_TYPE_FILTER,
  SET_OPERATOR_FILTER,
  SET_MACHINE_VERSION_FILTER,
  SET_IC_FILTER,
  SET_MANUFACTURER_FILTER,
  SET_MACHINE_TYPE_FILTER,
  SET_MACHINE_YEAR_FILTER,
  SET_LOCATION_IC_FILTER,
  SET_OPDB_ID_FILTER,
  SET_ALL_AGES_FILTER,
  SET_PAYMENT_TYPE_FILTER,
  SET_NOT_IN_LIFE_LIST_FILTER,
  SET_ACTIVITY_MACHINE_FILTER,
  SET_ACTIVITY_BTN_IDX,
} from "./types";
import { reloadMapMarkers } from "./locations_actions";

export const clearFilters = (updateLocations) => (dispatch) => {
  dispatch({ type: CLEAR_FILTERS });
  updateLocations && dispatch(reloadMapMarkers());
};
export const setMachineFilter = (machine) => (dispatch) => {
  dispatch({ type: SET_MACHINE_FILTER, machine });
};
export const setMachineFilterMulti = (machines) => (dispatch) => {
  dispatch({ type: SET_MACHINE_FILTER, machines });
};
export const selectedManufacturerFilter = (manufacturers) => (dispatch) => {
  dispatch({ type: SET_MANUFACTURER_FILTER, manufacturers });
};
export const setMachineTypeFilter = (machineType) => (dispatch) => {
  dispatch({ type: SET_MACHINE_TYPE_FILTER, machineType });
};
export const setMachineYearFilter = (gte, lte) => (dispatch) => {
  dispatch({ type: SET_MACHINE_YEAR_FILTER, gte, lte });
};
export const setLocationIcFilter = (value) => (dispatch) => {
  dispatch({ type: SET_LOCATION_IC_FILTER, locationIcFilter: value });
};
export const setAllAgesFilter = (value) => (dispatch) => {
  dispatch({ type: SET_ALL_AGES_FILTER, allAgesFilter: value });
};
export const setPaymentTypeFilter = (value) => (dispatch) => {
  dispatch({ type: SET_PAYMENT_TYPE_FILTER, paymentTypeFilter: value });
};
export const setNotInLifeListFilter = (value) => (dispatch) => {
  dispatch({ type: SET_NOT_IN_LIFE_LIST_FILTER, notInLifeListFilter: value });
};
export const setNotInLifeListFilterFromUrl = () => (dispatch, getState) => {
  if (getState().user.loggedIn) dispatch(setNotInLifeListFilter(true));
};
export const setIcFilter = (value) => (dispatch) => {
  dispatch({ type: SET_IC_FILTER, icFilter: value });
};
export const setOpdbIdFilter = (opdbIds) => (dispatch) => {
  dispatch({ type: SET_OPDB_ID_FILTER, opdbIds });
};
export const setMachineVersionFilter = (machine_group_id) => (dispatch) => {
  dispatch({
    type: SET_MACHINE_VERSION_FILTER,
    machineGroupId: machine_group_id,
  });
};
export const switchMachineVersionFilter =
  (machine, allVersions) => (dispatch, getState) => {
    const { icFilter } = getState().query;
    dispatch(setMachineFilterMulti([machine]));
    dispatch(setIcFilter(icFilter));
    dispatch(
      setMachineVersionFilter(
        allVersions ? machine.machine_group_id : undefined,
      ),
    );
  };
export const updateNumMachinesSelected = (numMachines) => (dispatch) => {
  dispatch({ type: SET_NUM_MACHINES_FILTER, numMachines });
};
export const updateViewFavoriteLocations = (idx) => (dispatch) => {
  dispatch({
    type: SET_VIEW_FAVORITE_LOCATIONS_FILTER,
    viewByFavoriteLocations: Boolean(idx),
  });
};
export const selectedLocationTypeFilter = (locationType) => (dispatch) => {
  dispatch({ type: SET_LOCATION_TYPE_FILTER, locationType });
};
export const selectedLocationTypeFilterMulti =
  (locationTypeIds) => (dispatch) => {
    dispatch({ type: SET_LOCATION_TYPE_FILTER, locationTypeIds });
  };
export const selectedOperatorFilter = (selectedOperator) => (dispatch) => {
  dispatch({ type: SET_OPERATOR_FILTER, selectedOperator });
};

export const setSelectedActivitiesFilter = (selectedActivities) => ({
  type: SET_SELECTED_ACTIVITY_FILTER,
  selectedActivities,
});

export const clearActivityFilter = () => ({ type: CLEAR_ACTIVITY_FILTER });

export const setActivityMachinesFilter = (machines) => ({
  type: SET_ACTIVITY_MACHINE_FILTER,
  machines,
});

export const setActivityBtnIdx = (btnIdx) => ({
  type: SET_ACTIVITY_BTN_IDX,
  btnIdx,
});

export const setSelectedLocationActivitiesFilter = (
  selectedLocationActivities,
) => ({
  type: SET_SELECTED_LOCATION_ACTIVITY_FILTER,
  selectedLocationActivities,
});

export const clearLocationActivityFilter = () => ({
  type: CLEAR_LOCATION_ACTIVITY_FILTER,
});

export const clearSearchBarText = () => ({ type: CLEAR_SEARCH_BAR_TEXT });
export const setSearchBarText = (searchBarText) => ({
  type: SET_SEARCH_BAR_TEXT,
  searchBarText,
});
