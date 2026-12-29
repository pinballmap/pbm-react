// These match the limits the server enforces
export const MAX_LOCATION_DESCRIPTION = 1000;
export const MAX_LOCATION_FIELD = 255;
export const MAX_MACHINE_COMMENT = 1500;
export const MAX_CONTACT_MESSAGE = 5000;

// Counts like the server: an emoji or a line break is one character
export const textLength = (text) =>
  Array.from((text ?? "").replace(/\r\n/g, "\n")).length;

export const isTooLong = (text, limit) => textLength(text) > limit;

export const buildContactMessage = (message, locationName) =>
  locationName ? `${message} \n\n Location Name: ${locationName}` : message;
