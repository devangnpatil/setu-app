"use client";

import emojiRegex from "emoji-regex";
import { Emoji, EmojiStyle } from "emoji-picker-react";

function unifiedForEmoji(emoji: string) {
  return [...emoji]
    .map((character) => character.codePointAt(0)?.toString(16))
    .filter(Boolean)
    .join("-");
}

export function EmojiText({ text }: { text: string }) {
  const regex = emojiRegex();
  const parts = text.split(regex);
  const matches = text.match(regex) ?? [];
  let matchIndex = 0;

  return (
    <>
      {parts.map((part, index) => (
        <span key={`${part}-${index}`}>
          {part}
          {matches[matchIndex] && (
            <Emoji
              unified={unifiedForEmoji(matches[matchIndex++])}
              emojiStyle={EmojiStyle.APPLE}
              size={21}
              lazyLoad
            />
          )}
        </span>
      ))}
    </>
  );
}
