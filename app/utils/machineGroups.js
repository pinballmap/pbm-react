import { getData } from "../config/request";

let groupsRequest = null;

export const fetchMachineGroupName = async (groupId) => {
  groupsRequest ??= getData("/machine_groups.json");
  try {
    const { machine_groups = [] } = await groupsRequest;
    return machine_groups.find(({ id }) => id === groupId)?.name ?? null;
  } catch {
    groupsRequest = null;
    return null;
  }
};
