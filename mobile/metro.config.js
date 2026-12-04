const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// The app reuses the pure helpers and types of the web app (web/src/lib, web/src/types)
// instead of copying them, so Metro must be able to read that folder.
config.watchFolders = [path.resolve(__dirname, "../web/src")];

module.exports = config;
