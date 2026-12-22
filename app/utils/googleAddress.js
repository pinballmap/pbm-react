const numbersIn = (text) => text.match(/\d+/g) || [];

// Many countries put the number after a comma ("Via Torino, 40, 20123 Milano MI, Italy")
export const streetFrom = (formattedAddress, streetNumber) => {
  const parts = formattedAddress.split(",").map((part) => part.trim());
  const number = numbersIn(streetNumber || "")[0];
  const numberIndex = number
    ? parts.findIndex((part) => numbersIn(part).includes(number))
    : -1;
  return parts.slice(0, Math.max(numberIndex, 0) + 1).join(", ");
};

// Small edits are usually corrections to Google's data; a new street number means a different place
export const movedFromPickedPlace = (picked, street, city) => {
  const normalize = (text) => (text || "").trim().toLowerCase();
  if (normalize(street) === normalize(picked.street)) return false;

  const number = numbersIn(picked.streetNumber || "")[0];
  if (numbersIn(picked.street).includes(number)) {
    return !numbersIn(street || "").includes(number);
  }
  return normalize(city) !== normalize(picked.city);
};

// Not every place has a locality, e.g. Brooklyn, São Paulo and Hong Kong
export const cityFrom = (parts, country) => {
  const city = parts["postal_town"] || parts["locality"];
  const fallback =
    country === "US"
      ? parts["sublocality_level_1"] || parts["administrative_area_level_3"]
      : parts["administrative_area_level_2"] ||
        parts["sublocality_level_1"] ||
        parts["administrative_area_level_1"];
  return city || fallback || "";
};
