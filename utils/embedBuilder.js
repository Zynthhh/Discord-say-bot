const { EmbedBuilder } = require('discord.js');

const THEME_COLOR = 0x5865F2; // Discord blurple
const SUCCESS_COLOR = 0x57F287;
const ERROR_COLOR = 0xED4245;
const WARNING_COLOR = 0xFEE75C;
const INFO_COLOR = 0x5865F2;

function successEmbed(title, description) {
  return new EmbedBuilder()
    .setColor(SUCCESS_COLOR)
    .setTitle(`✅ ${title}`)
    .setDescription(description)
    .setTimestamp();
}

function errorEmbed(title, description) {
  return new EmbedBuilder()
    .setColor(ERROR_COLOR)
    .setTitle(`❌ ${title}`)
    .setDescription(description)
    .setTimestamp();
}

function infoEmbed(title, description) {
  return new EmbedBuilder()
    .setColor(INFO_COLOR)
    .setTitle(`ℹ️ ${title}`)
    .setDescription(description)
    .setTimestamp();
}

function customEmbed(color, title, description) {
  return new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setDescription(description)
    .setTimestamp();
}

function noPermissionEmbed() {
  return new EmbedBuilder()
    .setColor(ERROR_COLOR)
    .setTitle('🔒 Access Denied')
    .setDescription('You do not have permission to use this command.')
    .setTimestamp();
}

const COLOR_MAP = {
  blue:    0x5865F2,
  green:   0x57F287,
  red:     0xED4245,
  yellow:  0xFEE75C,
  purple:  0x9B59B6,
  orange:  0xE67E22,
  pink:    0xFF69B4,
  white:   0xFFFFFF,
};

module.exports = {
  successEmbed,
  errorEmbed,
  infoEmbed,
  customEmbed,
  noPermissionEmbed,
  COLOR_MAP,
  THEME_COLOR,
  SUCCESS_COLOR,
  ERROR_COLOR,
};
