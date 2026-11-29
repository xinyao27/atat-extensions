// Every user-visible string for Look Up & Speak, written natively per language.

export interface Strings {
  title: string;
  definition: string;
  speak: string;
  stop: string;
  copy: string;
  copied: string;
  favorite: string;
  favorited: string;
  askAtAt: string;
  promptPlaceholder: string;
  partOfSpeech: string;
  derivatives: string;
  phrases: string;
  origin: string;
  moreDetails: string;
  showOrigin: string;
  hideOrigin: string;
  notFoundTitle: string;
  notFoundHint: string;
  tooLongTitle: string;
  tooLongHint: string;
  emptyInput: string;
  noTextToSpeak: string;
  lookupFailed: string;
}

const EN: Strings = {
  title: "Look Up",
  definition: "Dictionary",
  speak: "Speak",
  stop: "Stop",
  copy: "Copy",
  copied: "Copied",
  favorite: "Save to Favorites",
  favorited: "Saved",
  askAtAt: "Ask @@",
  promptPlaceholder: "Look up another word",
  partOfSpeech: "Type",
  derivatives: "Derivatives",
  phrases: "Phrases",
  origin: "Origin",
  moreDetails: "Notes",
  showOrigin: "Show origin",
  hideOrigin: "Hide origin",
  notFoundTitle: "No dictionary entry found",
  notFoundHint: "Check the dictionaries enabled in Apple’s Dictionary app, or ask @@ instead.",
  tooLongTitle: "Too long for a dictionary lookup",
  tooLongHint: "Dictionaries look up words and short phrases up to 64 characters. You can still listen to it or type a word below.",
  emptyInput: "Select or type a word to look up.",
  noTextToSpeak: "No text found to read aloud.",
  lookupFailed: "Couldn’t read your Mac’s dictionary. Try again.",
};

const ZH_HANS: Strings = {
  title: "词典",
  definition: "释义",
  speak: "朗读",
  stop: "停止",
  copy: "复制",
  copied: "已复制",
  favorite: "加入收藏",
  favorited: "已收藏",
  askAtAt: "问 @@",
  promptPlaceholder: "再查一个词",
  partOfSpeech: "词性",
  derivatives: "派生词",
  phrases: "常见搭配",
  origin: "词源",
  moreDetails: "补充",
  showOrigin: "展开词源",
  hideOrigin: "收起词源",
  notFoundTitle: "系统词典里没找到这个词",
  notFoundHint: "可以在系统「词典」里开启更多词库，或直接交给 @@ 解释。",
  tooLongTitle: "选中的内容太长，不适合查词典",
  tooLongHint: "系统词典只支持 64 字以内的词或短语。可以直接听它朗读，或在下方输入单个词查询。",
  emptyInput: "选中或输入一个词即可查询。",
  noTextToSpeak: "没有可朗读的文字。",
  lookupFailed: "没能读取系统词典，再试一次。",
};

export function stringsFor(locale: string): Strings {
  return String(locale).toLowerCase().startsWith("zh") ? ZH_HANS : EN;
}
