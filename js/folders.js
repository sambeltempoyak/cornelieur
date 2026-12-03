// Single source of truth for the Drive folder layout (no imports, so Node tests can use it too).
export const DIR_MAP = {
  inbox: '00 Inbox',
  cache: '01 Opportunities/Analysis cache',
  apps: '01 Opportunities/Applications',
  cv: '02 My documents/CV & application letters',
  cert: '02 My documents/Transcripts & certificates',
  draft: '02 My documents/Drafts & proposals',
  ref: '02 My documents/References & letters',
  other: '02 My documents/Other',
  papers: '03 Papers',
  lib: '04 Library',                    // written by Claude (catalogue, voice, experience, progress snapshots); the app only reads it
  sys: '99 System',
};
